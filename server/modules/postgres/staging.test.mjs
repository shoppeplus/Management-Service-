// @vitest-environment node
import { spawn } from 'node:child_process'
import { randomBytes, randomUUID } from 'node:crypto'
import { once } from 'node:events'
import { fileURLToPath } from 'node:url'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { createAccounts } from '../accounts/service.mjs'
import { openPostgresPool } from './pool.mjs'
import { localPort, recoveryCluster } from './recovery-cluster.mjs'
import { testDatabase } from './test-database.mjs'

const bin = process.env.SMARTSALES_PG_BIN
const liveUrl = process.env.SMARTSALES_TEST_POSTGRES_URL
const origin = 'https://staging.example.test'
const credentials = (name) => ({ email: name + '@example.test', password: randomUUID() + 'Aa1!' })

// Rehearse the Compose runtime on loopback. The database and identities belong only to this run.
describe.runIf(bin || liveUrl)('API deployment rehearsal with isolated PostgreSQL', () => {
  let leader, base, owner, other, viewer, actor
  function session() {
    let cookie = ''
    return async (path, body, status = 200, key = randomUUID(), source = origin) => {
      const response = await fetch(base + path, {
        method: body ? 'POST' : 'GET',
        redirect: 'error',
        signal: AbortSignal.timeout(15000),
        headers: {
          origin: source,
          cookie,
          'content-type': 'application/json',
          'idempotency-key': key,
        },
        body: JSON.stringify(body),
      })
      const data = await response.json()
      expect(response.status, path + ' ' + (data.error?.code ?? '')).toBe(status)
      if (path === 'auth/login' && status === 200) {
        const header = response.headers.get('set-cookie')
        expect(header).toContain('HttpOnly')
        expect(header).toContain('Secure')
        expect(header).toContain('SameSite=Strict')
        cookie = header.split(';')[0]
      }
      return data
    }
  }

  beforeAll(async () => {
    const cluster = bin ? recoveryCluster(bin) : null
    const cleanups = []
    let api
    async function close() {
      if (api?.exitCode === null && !api.signalCode) {
        const exited = once(api, 'exit')
        api.kill()
        await exited
      }
      if (cluster) cluster.dispose()
      for (const cleanup of cleanups.reverse()) await cleanup()
    }
    try {
      const url = cluster
        ? await cluster.init()
        : await testDatabase(liveUrl, (fn) => cleanups.push(fn))
      const db = await openPostgresPool(url)
      const a = credentials('owner'),
        b = credentials('other'),
        v = credentials('viewer'),
        m = credentials('leader')
      vi.stubEnv('ALLOW_PUBLIC_REGISTRATION', 'true')
      try {
        const accounts = createAccounts(db)
        actor = (await accounts.register({ ...a, companyName: 'Warehouse A', name: 'Owner A' }))
          .actor
        await accounts.register({ ...b, companyName: 'Warehouse B', name: 'Owner B' })
        await accounts.createUser(actor, { ...m, name: 'Leader A', role: 'manager' })
        await accounts.createUser(actor, { ...v, name: 'Viewer A', role: 'viewer' })
      } finally {
        vi.unstubAllEnvs()
        await db.close()
      }
      const port = await localPort()
      base = 'http://127.0.0.1:' + port + '/api/v1/'
      api = spawn(
        process.execPath,
        ['--experimental-sqlite', fileURLToPath(new URL('../../index.mjs', import.meta.url))],
        {
          windowsHide: true,
          stdio: ['ignore', 'pipe', 'inherit'],
          env: {
            SystemRoot: process.env.SystemRoot,
            PATH: process.env.PATH,
            NODE_ENV: 'production',
            DATABASE_URL: url,
            ALLOW_PUBLIC_REGISTRATION: 'false',
            INVENTORY_HOST: '127.0.0.1',
            INVENTORY_PORT: String(port),
            INVENTORY_ALLOWED_ORIGINS: origin,
            INTEGRATION_ENCRYPTION_KEY: randomBytes(32).toString('base64'),
          },
        },
      )
      const ready = await Promise.race([once(api.stdout, 'data'), once(api, 'exit')])
      expect(String(ready[0])).toContain('Inventory API')
      owner = session()
      viewer = session()
      other = session()
      await owner('auth/login', a)
      await other('auth/login', b)
      await viewer('auth/login', v)
      leader = session()
      await leader('auth/login', m)
      return close
    } catch (error) {
      await close()
      throw error
    }
  }, 90000)

  it('checks database health, sign-in, origin restrictions and warehouse permissions', async () => {
    expect((await session()('health')).status).toBe('ok')
    await session()('auth/me', undefined, 401)
    await session()('auth/register', {}, 403)
    await owner('auth/logout', {}, 403, randomUUID(), 'https://untrusted.example.test')
    await viewer(
      'inventory/commands',
      { action: 'sku.create', input: { sku: 'DENIED', name: 'Test' } },
      403,
    )
    expect((await owner('auth/me')).actor).toMatchObject(actor)
  })

  it('receives, reserves, fulfills, returns, retries and reconciles inventory across sessions', async () => {
    const command = (action, input, key) => owner('inventory/commands', { action, input }, 200, key)
    const warehouseId = (await owner('inventory/snapshot')).warehouses[0].id
    const skuId = (
      await command('sku.create', { sku: 'UAT-1', name: 'Camera', price: 2500, cost: 1000 })
    ).result.id
    const { id: receiptId } = (
      await command('document.create', {
        type: 'receipt',
        warehouseId,
        lines: [{ skuId, quantity: 8, unitCost: 1000 }],
      })
    ).result
    const receipt = { id: receiptId }
    await command('document.approve', receipt)
    const key = randomUUID()
    await command('document.post', receipt, key)
    expect((await command('document.post', receipt, key)).ledger).toHaveLength(1)
    const { id: orderId } = (
      await command('salesOrder.create', {
        warehouseId,
        customerReference: 'Buyer A',
        lines: [{ skuId, quantity: 3 }],
      })
    ).result
    const order = { id: orderId }
    const confirmed = await command('salesOrder.confirm', order)
    expect(confirmed.balances[0]).toMatchObject({ onHand: 8, reserved: 3, available: 5 })
    await command('salesOrder.fulfill', order)
    const lineId = confirmed.salesOrders[0].lines[0].id
    const returned = await command('salesOrder.return', {
      id: order.id,
      reason: 'Customer return',
      lines: [{ lineId, quantity: 1 }],
    })
    expect(returned.balances[0]).toMatchObject({ onHand: 6, reserved: 0, inventoryValue: 6000 })
    const exported = await owner('inventory/exports/query', { datasets: ['ledger'] })
    expect(exported.datasets.ledger.totalRows).toBe(5)
    expect(exported.datasets.ledger.rows.filter((row) => row.reservationId)).toMatchObject([
      { kind: 'reservation_consumed', reservedDelta: -3, reservedAfter: 0, quantity: 0 },
      { kind: 'reserved', reservedDelta: 3, reservedAfter: 3, quantity: 0 },
    ])
    expect((await other('inventory/snapshot')).ledger).toEqual([])
    for (const view of [
      'overview',
      'stock',
      'orders',
      'documents',
      'fulfillment',
      'returns',
      'history',
      'purchasing',
      'counts',
      'settings',
      'serials',
      'reservations',
      'channels',
    ]) {
      expect((await owner('inventory/workspace?view=' + view)).workspace.view).toBe(view)
    }
  }, 60000)

  it('creates a customer and service ticket', async () => {
    const customer = await owner(
      'customers',
      {
        name: 'Customer A',
        phone: '',
        email: '',
        company: '',
        membership: 'Standard',
        location: 'Hanoi',
      },
      201,
    )
    const result = await owner(
      'operations/tickets',
      {
        customerId: customer.id,
        orderId: null,
        conversationId: null,
        subject: 'Delivery question',
        description: 'Delivery timing',
        category: 'delivery',
        priority: 'normal',
        assigneeId: actor.userId,
      },
      201,
    )
    expect(result.tickets[0].subject).toBe('Delivery question')
  })

  it('posts a balanced journal and checks isolation', async () => {
    await owner(
      'accounting/journals',
      {
        entryDate: '2026-12-17',
        memo: 'Test sale',
        sourceType: 'sale',
        sourceReference: 'TEST-001',
        lines: [
          { accountCode: 'A-CASH', debit: 10000, credit: 0 },
          { accountCode: 'R-SALES', debit: 0, credit: 10000 },
        ],
      },
      201,
    )
    const journals = await owner('accounting/journals?accountCode=A-CASH&limit=1')
    expect(journals.entries[0].sourceReference).toBe('TEST-001')
    expect((await other('accounting/journals')).entries).toEqual([])
    const path = 'accounting/trial-balance?from=2026-12-01&to=2026-12-31'
    expect((await owner(path)).totals).toMatchObject({ periodDebit: 10000, periodCredit: 10000 })
    expect((await other(path)).totals).toMatchObject({ periodDebit: 0, periodCredit: 0 })
  })

  it('limits team operations to leaders', async () => {
    await owner('team-operations', undefined, 403)
    expect((await leader('team-operations')).operations).toBeDefined()
  })

  it.each([
    'auth/users',
    'inbox',
    'operations',
    'operations/customers',
    'integrations/channels',
    'integrations/settings',
    'team/scope',
    'jobs',
    'employee-overview?periodType=month&periodStart=2026-12-01&viewMode=general',
    'notifications',
    'inventory/quotation-catalog',
    'inventory/warranty-aging',
    'accounting/accounts',
    'accounting/journals',
  ])('reads %s', async (path) => {
    expect(await owner(path)).toBeDefined()
  })
})
