import { randomUUID } from 'node:crypto'

export function insertPlan(db, plan) {
  db.prepare(
    `INSERT INTO employee_plans(
      id,tenant_id,leader_id,parent_plan_id,period_type,period_start,period_end,
      title,note,created_at,updated_at
    ) VALUES(?,?,?,?,?,?,?,?,?,?,?)`,
  ).run(
    plan.id,
    plan.tenantId,
    plan.leaderId,
    plan.parentPlanId,
    plan.periodType,
    plan.periodStart,
    plan.periodEnd,
    plan.title,
    plan.note,
    plan.createdAt,
    plan.updatedAt,
  )
}

export function insertPlanJob(db, { id, tenantId, planId, jobId, dueAt, createdAt }) {
  db.prepare(
    `INSERT INTO employee_plan_jobs(id,tenant_id,plan_id,work_job_id,due_at,created_at)
    VALUES(?,?,?,?,?,?)`,
  ).run(id, tenantId, planId, jobId, dueAt, createdAt)
}

export function updatePlan(
  db,
  { tenantId, planId, leaderId, title, note, parentPlanId, updatedAt },
) {
  db.prepare(
    `UPDATE employee_plans SET title=COALESCE(?,title),note=COALESCE(?,note),
      parent_plan_id=CASE WHEN ?=1 THEN ? ELSE parent_plan_id END,updated_at=?
    WHERE tenant_id=? AND id=? AND leader_id=?`,
  ).run(
    title ?? null,
    note ?? null,
    parentPlanId === undefined ? 0 : 1,
    parentPlanId ?? null,
    updatedAt,
    tenantId,
    planId,
    leaderId,
  )
}

export function replacePlanJobs(db, { tenantId, planId, jobs, createdAt }) {
  const keepIds = jobs.map((job) => job.jobId)
  if (keepIds.length) {
    db.prepare(
      `DELETE FROM employee_plan_jobs
      WHERE tenant_id=? AND plan_id=? AND work_job_id NOT IN (${keepIds.map(() => '?').join(',')})`,
    ).run(tenantId, planId, ...keepIds)
  } else {
    db.prepare('DELETE FROM employee_plan_jobs WHERE tenant_id=? AND plan_id=?').run(
      tenantId,
      planId,
    )
  }
  for (const job of jobs) {
    db.prepare(
      `INSERT INTO employee_plan_jobs(id,tenant_id,plan_id,work_job_id,due_at,created_at)
      VALUES(?,?,?,?,?,?)
      ON CONFLICT(tenant_id,work_job_id) DO UPDATE SET due_at=excluded.due_at
      WHERE employee_plan_jobs.plan_id=excluded.plan_id`,
    ).run(randomUUID(), tenantId, planId, job.jobId, job.dueAt, createdAt)
  }
}

export function deletePlan(db, tenantId, planId, leaderId) {
  return db
    .prepare('DELETE FROM employee_plans WHERE tenant_id=? AND id=? AND leader_id=?')
    .run(tenantId, planId, leaderId)
}

export function insertAudit({
  db,
  id,
  tenantId,
  actorId,
  action = 'team.plan.created',
  entityId,
  details,
  createdAt,
}) {
  db.prepare(
    `INSERT INTO audit_events(
      id,tenant_id,actor_id,action,entity_id,details_json,created_at
    ) VALUES(?,?,?,?,?,?,?)`,
  ).run(id, tenantId, actorId, action, entityId, JSON.stringify(details), createdAt)
}
