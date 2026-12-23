import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { openDatabase } from '../../database.mjs'
import { loadModuleRoutes } from '../../route-loader.mjs'
import { createTeamJobs } from '../team-jobs/service.mjs'
import { createEmployeeOverview } from './service.mjs'

describe('employee overview plan permissions', () => {
  let db
  let now
  let teamJobs
  let overview
  let owner
  let admin
  let leader
  let member

  const seedTenant = (tenantId) => {
    db.prepare('INSERT INTO tenants(id,name,created_at) VALUES(?,?,?)').run(
      tenantId,
      tenantId,
      now.toISOString(),
    )
  }

  const seedUser = (tenantId, userId, role) => {
    db.prepare('INSERT INTO users(id,tenant_id,name,role) VALUES(?,?,?,?)').run(
      userId,
      tenantId,
      userId,
      role,
    )
    return { tenantId, userId, role }
  }

  beforeEach(async () => {
    db = openDatabase()
    now = new Date('2026-12-01T10:00:00.000Z')
    teamJobs = createTeamJobs(db, { now: () => now })
    overview = createEmployeeOverview(db, { now: () => now })
    seedTenant('tenant-a')
    seedTenant('tenant-b')
    owner = seedUser('tenant-a', 'owner-a', 'owner')
    admin = seedUser('tenant-a', 'admin-a', 'admin')
    leader = seedUser('tenant-a', 'leader-a', 'manager')
    member = seedUser('tenant-a', 'member-a', 'staff')
    seedUser('tenant-a', 'leader-b', 'manager')
    seedUser('tenant-a', 'member-b', 'staff')
    await teamJobs.assignMemberToLeader(owner, { userId: 'member-a', leaderId: 'leader-a' })
    await teamJobs.assignMemberToLeader(owner, { userId: 'member-b', leaderId: 'leader-b' })
    await teamJobs.setUserProductScopes(owner, 'leader-a', { categories: ['Phones'] })
  })

  afterEach(() => db?.close())

  it('keeps plan writes restricted to the owning leader and makes Admin read-only', async () => {
    const plan = (
      await overview.createPlan(leader, {
        periodType: 'week',
        periodStart: '2026-11-30',
        title: 'Team plan',
      })
    ).plan
    const otherLeader = seedUser('tenant-a', 'leader-c', 'manager')

    expect((await overview.getPlanDetail(admin, plan.id)).plan.id).toBe(plan.id)
    await expect(
      overview.createPlan(admin, {
        periodType: 'week',
        periodStart: '2026-11-30',
        title: 'Admin plan',
      }),
    ).rejects.toThrow(/Chỉ Leader/i)
    await expect(overview.updatePlan(admin, plan.id, { title: 'Admin edit' })).rejects.toThrow(
      /Chỉ Leader/i,
    )
    await expect(overview.deletePlan(admin, plan.id)).rejects.toThrow(/Chỉ Leader/i)
    await expect(
      overview.updatePlan(otherLeader, plan.id, { title: 'Other leader edit' }),
    ).rejects.toThrow(/phạm vi được phép/i)

    expect(await overview.deletePlan(leader, plan.id)).toMatchObject({ deleted: true })
    await expect(overview.getPlanDetail(admin, plan.id)).rejects.toThrow(/Không tìm thấy kế hoạch/i)
  })

  it('prevents deleting plans that contain work or have child plans', async () => {
    const job = (
      await teamJobs.createJob(leader, {
        title: 'Prepare phone campaign',
        category: 'Phones',
        assigneeId: member.userId,
      })
    ).job
    const month = (
      await overview.createPlan(leader, {
        periodType: 'month',
        periodStart: '2026-11-01',
        title: 'November plan',
      })
    ).plan
    const week = (
      await overview.createPlan(leader, {
        periodType: 'week',
        periodStart: '2026-11-30',
        parentPlanId: month.id,
        title: 'Week plan',
        jobIds: [job.id],
      })
    ).plan

    await expect(overview.deletePlan(leader, week.id)).rejects.toThrow(/có công việc/i)
    await expect(overview.deletePlan(leader, month.id)).rejects.toThrow(/kế hoạch tuần/i)
  })

  it('registers a tenant-scoped overview API route automatically', async () => {
    const routes = await loadModuleRoutes()
    const handler = routes.find((route) => route.module === 'employee-overview')?.handleRoute
    expect(handler).toBeTypeOf('function')

    let response
    const url = new URL(
      'http://localhost/api/v1/employee-overview?viewMode=general&periodType=week&periodStart=2026-11-30',
    )
    const handled = await handler({
      request: new Request(url),
      url,
      actor: owner,
      db,
      readJson: async () => ({}),
      send: (status, body) => {
        response = { status, body }
      },
      fail: (status, code, message) => Object.assign(new Error(message), { status, code }),
    })
    expect(handled).toBe(true)
    expect(response.status).toBe(200)
    expect(response.body.viewMode).toBe('general')
    expect(response.body.groups).toBeDefined()

    let performanceResponse
    const performanceUrl = new URL(
      'http://localhost/api/v1/employee-overview/users/member-a/performance',
    )
    const performanceHandled = await handler({
      request: new Request(performanceUrl),
      url: performanceUrl,
      actor: owner,
      db,
      readJson: async () => ({}),
      send: (status, body) => {
        performanceResponse = { status, body }
      },
      fail: (status, code, message) => Object.assign(new Error(message), { status, code }),
    })
    expect(performanceHandled).toBe(true)
    expect(performanceResponse).toMatchObject({
      status: 200,
      body: { employeeId: 'member-a', jobs: [], completionEvents: [] },
    })
  })
})
