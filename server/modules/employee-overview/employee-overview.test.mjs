import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { openDatabase } from '../../database.mjs'
import { createTeamJobs } from '../team-jobs/service.mjs'
import { createEmployeeOverview } from './service.mjs'

describe('employee overview and team planning', () => {
  let db
  let now
  let teamJobs
  let overview
  let owner
  let admin
  let leader
  let member
  let otherMember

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
    otherMember = seedUser('tenant-a', 'member-b', 'staff')
    await teamJobs.assignMemberToLeader(owner, { userId: 'member-a', leaderId: 'leader-a' })
    await teamJobs.assignMemberToLeader(owner, { userId: 'member-b', leaderId: 'leader-b' })
    await teamJobs.setUserProductScopes(owner, 'leader-a', { categories: ['Phones'] })
  })

  afterEach(() => db?.close())

  const addJob = async (actor, input) => (await teamJobs.createJob(actor, input)).job
  const addPlan = async (actor, input) => (await overview.createPlan(actor, input)).plan

  it('creates month and week plans and aggregates linked task progress by employee', async () => {
    const pending = await addJob(leader, {
      title: 'Update phone listings',
      category: 'Phones',
      assigneeId: member.userId,
    })
    const completed = await addJob(leader, {
      title: 'Verify phone stock',
      category: 'Phones',
      assigneeId: member.userId,
    })
    await teamJobs.updateJobStatus(member, completed.id, {
      status: 'completed',
      reportNote: 'Stock checked',
    })

    const month = await addPlan(leader, {
      periodType: 'month',
      periodStart: '2026-11-01',
      title: 'November sales readiness',
    })
    await overview.createPlan(leader, {
      periodType: 'week',
      periodStart: '2026-11-23',
      parentPlanId: month.id,
      title: 'Final week execution',
      jobIds: [pending.id, completed.id],
    })

    expect(
      (
        await overview.getOverview(leader, {
          periodType: 'month',
          periodStart: '2026-11-01',
        })
      ).taskSummary,
    ).toMatchObject({
      total: 2,
      pending: 1,
      completed: 1,
      notCompleted: 1,
      overdue: 1,
    })
    expect(
      (
        await overview.getEmployeeDetail(leader, member.userId, {
          periodType: 'month',
          periodStart: '2026-11-01',
        })
      ).tasks.map((task) => task.reportNote),
    ).toEqual(['', 'Stock checked'])
  })

  it('switches between all assigned jobs and jobs linked to the selected plan period', async () => {
    await addJob(leader, {
      title: 'Update phone listings',
      category: 'Phones',
      assigneeId: member.userId,
    })
    const completed = await addJob(leader, {
      title: 'Verify phone stock',
      category: 'Phones',
      assigneeId: member.userId,
    })
    await teamJobs.updateJobStatus(member, completed.id, { status: 'completed' })
    await addJob(owner, {
      title: 'Other team job',
      category: 'Phones',
      assigneeId: otherMember.userId,
    })

    const period = { periodType: 'week', periodStart: '2026-11-30' }
    const general = await overview.getOverview(leader, { ...period, viewMode: 'general' })
    const planned = await overview.getOverview(leader, { ...period, viewMode: 'plan' })

    expect(general.taskSummary).toMatchObject({
      total: 2,
      pending: 1,
      completed: 1,
      overdue: null,
    })
    expect(general.groups.flatMap((group) => group.employees)).toContainEqual(
      expect.objectContaining({ userId: member.userId, total: 2 }),
    )
    expect(planned.taskSummary.total).toBe(0)
    expect(
      (
        await overview.getEmployeeDetail(leader, member.userId, {
          ...period,
          viewMode: 'general',
        })
      ).tasks,
    ).toHaveLength(2)
  })

  it('returns tenant-scoped performance jobs, deadline outcomes, priorities, and audited completion cycles', async () => {
    const onTimeJob = await addJob(leader, {
      title: 'Complete phone report',
      category: 'Phones',
      assigneeId: member.userId,
      metadata: { priority: 'normal' },
    })
    const lateJob = await addJob(leader, {
      title: 'Complete stock review',
      category: 'Phones',
      assigneeId: member.userId,
      metadata: { priority: 'high' },
    })
    const reopenedJob = await addJob(leader, {
      title: 'Review campaign',
      category: 'Phones',
      assigneeId: member.userId,
      metadata: { priority: 'urgent' },
    })
    const unclassifiedJob = await addJob(leader, {
      title: 'Check new listing',
      category: 'Phones',
      assigneeId: member.userId,
      metadata: { priority: 'critical' },
    })

    await overview.createPlan(leader, {
      periodType: 'week',
      periodStart: '2026-11-30',
      title: 'December week one',
      jobIds: [onTimeJob.id, lateJob.id],
    })

    now = new Date('2026-12-02T10:00:00.000Z')
    await teamJobs.updateJobStatus(member, onTimeJob.id, { status: 'completed' })
    now = new Date('2026-12-04T10:00:00.000Z')
    await teamJobs.updateJobStatus(member, reopenedJob.id, { status: 'completed' })
    now = new Date('2026-12-05T10:00:00.000Z')
    await teamJobs.updateJobStatus(owner, reopenedJob.id, { status: 'in_progress' })
    now = new Date('2026-12-06T10:00:00.000Z')
    await teamJobs.updateJobStatus(member, reopenedJob.id, { status: 'completed' })
    now = new Date('2026-12-07T10:00:00.000Z')
    await teamJobs.updateJobStatus(member, lateJob.id, { status: 'completed' })

    const analytics = await overview.getPerformanceAnalytics(owner, member.userId)
    expect(analytics.jobs).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ jobId: onTimeJob.id, priority: 'normal' }),
        expect.objectContaining({ jobId: lateJob.id, priority: 'high' }),
        expect.objectContaining({ jobId: reopenedJob.id, priority: 'urgent' }),
        expect.objectContaining({ jobId: unclassifiedJob.id, priority: null }),
      ]),
    )
    expect(analytics.completionEvents).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          jobId: onTimeJob.id,
          completedAt: '2026-12-02T10:00:00.000Z',
          dueAt: '2026-12-06T23:59:59.999Z',
        }),
        expect.objectContaining({
          jobId: lateJob.id,
          completedAt: '2026-12-07T10:00:00.000Z',
          dueAt: '2026-12-06T23:59:59.999Z',
        }),
      ]),
    )
    expect(
      analytics.completionEvents
        .filter((event) => event.jobId === reopenedJob.id)
        .map((event) => [event.startedAt, event.durationMs]),
    ).toEqual([
      ['2026-12-01T10:00:00.000Z', 3 * 24 * 60 * 60 * 1000],
      ['2026-12-05T10:00:00.000Z', 24 * 60 * 60 * 1000],
    ])
    await expect(overview.getPerformanceAnalytics(leader, otherMember.userId)).rejects.toThrow(
      /phạm vi được phép/i,
    )

    const otherTenantOwner = seedUser('tenant-b', 'owner-tenant-b', 'owner')
    const otherTenantEmployee = seedUser('tenant-b', 'member-tenant-b', 'staff')
    await addJob(otherTenantOwner, {
      title: 'Other tenant task',
      assigneeId: otherTenantEmployee.userId,
      metadata: { priority: 'urgent' },
    })
    await expect(
      overview.getPerformanceAnalytics(owner, otherTenantEmployee.userId),
    ).rejects.toThrow(/phạm vi được phép/i)
  })

  it('restricts leaders to their assigned team and category scope', async () => {
    const outsideJob = await addJob(owner, {
      title: 'Other team job',
      category: 'Phones',
      assigneeId: otherMember.userId,
    })

    await expect(
      overview.getEmployeeDetail(leader, otherMember.userId, {
        periodType: 'week',
        periodStart: '2026-11-30',
      }),
    ).rejects.toThrow(/phạm vi được phép/i)
    expect((await overview.listAvailableJobs(leader)).jobs).toEqual([])
    await expect(
      overview.createPlan(leader, {
        periodType: 'week',
        periodStart: '2026-11-30',
        title: 'Unauthorized plan',
        jobIds: [outsideJob.id],
      }),
    ).rejects.toThrow(/ngoài phạm vi/i)
  })

  it('rejects invalid calendar periods and links jobs to only one plan', async () => {
    const job = await addJob(leader, {
      title: 'Prepare phone campaign',
      category: 'Phones',
      assigneeId: member.userId,
    })
    await expect(
      overview.createPlan(leader, {
        periodType: 'week',
        periodStart: '2026-11-29',
        title: 'Sunday start is invalid',
      }),
    ).rejects.toThrow(/thứ Hai/i)

    await overview.createPlan(leader, {
      periodType: 'week',
      periodStart: '2026-11-30',
      title: 'Week one',
      jobIds: [job.id],
    })
    await expect(
      overview.createPlan(leader, {
        periodType: 'week',
        periodStart: '2026-12-07',
        title: 'Week two',
        jobIds: [job.id],
      }),
    ).rejects.toThrow()
  })

  it('lets leaders edit their plans, set task deadlines, and reports real monthly outcomes', async () => {
    const job = await addJob(leader, {
      title: 'Verify phone stock',
      category: 'Phones',
      assigneeId: member.userId,
      priority: 'high',
    })
    const month = await addPlan(leader, {
      periodType: 'month',
      periodStart: '2026-11-01',
      title: 'November sales readiness',
    })
    const week = await addPlan(leader, {
      periodType: 'week',
      periodStart: '2026-11-30',
      parentPlanId: month.id,
      title: 'Final week',
      jobs: [{ jobId: job.id, dueDate: '2026-12-03' }],
    })

    await expect(teamJobs.updateJobStatus(admin, job.id, { status: 'failed' })).rejects.toThrow(
      /Chỉ Leader phụ trách/i,
    )
    await overview.updatePlan(leader, week.id, { title: 'Final week revised' })
    await teamJobs.updateJobStatus(member, job.id, {
      status: 'completed',
      reportNote: 'Stock verified',
    })

    const report = await overview.getPlanReport(admin, {
      periodType: 'month',
      periodStart: '2026-11-01',
    })
    const monthlyReport = report.plans.find((plan) => plan.id === month.id)
    const weeklyReport = report.plans.find((plan) => plan.id === week.id)
    expect(monthlyReport).toMatchObject({
      summary: { total: 1, completed: 1, completionRate: 100 },
      tasks: [expect.objectContaining({ reportNote: 'Stock verified' })],
    })
    expect(weeklyReport).toMatchObject({
      title: 'Final week revised',
      summary: { total: 1, completed: 1, completionRate: 100 },
      tasks: [
        expect.objectContaining({
          dueAt: '2026-12-03T23:59:59.999Z',
          priority: 'high',
        }),
      ],
    })
    expect((await overview.getPlanDetail(admin, week.id)).history).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ action: 'team.plan.created' }),
        expect.objectContaining({ action: 'team.plan.updated' }),
        expect.objectContaining({ action: 'jobs.status.update' }),
      ]),
    )
  })
})
