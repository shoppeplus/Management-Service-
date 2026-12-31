// @vitest-environment node
import { once } from 'node:events'
import { randomUUID } from 'node:crypto'
import { expect } from 'vitest'
import { createInventoryServer, hashToken } from '../../http.mjs'
import { fixture, test } from '../inventory/test-fixture.mjs'
import { createInventoryStaging } from '../inventory-staging/service.mjs'
import { importFacebookMessengerMessages } from '../facebook-messenger/inbox.mjs'
import { createNotificationService } from './service.mjs'
import { trackSync } from './events.mjs'

const staff = { tenantId: 'tenant-a', userId: 'tenant-a-staff', role: 'staff' }
const manager = { ...staff, userId: 'tenant-a-manager', role: 'manager' }
const other = { ...staff, userId: 'tenant-b-staff', tenantId: 'tenant-b' }
const event = {
  tenantId: staff.tenantId,
  userIds: [staff.userId, staff.userId, other.userId],
  category: 'team_task',
  priority: 'normal',
  title: 'Job',
  body: 'Assigned',
  entityId: '1',
  entityType: 'job',
  targetUrl: '/team-jobs',
}

test('SQLite without isTransaction rolls notifications back with the caller', async (t) => {
  const { db } = await fixture(t)
  const legacy = { exec: db.exec.bind(db), prepare: db.prepare.bind(db) }
  const service = createNotificationService(legacy)
  db.exec('BEGIN IMMEDIATE')
  try {
    expect(await service.notifyUsers(event)).toEqual({ created: 1 })
    expect((await service.list(staff)).unreadCount).toBe(1)
  } finally {
    db.exec('ROLLBACK')
  }
  expect((await service.list(staff)).unreadCount).toBe(0)
})

test('scopes recipients, unread totals, read/hide and preferences to the authenticated user', async (t) => {
  const { db, actor } = await fixture(t)
  const service = createNotificationService(db)
  expect(await service.notifyUsers(event)).toEqual({ created: 1 })
  expect(await service.notifyUsers(event)).toEqual({ created: 0 })
  await service.notifyUsers({ ...event, entityId: '2' })
  const { items, unreadCount } = await service.list(staff, { limit: 1 })
  expect(items).toHaveLength(1)
  expect(unreadCount).toBe(2)
  const id = items[0].id
  for (const stranger of [actor, other, manager]) {
    expect((await service.list(stranger)).items.some((row) => row.id === id)).toBe(false)
    await expect(service.read(stranger, id, { isRead: true })).rejects.toThrow(/Không tìm/)
    await expect(service.hide(stranger, id)).rejects.toThrow(/Không tìm/)
    await service.readAll(stranger)
  }
  expect((await service.list(staff)).unreadCount).toBe(2)
  await service.read(staff, id, { isRead: true })
  expect((await service.list(staff)).unreadCount).toBe(1)
  await service.read(staff, id, { isRead: false })
  await service.hide(staff, id)
  expect((await service.list(staff)).unreadCount).toBe(1)
  await service.savePreferences(staff, { preferences: { team_task: false } })
  expect(await service.list(staff)).toMatchObject({ items: [], unreadCount: 0 })
  expect((await service.preferences(other)).preferences.team_task).toBe(true)
  await service.readAll(staff)
  await service.savePreferences(staff, { preferences: { team_task: true } })
  expect(await service.list(staff)).toMatchObject({ unreadCount: 0, items: [{ isRead: true }] })
  await expect(service.notifyUsers({ ...event, targetUrl: '//evil.example' })).rejects.toThrow()
})

test('routes real Excel review to eligible managers and the decision only to the author', async (t) => {
  const { db, actor, inventory, warehouse } = await fixture(t)
  const staging = createInventoryStaging(db, inventory)
  const service = createNotificationService(db)
  const imports = async (person) =>
    (await service.list(person)).items.filter((x) => x.category === 'import_approval')
  const input = {
    warehouseId: warehouse,
    fileName: 'shipment.xlsx',
    importMode: 'opening_stock',
    rows: [{ sku: 'N-1', name: 'New', category: 'Điện tử', quantity: 0, cost: null, price: 0 }],
  }
  const batch = await staging.createBatch(staff, input)
  expect(await imports(actor)).toHaveLength(1)
  expect(await imports(manager)).toHaveLength(0)
  expect(await imports(staff)).toHaveLength(0)
  await staging.rejectBatch(actor, batch.id, { reason: 'Wrong batch' })
  expect((await imports(staff))[0].entityType).toBe('import.rejected')
  expect(await imports(actor)).toHaveLength(0)
  db.prepare(
    'INSERT INTO user_product_scopes(id,tenant_id,user_id,category,assigned_by,created_at) VALUES (?,?,?,?,?,?)',
  ).run(
    randomUUID(),
    actor.tenantId,
    manager.userId,
    'Điện tử',
    actor.userId,
    new Date().toISOString(),
  )
  const next = await staging.createBatch(staff, input)
  expect(await imports(manager)).toHaveLength(1)
  await staging.approveBatch(actor, next.id, 'approval-idempotent')
  await staging.approveBatch(actor, next.id, 'approval-idempotent')
  expect((await imports(staff)).map((x) => x.entityType)).toEqual([
    'import.approved',
    'import.rejected',
  ])
  expect(await imports(manager)).toHaveLength(0)
})

test('deduplicates recurring stock alerts, respects dismissal and closes fulfilled conditions', async (t) => {
  const { db, actor, receipt } = await fixture(t)
  const service = createNotificationService(db)
  const first = await service.list(actor)
  expect(first.items[0].entityType).toBe('watch.empty')
  expect((await service.list(actor)).items).toEqual(first.items)
  expect((await service.list(staff)).items).toEqual([])
  expect((await service.list(manager)).items).toEqual([])
  await service.hide(actor, first.items[0].id)
  expect((await service.list(actor)).unreadCount).toBe(0)
  await receipt(2)
  expect((await service.list(actor)).items.some((x) => x.entityType === 'watch.low')).toBe(true)
  await receipt(3)
  expect((await service.list(actor)).items.every((x) => x.category === 'inventory_activity')).toBe(
    true,
  )
})

test('real sales and failed channel sync reach their intended recipients', async (t) => {
  const { db, actor, command, warehouse } = await fixture(t)
  const service = createNotificationService(db)
  const skuId = (
    await command('sku.create', { sku: 'SALE-1', name: 'Item', cost: 100, price: 200 })
  ).result.id
  await command(
    'salesOrder.create',
    { warehouseId: warehouse, customerReference: 'customer', lines: [{ skuId, quantity: 1 }] },
    randomUUID(),
    staff,
  )
  expect((await service.list(staff)).items).toMatchObject([{ category: 'order_new' }])
  expect((await service.list(manager)).items).toHaveLength(0)
  await expect(
    trackSync(db, actor, 'Facebook', 'page1', async () => {
      throw new Error('unavailable')
    }),
  ).rejects.toThrow('unavailable')
  expect((await service.list(actor)).items.map((x) => x.category)).toEqual(
    expect.arrayContaining(['order_new', 'channel_sync_error']),
  )
  expect((await service.list(other)).unreadCount).toBe(0)
})

test('a Messenger sync without a sales allocation notifies the admin queue until assigned', async (t) => {
  const { db, actor } = await fixture(t)
  const service = createNotificationService(db)
  const tenantId = actor.tenantId
  const now = new Date().toISOString()
  db.prepare(
    `INSERT INTO facebook_pages(tenant_id,page_id,account_name,ciphertext,nonce,auth_tag,created_at,updated_at)
    VALUES(?,'123','Page','cipher','nonce','tag',?,?)`,
  ).run(tenantId, now, now)
  const sync = (direction) =>
    importFacebookMessengerMessages(db, {
      tenantId,
      pageId: '123',
      messages: [
        {
          participantId: '456',
          participantName: 'Customer',
          direction,
          messageId: direction,
          text: 'Hello',
          sentAt: now,
        },
      ],
    })
  const inbox = async (user) =>
    (await service.list(user)).items.filter((row) => row.category === 'inbox_message')
  await sync('outgoing')
  expect(await inbox(actor)).toEqual([])
  expect((await sync('incoming')).importedIncoming).toBe(1)
  const chat = db
    .prepare('SELECT id,unread,assignee_id,connection_id FROM conversations WHERE tenant_id=?')
    .get(tenantId)
  expect(chat).toMatchObject({ unread: 1, assignee_id: null })
  expect(await inbox(actor)).toMatchObject([
    { entityType: 'watch.messenger', targetUrl: '/inbox?conversation=' + chat.id, isRead: false },
  ])
  expect(await inbox(staff)).toEqual([])
  expect(await inbox(manager)).toEqual([])
  expect(await inbox(other)).toEqual([])
  await service.readAll(actor)
  expect((await sync('incoming')).importedIncoming).toBe(0)
  expect(await inbox(actor)).toMatchObject([{ isRead: true }])
  db.prepare('UPDATE conversations SET assignee_id=? WHERE tenant_id=? AND id=?').run(
    staff.userId,
    tenantId,
    chat.id,
  )
  expect(await inbox(actor)).toEqual([])
  expect(await inbox(staff)).toEqual([])
  db.prepare(
    'INSERT INTO user_assignments(id,tenant_id,user_id,leader_id,assigned_by,created_at) VALUES(?,?,?,?,?,?)',
  ).run(randomUUID(), tenantId, staff.userId, manager.userId, actor.userId, now)
  db.prepare(
    'INSERT INTO channel_lead_allocations(tenant_id,connection_id,leader_id,assigned_by,created_at) VALUES(?,?,?,?,?)',
  ).run(tenantId, chat.connection_id, manager.userId, actor.userId, now)
  db.prepare(
    'INSERT INTO channel_sale_assignments(tenant_id,connection_id,leader_id,sale_id,round_robin_order,assigned_by,created_at) VALUES(?,?,?,?,0,?,?)',
  ).run(tenantId, chat.connection_id, manager.userId, staff.userId, manager.userId, now)
  expect(await inbox(staff)).toMatchObject([{ isRead: false }])
})

test('only the assigned user sees an active task and the latest unread incoming message', async (t) => {
  const { db, actor } = await fixture(t)
  const service = createNotificationService(db)
  const now = new Date().toISOString()
  const tenant = staff.tenantId
  db.prepare(
    'INSERT INTO work_jobs(id,tenant_id,title,assignee_id,assigned_by,created_at,updated_at) VALUES(?,?,?,?,?,?,?)',
  ).run('job', tenant, 'Check stock', staff.userId, actor.userId, now, now)
  db.prepare(
    'INSERT INTO customers(id,tenant_id,name,created_at,updated_at) VALUES(?,?,?,?,?)',
  ).run('buyer', tenant, 'Customer', now, now)
  db.prepare(
    `INSERT INTO conversations(id,tenant_id,customer_id,channel,assignee_id,subject,unread,last_message_at,due_at,created_at,updated_at)
    VALUES('chat',?,'buyer','messenger',?,'Question',1,?,?,?,?)`,
  ).run(tenant, staff.userId, now, now, now, now)
  const add = db.prepare(
    `INSERT INTO messages(id,tenant_id,conversation_id,type,sent_at,created_at) VALUES(?,?,'chat',?,?,?)`,
  )
  add.run('first', tenant, 'incoming', now, now)
  const first = await service.list(staff)
  expect(first.unreadCount).toBe(2)
  expect(first.items.map((row) => row.category).sort()).toEqual(['inbox_message', 'team_task'])
  expect((await service.list(manager)).items).toEqual([])
  await service.readAll(staff)
  add.run('note', tenant, 'note', now, now)
  db.prepare(
    "UPDATE conversations SET last_message_at=datetime('now','+1 minute') WHERE tenant_id=? AND id='chat'",
  ).run(tenant)
  expect((await service.list(staff)).unreadCount).toBe(0)
  add.run('second', tenant, 'incoming', now, now)
  expect((await service.list(staff)).unreadCount).toBe(1)
  expect((await service.list(staff)).items).toHaveLength(2)
  db.prepare("UPDATE conversations SET unread=0 WHERE tenant_id=? AND id='chat'").run(tenant)
  db.prepare("UPDATE work_jobs SET status='completed' WHERE tenant_id=? AND id='job'").run(tenant)
  expect((await service.list(staff)).items).toEqual([])
})

test('notifies on partial order imports without reporting a successful sync', async (t) => {
  const { db, actor } = await fixture(t)
  const service = createNotificationService(db)
  await trackSync(db, actor, 'TikTok Shop', 'shop', async () => ({ skippedCount: 2 }))
  const sync = (await service.list(actor)).items.filter(
    (row) => row.entityType === 'TikTok Shop.sync',
  )
  expect(sync).toMatchObject([{ category: 'channel_sync_error', priority: 'important' }])
  expect(sync[0].body).toContain('2')
  expect((await service.list(staff)).items).toEqual([])
})

test('auto-loaded HTTP routes require a session and reject malformed payloads and scope injection', async (t) => {
  const { db, inventory, actor } = await fixture(t)
  const token = randomUUID()
  db.prepare(
    'INSERT INTO access_tokens(token_hash,user_id,tenant_id,expires_at,created_at) VALUES(?,?,?,?,?)',
  ).run(hashToken(token), staff.userId, staff.tenantId, '2099-01-01', new Date().toISOString())
  const server = createInventoryServer({ db, inventory })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const url = 'http://127.0.0.1:' + server.address().port + '/api/v1/notifications'
  const send = (path, method = 'GET', body) =>
    fetch(url + path, {
      method,
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
  try {
    expect((await fetch(url)).status).toBe(401)
    await createNotificationService(db).notifyUsers(event)
    const feed = await (await send('?limit=30')).json()
    expect(feed.unreadCount).toBe(1)
    const path = '/' + feed.items[0].id
    for (const query of ['?userId=1', '?tenantId=2', '?limit=0', '?limit=101'])
      expect((await send(query)).status).toBe(400)
    expect((await send(path + '/read', 'PATCH', { isRead: 1 })).status).toBe(400)
    expect((await send(path + '/read', 'PATCH', { isRead: true })).status).toBe(200)
    expect((await send('/read-all', 'POST', {})).status).toBe(200)
    expect((await send(path + '/hide', 'PATCH', {})).status).toBe(200)
    await createNotificationService(db).notifyUsers({
      ...event,
      entityId: 'hide-all-1',
      userIds: [staff.userId, actor.userId],
    })
    await createNotificationService(db).notifyUsers({
      ...event,
      entityId: 'hide-all-2',
      userIds: [staff.userId],
    })
    expect((await (await send('?limit=30')).json()).items).toHaveLength(2)
    expect((await send('/hide-all', 'POST', { extra: true })).status).toBe(400)
    expect((await send('/hide-all', 'POST', {})).status).toBe(200)
    const afterHideAll = await (await send('?limit=30')).json()
    expect(afterHideAll.items).toEqual([])
    expect(afterHideAll.unreadCount).toBe(0)
    expect(
      (await createNotificationService(db).list(actor)).items.some(
        (row) => row.entityId === 'hide-all-1',
      ),
    ).toBe(true)
    expect((await send('/preferences', 'PUT', { preferences: { unknown: false } })).status).toBe(
      400,
    )
    expect((await send('/preferences', 'PUT', { preferences: { team_task: false } })).status).toBe(
      200,
    )
    expect((await (await send('/preferences')).json()).preferences.team_task).toBe(false)
  } finally {
    server.closeAllConnections()
    server.close()
  }
})
