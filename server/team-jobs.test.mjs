import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { openDatabase } from './database.mjs'
import { loadModuleRoutes } from './route-loader.mjs'
import { createAccounts } from './modules/accounts/service.mjs'
import { createTeamJobs } from './modules/team-jobs/service.mjs'
import { handleRoute } from './modules/team-jobs/team-jobs.routes.mjs'

describe('Team hierarchy, product scopes, work jobs, and brute-force lockout', () => {
  let db
  let currentTime
  let teamJobs
  let accounts

  const seedTenant = (tenantId) => {
    db.prepare('INSERT INTO tenants(id,name,created_at) VALUES(?,?,?)').run(
      tenantId,
      `Tenant ${tenantId}`,
      currentTime.toISOString(),
    )
  }

  const seedUser = (tenantId, userId, role, active = 1) => {
    db.prepare('INSERT INTO users(id,tenant_id,name,role,active) VALUES(?,?,?,?,?)').run(
      userId,
      tenantId,
      `User ${userId}`,
      role,
      active,
    )
    return { tenantId, userId, role }
  }

  beforeEach(() => {
    db = openDatabase()
    currentTime = new Date('2026-11-27T10:00:00.000Z')
    teamJobs = createTeamJobs(db, { now: () => currentTime })
    accounts = createAccounts(db, { now: () => currentTime })
    seedTenant('tenant-a')
    seedTenant('tenant-b')
  })

  afterEach(() => {
    delete process.env.ALLOW_PUBLIC_REGISTRATION
    db?.close()
  })

  it('enforces F0-only team assignment, single leader per member, and F1/F2 scoping', () => {
    const owner = seedUser('tenant-a', 'owner-a', 'owner')
    const leader1 = seedUser('tenant-a', 'leader-1', 'manager')
    seedUser('tenant-a', 'leader-2', 'manager')
    const member1 = seedUser('tenant-a', 'member-1', 'staff')
    seedUser('tenant-a', 'member-2', 'staff')
    seedUser('tenant-b', 'member-b', 'staff')

    expect(
      teamJobs.assignMemberToLeader(owner, { userId: 'member-1', leaderId: 'leader-1' }),
    ).toEqual({ assigned: true, userId: 'member-1', leaderId: 'leader-1' })

    // Re-assigning updates the single leader instead of creating duplicates
    teamJobs.assignMemberToLeader(owner, { userId: 'member-1', leaderId: 'leader-2' })
    expect(teamJobs.listTeamAssignments(owner).assignments).toHaveLength(1)
    expect(teamJobs.listTeamAssignments(owner).assignments[0].leaderId).toBe('leader-2')

    // Move member-1 back to leader-1 and assign member-2 to leader-2
    teamJobs.assignMemberToLeader(owner, { userId: 'member-1', leaderId: 'leader-1' })
    teamJobs.assignMemberToLeader(owner, { userId: 'member-2', leaderId: 'leader-2' })
    db.prepare(
      `INSERT INTO tiktokshop_accounts(
        tenant_id,shop_id,ciphertext,nonce,auth_tag,account_name,created_at,updated_at
      ) VALUES(?,?,?,?,?,?,?,?)`,
    ).run(
      'tenant-a',
      'shop-visible',
      'cipher',
      'nonce',
      'tag',
      'Visible Shop',
      currentTime.toISOString(),
      currentTime.toISOString(),
    )
    db.prepare(
      `INSERT INTO tiktokshop_user_assignments(
        tenant_id,shop_id,user_id,assigned_by,created_at
      ) VALUES(?,?,?,?,?)`,
    ).run('tenant-a', 'shop-visible', 'member-1', owner.userId, currentTime.toISOString())
    db.prepare(
      `INSERT INTO tiktokshop_account_categories(
        tenant_id,shop_id,category,assigned_by,created_at
      ) VALUES(?,?,?,?,?)`,
    ).run(
      'tenant-a',
      'shop-visible',
      'Mỹ phẩm',
      owner.userId,
      currentTime.toISOString(),
    )
    expect(teamJobs.getMyScope(leader1)).toMatchObject({
      tier: 'F1',
      teamMemberIds: ['member-1'],
      userIds: ['leader-1', 'member-1'],
      categories: ['Mỹ phẩm'],
      shopIds: ['shop-visible'],
    })

    // Leader 1 only sees member-1
    expect(teamJobs.listTeamAssignments(leader1).assignments.map((a) => a.userId)).toEqual([
      'member-1',
    ])
    // Leader and Member cannot manage assignments
    expect(() =>
      teamJobs.assignMemberToLeader(leader1, { userId: 'member-2', leaderId: 'leader-1' }),
    ).toThrow(/quản trị viên/i)
    expect(() => teamJobs.listTeamAssignments(member1)).toThrow(/không có quyền/i)
    // Cross-tenant member cannot be assigned
    expect(() =>
      teamJobs.assignMemberToLeader(owner, { userId: 'member-b', leaderId: 'leader-1' }),
    ).toThrow(/Không tìm thấy/)
    // Cannot assign F1 as member or F2 as leader
    expect(() =>
      teamJobs.assignMemberToLeader(owner, { userId: 'leader-2', leaderId: 'leader-1' }),
    ).toThrow(/cấp F2/)
    expect(() =>
      teamJobs.assignMemberToLeader(owner, { userId: 'member-1', leaderId: 'member-2' }),
    ).toThrow(/F1/)

    expect(teamJobs.unassignMember(owner, 'member-2')).toEqual({
      removed: true,
      userId: 'member-2',
    })
  })

  it('enforces product category scopes and job delegation/execution across F0, F1, and F2', () => {
    const owner = seedUser('tenant-a', 'owner-a', 'owner')
    const leader1 = seedUser('tenant-a', 'leader-1', 'manager')
    const member1 = seedUser('tenant-a', 'member-1', 'staff')
    seedUser('tenant-a', 'member-2', 'staff')
    seedUser('tenant-a', 'member-3', 'staff')

    teamJobs.assignMemberToLeader(owner, { userId: 'member-1', leaderId: 'leader-1' })
    teamJobs.assignMemberToLeader(owner, { userId: 'member-3', leaderId: 'leader-1' })
    const savedScopes = teamJobs.setUserProductScopes(owner, 'leader-1', {
      categories: ['Phones', 'phones', 'Tablets'],
    })
    expect(savedScopes.categories).toEqual(['Phones', 'Tablets'])
    teamJobs.setUserProductScopes(owner, 'member-3', { categories: ['Tablets'] })
    expect(teamJobs.getMyScope(leader1)).toMatchObject({
      teamMemberIds: ['member-1', 'member-3'],
      userIds: ['leader-1', 'member-1', 'member-3'],
      categories: ['Phones', 'Tablets'],
    })
    expect(() =>
      teamJobs.setUserProductScopes(leader1, 'member-1', { categories: ['Phones'] }),
    ).toThrow(/quản trị viên/i)
    expect(teamJobs.listProductScopes(leader1, 'member-1').scopes).toEqual([])
    expect(() => teamJobs.listProductScopes(leader1, 'member-2')).toThrow(/không có quyền/i)
    expect(() => teamJobs.listProductScopes(member1, 'member-2')).toThrow(/không có quyền/i)

    // F1 can create a job for own team member within category scope
    const { job: teamJob } = teamJobs.createJob(leader1, {
      title: 'Update Phone SKU prices',
      category: 'phones',
      assigneeId: 'member-1',
    })
    expect(teamJob.status).toBe('pending')

    // F1 cannot assign outside own team or outside own category scope
    expect(() =>
      teamJobs.createJob(leader1, {
        title: 'Unauthorized team assign',
        category: 'Phones',
        assigneeId: 'member-2',
      }),
    ).toThrow(/thuộc nhóm mình/)
    expect(() =>
      teamJobs.createJob(leader1, {
        title: 'Out of scope category',
        category: 'Laptops',
        assigneeId: 'member-1',
      }),
    ).toThrow(/ngoài phạm vi/)

    // F2 cannot create jobs
    expect(() =>
      teamJobs.createJob(member1, {
        title: 'Member trying to assign',
        assigneeId: 'member-1',
      }),
    ).toThrow(/không có quyền/)

    // F0 can assign to anyone
    const { job: otherJob } = teamJobs.createJob(owner, {
      title: 'Audit Laptop stock',
      category: 'Laptops',
      assigneeId: 'member-2',
    })

    // Job visibility: F2 sees only own, F1 sees own + team, F0 sees all
    expect(teamJobs.listJobs(member1).jobs.map((j) => j.id)).toEqual([teamJob.id])
    expect(teamJobs.listJobs(leader1).jobs.map((j) => j.id)).toEqual([teamJob.id])
    expect(teamJobs.listJobs(owner).jobs.map((j) => j.id)).toHaveLength(2)

    // F2 updates own job lifecycle
    const { job: completed } = teamJobs.updateJobStatus(member1, teamJob.id, {
      status: 'completed',
      reportNote: 'All 12 SKUs updated',
    })
    expect(completed.status).toBe('completed')
    expect(completed.reportNote).toBe('All 12 SKUs updated')

    // F2 cannot reopen completed job or touch another member's job
    expect(() => teamJobs.updateJobStatus(member1, teamJob.id, { status: 'in_progress' })).toThrow(
      /đã hoàn thành/,
    )
    expect(() => teamJobs.updateJobStatus(member1, otherJob.id, { status: 'in_progress' })).toThrow(
      /ngoài phạm vi/,
    )

    // F0 can reopen completed job
    const { job: reopened } = teamJobs.updateJobStatus(owner, teamJob.id, {
      status: 'in_progress',
    })
    expect(reopened.status).toBe('in_progress')
  })

  it('auto-discovers team-jobs routes and dispatches HTTP handlers cleanly', async () => {
    const routes = await loadModuleRoutes()
    expect(routes.some((route) => route.module === 'team-jobs')).toBe(true)

    const owner = seedUser('tenant-a', 'owner-a', 'owner')
    let responseStatus = null
    let responseBody = null
    const handled = await handleRoute({
      request: { method: 'GET' },
      url: new URL('http://inventory.local/api/v1/team/scope'),
      actor: owner,
      db,
      readJson: async () => ({}),
      send: (status, body) => {
        responseStatus = status
        responseBody = body
      },
      fail: (status, code, message) => Object.assign(new Error(message), { status, code }),
    })
    expect(handled).toBe(true)
    expect(responseStatus).toBe(200)
    expect(responseBody).toEqual({
      scope: {
        tier: 'F0',
        isTenantWide: true,
        teamMemberIds: [],
        categories: [],
        userIds: ['owner-a'],
        shopIds: [],
      },
    })
  })

  it('locks accounts after 5 failed logins, allows F0 unlock, and respects registration toggle', async () => {
    const ownerAccount = await accounts.register({
      companyName: 'Lockout Co',
      name: 'Owner',
      email: 'owner@lockout.test',
      password: 'owner-password-1234',
    })
    const { user: staff } = await accounts.createUser(ownerAccount.actor, {
      name: 'Staff One',
      email: 'staff@lockout.test',
      password: 'staff-password-1234',
      role: 'staff',
    })

    for (let attempt = 0; attempt < 5; attempt++) {
      await expect(
        accounts.login({ email: 'staff@lockout.test', password: 'wrong-password-1234' }),
      ).rejects.toMatchObject({ status: 401, code: 'INVALID_CREDENTIALS' })
    }

    // Account is now locked; even correct password returns uniform 401
    await expect(
      accounts.login({ email: 'staff@lockout.test', password: 'staff-password-1234' }),
    ).rejects.toMatchObject({ status: 401, code: 'INVALID_CREDENTIALS' })

    const lockedRow = db
      .prepare('SELECT status,failed_login_count,locked_until FROM users WHERE id=?')
      .get(staff.id)
    expect(lockedRow.status).toBe('locked')
    expect(lockedRow.failed_login_count).toBe(5)
    expect(lockedRow.locked_until).toBeTruthy()

    // F0 unlocks account via updateUser({ active: true })
    accounts.updateUser(ownerAccount.actor, staff.id, { active: true })
    const signedIn = await accounts.login({
      email: 'staff@lockout.test',
      password: 'staff-password-1234',
    })
    expect(signedIn.user.id).toBe(staff.id)

    // Public registration can be disabled via env flag without touching server/http.mjs
    process.env.ALLOW_PUBLIC_REGISTRATION = 'false'
    await expect(
      accounts.register({
        companyName: 'Blocked Co',
        name: 'Blocked',
        email: 'blocked@lockout.test',
        password: 'blocked-password-1234',
      }),
    ).rejects.toMatchObject({ status: 403, code: 'REGISTRATION_DISABLED' })
  })
})
