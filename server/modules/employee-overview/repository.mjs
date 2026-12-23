function priorityFromMetadata(metadataJson) {
  const parsed = metadataJson ? JSON.parse(metadataJson) : {}
  const metadata = parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {}
  return ['low', 'normal', 'high', 'urgent'].includes(metadata.priority) ? metadata.priority : null
}

export async function listUsers(db, tenantId, userIds = null) {
  if (Array.isArray(userIds)) {
    if (!userIds.length) return []
    const rows = await db
      .prepare(
        `SELECT id,name,role,active FROM users
        WHERE tenant_id=? AND id IN (${userIds.map(() => '?').join(',')}) ORDER BY name,id`,
      )
      .all(tenantId, ...userIds)
    return rows.map((row) => ({ ...row, active: Boolean(row.active) }))
  }
  const rows = await db
    .prepare('SELECT id,name,role,active FROM users WHERE tenant_id=? ORDER BY name,id')
    .all(tenantId)
  return rows.map((row) => ({ ...row, active: Boolean(row.active) }))
}

export async function listAssignments(db, tenantId, userIds = null) {
  const params = [tenantId]
  let filter = ''
  if (Array.isArray(userIds)) {
    if (!userIds.length) return []
    filter = ` AND a.user_id IN (${userIds.map(() => '?').join(',')})`
    params.push(...userIds)
  }
  return db
    .prepare(
      `SELECT a.user_id AS userId,a.leader_id AS leaderId,l.name AS leaderName
      FROM user_assignments a
      JOIN users l ON l.tenant_id=a.tenant_id AND l.id=a.leader_id
      WHERE a.tenant_id=?${filter}`,
    )
    .all(...params)
}

export async function listPlans(db, { tenantId, periodType, periodStart, leaderId = null }) {
  const conditions = [
    `(
      (p.period_type=? AND p.period_start=?)
      OR (?='month' AND p.period_type='week' AND p.parent_plan_id IN (
        SELECT mp.id FROM employee_plans mp
        WHERE mp.tenant_id=? AND mp.period_type='month' AND mp.period_start=?
      ))
    )`,
  ]
  const params = [periodType, periodStart, periodType, tenantId, periodStart]
  if (leaderId) {
    conditions.push('p.leader_id=?')
    params.push(leaderId)
  }
  return db
    .prepare(
      `SELECT p.id,p.leader_id AS leaderId,l.name AS leaderName,p.parent_plan_id AS parentPlanId,
        p.period_type AS periodType,p.period_start AS periodStart,p.period_end AS periodEnd,
        p.title,p.note,p.created_at AS createdAt,p.updated_at AS updatedAt
      FROM employee_plans p
      JOIN users l ON l.tenant_id=p.tenant_id AND l.id=p.leader_id
      WHERE p.tenant_id=? AND ${conditions.join(' AND ')}
      ORDER BY p.period_start,p.period_type,p.title`,
    )
    .all(tenantId, ...params)
}

export async function listParentPlans(db, { tenantId, periodStart, leaderId = null }) {
  const conditions = ['p.tenant_id=?', "p.period_type='month'", 'p.period_start=?']
  const params = [tenantId, periodStart]
  if (leaderId) {
    conditions.push('p.leader_id=?')
    params.push(leaderId)
  }
  return db
    .prepare(
      `SELECT p.id,p.leader_id AS leaderId,l.name AS leaderName,p.parent_plan_id AS parentPlanId,
        p.period_type AS periodType,p.period_start AS periodStart,p.period_end AS periodEnd,
        p.title,p.note,p.created_at AS createdAt,p.updated_at AS updatedAt
      FROM employee_plans p
      JOIN users l ON l.tenant_id=p.tenant_id AND l.id=p.leader_id
      WHERE ${conditions.join(' AND ')}
      ORDER BY p.period_start,p.title`,
    )
    .all(...params)
}

export async function listPlanJobs(
  db,
  { tenantId, periodType, periodStart, leaderId = null, userId = null },
) {
  const conditions = [
    `(
      (p.period_type='week' AND p.period_start=?)
      OR (?='month' AND p.period_type='week' AND p.parent_plan_id IN (
        SELECT mp.id FROM employee_plans mp
        WHERE mp.tenant_id=? AND mp.period_type='month' AND mp.period_start=?
      ))
    )`,
  ]
  const params = [periodStart, periodType, tenantId, periodStart]
  if (leaderId) {
    conditions.push('p.leader_id=?')
    params.push(leaderId)
  }
  if (userId) {
    conditions.push('j.assignee_id=?')
    params.push(userId)
  }
  const rows = await db
    .prepare(
      `SELECT pp.id AS planJobId,pp.due_at AS dueAt,p.id AS planId,p.title AS planTitle,
        p.parent_plan_id AS parentPlanId,p.period_type AS planPeriodType,
        p.period_start AS planPeriodStart,
        j.id AS jobId,j.title AS jobTitle,j.description,j.category,j.assignee_id AS assigneeId,
        u.name AS assigneeName,j.status,j.report_note AS reportNote,j.metadata_json AS metadataJson,
        j.created_at AS createdAt,j.updated_at AS updatedAt
      FROM employee_plan_jobs pp
      JOIN employee_plans p ON p.tenant_id=pp.tenant_id AND p.id=pp.plan_id
      JOIN work_jobs j ON j.tenant_id=pp.tenant_id AND j.id=pp.work_job_id
      JOIN users u ON u.tenant_id=j.tenant_id AND u.id=j.assignee_id
      WHERE pp.tenant_id=? AND ${conditions.join(' AND ')}
      ORDER BY pp.due_at,j.title,j.id`,
    )
    .all(tenantId, ...params)
  return rows.map(({ metadataJson, ...task }) => ({
    ...task,
    priority: priorityFromMetadata(metadataJson),
  }))
}

export async function listAllJobs(db, { tenantId, userIds = null, userId = null }) {
  const conditions = ['j.tenant_id=?']
  const params = [tenantId]
  if (Array.isArray(userIds)) {
    if (!userIds.length) return []
    conditions.push(`j.assignee_id IN (${userIds.map(() => '?').join(',')})`)
    params.push(...userIds)
  }
  if (userId) {
    conditions.push('j.assignee_id=?')
    params.push(userId)
  }
  const rows = await db
    .prepare(
      `SELECT pp.id AS planJobId,pp.due_at AS dueAt,p.id AS planId,p.title AS planTitle,
        p.parent_plan_id AS parentPlanId,p.period_type AS planPeriodType,
        p.period_start AS planPeriodStart,
        j.id AS jobId,j.title AS jobTitle,j.description,j.category,j.assignee_id AS assigneeId,
        u.name AS assigneeName,j.status,j.report_note AS reportNote,j.metadata_json AS metadataJson,
        j.created_at AS createdAt,j.updated_at AS updatedAt
      FROM work_jobs j
      JOIN users u ON u.tenant_id=j.tenant_id AND u.id=j.assignee_id
      LEFT JOIN employee_plan_jobs pp ON pp.tenant_id=j.tenant_id AND pp.work_job_id=j.id
      LEFT JOIN employee_plans p ON p.tenant_id=pp.tenant_id AND p.id=pp.plan_id
      WHERE ${conditions.join(' AND ')}
      ORDER BY j.created_at DESC,j.id DESC`,
    )
    .all(...params)
  return rows.map(({ metadataJson, ...task }) => ({
    ...task,
    priority: priorityFromMetadata(metadataJson),
  }))
}

export async function listPerformanceJobs(db, tenantId, userId) {
  const rows = await db
    .prepare(
      `SELECT j.id AS jobId,j.title,j.status,j.category,j.assignee_id AS assigneeId,
        j.created_at AS createdAt,pp.due_at AS dueAt,j.metadata_json AS metadataJson
      FROM work_jobs j
      LEFT JOIN employee_plan_jobs pp ON pp.tenant_id=j.tenant_id AND pp.work_job_id=j.id
      WHERE j.tenant_id=? AND j.assignee_id=?
      ORDER BY j.created_at,j.id`,
    )
    .all(tenantId, userId)
  return rows.map(({ metadataJson, ...job }) => {
    const metadata = metadataJson ? JSON.parse(metadataJson) : {}
    return {
      ...job,
      metadata:
        metadata && typeof metadata === 'object' && !Array.isArray(metadata) ? metadata : {},
    }
  })
}

export async function listPerformanceStatusEvents(db, tenantId, userId) {
  return db
    .prepare(
      `SELECT e.id,e.entity_id AS jobId,e.created_at AS changedAt,e.details_json AS detailsJson
      FROM audit_events e
      JOIN work_jobs j ON j.tenant_id=e.tenant_id AND j.id=e.entity_id
      WHERE e.tenant_id=? AND j.assignee_id=? AND e.action='jobs.status.update'
      ORDER BY e.created_at,e.id`,
    )
    .all(tenantId, userId)
}

export async function listAvailableJobs(db, { tenantId, userIds = null }) {
  const conditions = [
    'j.tenant_id=?',
    'NOT EXISTS (SELECT 1 FROM employee_plan_jobs pp WHERE pp.tenant_id=j.tenant_id AND pp.work_job_id=j.id)',
  ]
  const params = [tenantId]
  if (Array.isArray(userIds)) {
    if (!userIds.length) return []
    conditions.push(`j.assignee_id IN (${userIds.map(() => '?').join(',')})`)
    params.push(...userIds)
  }
  const rows = await db
    .prepare(
      `SELECT j.id,j.title,j.category,j.assignee_id AS assigneeId,u.name AS assigneeName,
        j.status,j.metadata_json AS metadataJson
      FROM work_jobs j
      JOIN users u ON u.tenant_id=j.tenant_id AND u.id=j.assignee_id
      WHERE ${conditions.join(' AND ')}
      ORDER BY j.created_at DESC,j.id DESC`,
    )
    .all(...params)
  return rows.map(({ metadataJson, ...job }) => ({
    ...job,
    priority: priorityFromMetadata(metadataJson),
  }))
}

export async function findPlan(db, tenantId, planId) {
  const row = await db
    .prepare(
      `SELECT id,leader_id AS leaderId,parent_plan_id AS parentPlanId,
        period_type AS periodType,period_start AS periodStart,period_end AS periodEnd,
        title,note,created_at AS createdAt,updated_at AS updatedAt
      FROM employee_plans WHERE tenant_id=? AND id=?`,
    )
    .get(tenantId, planId)
  return row ?? null
}

export async function listPlanJobsById(db, tenantId, planId) {
  const rows = await db
    .prepare(
      `SELECT pp.id AS planJobId,pp.due_at AS dueAt,p.id AS planId,p.title AS planTitle,
        p.parent_plan_id AS parentPlanId,p.period_type AS planPeriodType,
        p.period_start AS planPeriodStart,j.id AS jobId,j.title AS jobTitle,
        j.description,j.category,j.assignee_id AS assigneeId,u.name AS assigneeName,
        j.status,j.report_note AS reportNote,j.metadata_json AS metadataJson,
        j.created_at AS createdAt,j.updated_at AS updatedAt
      FROM employee_plan_jobs pp
      JOIN employee_plans p ON p.tenant_id=pp.tenant_id AND p.id=pp.plan_id
      JOIN work_jobs j ON j.tenant_id=pp.tenant_id AND j.id=pp.work_job_id
      JOIN users u ON u.tenant_id=j.tenant_id AND u.id=j.assignee_id
      WHERE pp.tenant_id=? AND pp.plan_id=?
      ORDER BY pp.due_at,j.title,j.id`,
    )
    .all(tenantId, planId)
  return rows.map(({ metadataJson, ...task }) => ({
    ...task,
    priority: priorityFromMetadata(metadataJson),
  }))
}

export async function countPlanDependencies(db, tenantId, planId) {
  const [jobsRow, childrenRow] = await Promise.all([
    db
      .prepare('SELECT COUNT(*) AS count FROM employee_plan_jobs WHERE tenant_id=? AND plan_id=?')
      .get(tenantId, planId),
    db
      .prepare(
        'SELECT COUNT(*) AS count FROM employee_plans WHERE tenant_id=? AND parent_plan_id=?',
      )
      .get(tenantId, planId),
  ])
  return { jobs: Number(jobsRow?.count ?? 0), children: Number(childrenRow?.count ?? 0) }
}

export async function listPlanHistory(db, tenantId, planId) {
  const rows = await db
    .prepare(
      `SELECT e.id,e.actor_id AS actorId,u.name AS actorName,e.action,
        e.entity_id AS entityId,e.details_json AS detailsJson,e.created_at AS createdAt
      FROM audit_events e
      LEFT JOIN users u ON u.tenant_id=e.tenant_id AND u.id=e.actor_id
      WHERE e.tenant_id=? AND (
        e.entity_id=? OR e.entity_id IN (
          SELECT work_job_id FROM employee_plan_jobs
          WHERE tenant_id=? AND plan_id=?
        )
      )
      ORDER BY e.created_at DESC,e.id DESC`,
    )
    .all(tenantId, planId, tenantId, planId)
  return rows.map(({ detailsJson, ...event }) => ({
    ...event,
    details: detailsJson ? JSON.parse(detailsJson) : {},
  }))
}

export async function findJobs(db, tenantId, jobIds) {
  if (!jobIds.length) return []
  return db
    .prepare(
      `SELECT id,category,assignee_id AS assigneeId FROM work_jobs
      WHERE tenant_id=? AND id IN (${jobIds.map(() => '?').join(',')})`,
    )
    .all(tenantId, ...jobIds)
}

export async function findPlanLinks(db, tenantId, jobIds) {
  if (!jobIds.length) return []
  return db
    .prepare(
      `SELECT pp.work_job_id AS jobId,pp.plan_id AS planId,p.leader_id AS leaderId
      FROM employee_plan_jobs pp
      JOIN employee_plans p ON p.tenant_id=pp.tenant_id AND p.id=pp.plan_id
      WHERE pp.tenant_id=? AND pp.work_job_id IN (${jobIds.map(() => '?').join(',')})`,
    )
    .all(tenantId, ...jobIds)
}

export {
  deletePlan,
  insertAudit,
  insertPlan,
  insertPlanJob,
  replacePlanJobs,
  updatePlan,
} from './plan-repository.mjs'
