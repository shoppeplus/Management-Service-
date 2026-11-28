import { once } from 'node:events'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { openDatabase } from './database.mjs'
import { createInventory } from './modules/inventory/service.mjs'
import { createInventoryServer } from './http.mjs'

const origin = 'http://127.0.0.1:5173'
const password = 'test-only-password-1234'

describe('HTTP E2E: F0 / F1 / F2 accounts, team scopes, and work jobs', () => {
  let db
  let server
  let baseUrl

  const api = async (path, { method = 'GET', body, cookie } = {}) => {
    const response = await fetch(`${baseUrl}/api/v1${path}`, {
      method,
      headers: {
        ...(method === 'GET' ? {} : { Origin: origin }),
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...(cookie ? { Cookie: cookie } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    })
    return {
      status: response.status,
      body: await response.json(),
      cookie: response.headers.get('set-cookie')?.split(';')[0],
    }
  }

  beforeEach(async () => {
    db = openDatabase()
    server = createInventoryServer({
      db,
      inventory: createInventory(db),
      allowedOrigins: [origin],
      secureCookies: false,
    })
    server.listen(0, '127.0.0.1')
    await once(server, 'listening')
    baseUrl = `http://127.0.0.1:${server.address().port}`
  })

  afterEach(async () => {
    if (server) {
      const closed = new Promise((resolve, reject) =>
        server.close((error) => (error ? reject(error) : resolve())),
      )
      server.closeAllConnections()
      await closed
    }
    db?.close()
  })

  it('runs complete F0 -> F1 -> F2 workflow over authenticated HTTP cookies', async () => {
    // 1. F0 registers and creates F1 (manager) + two F2 (staff) accounts
    const f0 = await api('/auth/register', {
      method: 'POST',
      body: { companyName: 'HTTP RBAC Co', name: 'Owner F0', email: 'f0@test.local', password },
    })
    expect(f0.status).toBe(201)

    const leader1Res = await api('/auth/users', {
      method: 'POST',
      cookie: f0.cookie,
      body: { name: 'Leader 1', email: 'f1@test.local', password, role: 'manager' },
    })
    const member1Res = await api('/auth/users', {
      method: 'POST',
      cookie: f0.cookie,
      body: { name: 'Member 1', email: 'f2a@test.local', password, role: 'staff' },
    })
    const member2Res = await api('/auth/users', {
      method: 'POST',
      cookie: f0.cookie,
      body: { name: 'Member 2', email: 'f2b@test.local', password, role: 'staff' },
    })
    expect(leader1Res.status).toBe(201)
    expect(member1Res.status).toBe(201)
    expect(member2Res.status).toBe(201)

    const leader1Id = leader1Res.body.user.id
    const member1Id = member1Res.body.user.id
    const member2Id = member2Res.body.user.id

    // 2. F0 assigns member1 to leader1 and sets category scope
    const assign = await api('/team/assignments', {
      method: 'POST',
      cookie: f0.cookie,
      body: { userId: member1Id, leaderId: leader1Id },
    })
    expect(assign.status).toBe(200)

    const scopeSet = await api(`/team/users/${leader1Id}/scopes`, {
      method: 'PUT',
      cookie: f0.cookie,
      body: { categories: ['Phones'] },
    })
    expect(scopeSet.status).toBe(200)

    // F0 assigns a job to member2 (outside leader1's team)
    const otherJob = await api('/jobs', {
      method: 'POST',
      cookie: f0.cookie,
      body: { title: 'Laptop audit', category: 'Laptops', assigneeId: member2Id },
    })
    expect(otherJob.status).toBe(201)

    // 3. F1 signs in, sees only own team, assigns job to member1, blocked on member2
    const f1 = await api('/auth/login', {
      method: 'POST',
      body: { email: 'f1@test.local', password },
    })
    expect(f1.status).toBe(200)

    const f1Scope = await api('/team/scope', { cookie: f1.cookie })
    expect(f1Scope.body.scope).toMatchObject({
      tier: 'F1',
      isTenantWide: false,
      teamMemberIds: [member1Id],
      categories: ['Phones'],
    })

    const teamJob = await api('/jobs', {
      method: 'POST',
      cookie: f1.cookie,
      body: { title: 'Check Phone prices', category: 'Phones', assigneeId: member1Id },
    })
    expect(teamJob.status).toBe(201)

    const blockedAssign = await api('/jobs', {
      method: 'POST',
      cookie: f1.cookie,
      body: { title: 'Cross-team assign', category: 'Phones', assigneeId: member2Id },
    })
    expect(blockedAssign.status).toBe(403)

    // 4. F2 signs in, sees only own job, completes it, blocked from assigning or touching member2's job
    const f2 = await api('/auth/login', {
      method: 'POST',
      body: { email: 'f2a@test.local', password },
    })
    expect(f2.status).toBe(200)

    const f2Jobs = await api('/jobs', { cookie: f2.cookie })
    expect(f2Jobs.body.jobs.map((j) => j.id)).toEqual([teamJob.body.job.id])

    const updated = await api(`/jobs/${teamJob.body.job.id}/status`, {
      method: 'PATCH',
      cookie: f2.cookie,
      body: { status: 'completed', reportNote: 'Done checking 10 SKUs' },
    })
    expect(updated.status).toBe(200)
    expect(updated.body.job.status).toBe('completed')

    const blockedUpdate = await api(`/jobs/${otherJob.body.job.id}/status`, {
      method: 'PATCH',
      cookie: f2.cookie,
      body: { status: 'in_progress' },
    })
    expect(blockedUpdate.status).toBe(403)
  })
})
