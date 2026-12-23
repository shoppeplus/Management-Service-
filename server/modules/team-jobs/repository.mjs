export async function findTenantUser(db, tenantId, userId) {
  return db
    .prepare('SELECT id,name,role,active,status FROM users WHERE tenant_id=? AND id=?')
    .get(tenantId, userId)
}

export async function listAssignments(db, tenantId, leaderId = null) {
  const rows = leaderId
    ? await db
        .prepare(
          `SELECT a.id,a.user_id AS userId,u.name AS userName,u.role AS userRole,u.active AS userActive,
            a.leader_id AS leaderId,l.name AS leaderName,a.assigned_by AS assignedBy,a.created_at AS createdAt
          FROM user_assignments a
          JOIN users u ON u.tenant_id=a.tenant_id AND u.id=a.user_id
          JOIN users l ON l.tenant_id=a.tenant_id AND l.id=a.leader_id
          WHERE a.tenant_id=? AND a.leader_id=?
          ORDER BY u.name,u.id`,
        )
        .all(tenantId, leaderId)
    : await db
        .prepare(
          `SELECT a.id,a.user_id AS userId,u.name AS userName,u.role AS userRole,u.active AS userActive,
            a.leader_id AS leaderId,l.name AS leaderName,a.assigned_by AS assignedBy,a.created_at AS createdAt
          FROM user_assignments a
          JOIN users u ON u.tenant_id=a.tenant_id AND u.id=a.user_id
          JOIN users l ON l.tenant_id=a.tenant_id AND l.id=a.leader_id
          WHERE a.tenant_id=?
          ORDER BY l.name,u.name,u.id`,
        )
        .all(tenantId)
  return rows.map((row) => ({ ...row, userActive: Boolean(row.userActive) }))
}

export async function upsertAssignment(
  db,
  { id, tenantId, userId, leaderId, assignedBy, createdAt },
) {
  await db
    .prepare(
      `INSERT INTO user_assignments(id,tenant_id,user_id,leader_id,assigned_by,created_at)
      VALUES(?,?,?,?,?,?)
      ON CONFLICT(tenant_id,user_id) DO UPDATE SET
        leader_id=excluded.leader_id,
        assigned_by=excluded.assigned_by,
        created_at=excluded.created_at`,
    )
    .run(id, tenantId, userId, leaderId, assignedBy, createdAt)
}

export async function deleteAssignment(db, tenantId, userId) {
  const result = await db
    .prepare('DELETE FROM user_assignments WHERE tenant_id=? AND user_id=?')
    .run(tenantId, userId)
  return Number(result.changes)
}

export async function listProductScopes(db, tenantId, userId = null) {
  if (userId) {
    return db
      .prepare(
        `SELECT id,user_id AS userId,category,assigned_by AS assignedBy,created_at AS createdAt
        FROM user_product_scopes
        WHERE tenant_id=? AND user_id=?
        ORDER BY LOWER(category)`,
      )
      .all(tenantId, userId)
  }
  return db
    .prepare(
      `SELECT id,user_id AS userId,category,assigned_by AS assignedBy,created_at AS createdAt
      FROM user_product_scopes
      WHERE tenant_id=?
      ORDER BY user_id,LOWER(category)`,
    )
    .all(tenantId)
}

export async function replaceProductScopes(
  db,
  { tenantId, userId, categories, assignedBy, createdAt, makeId },
) {
  await db
    .prepare('DELETE FROM user_product_scopes WHERE tenant_id=? AND user_id=?')
    .run(tenantId, userId)
  const insert = db.prepare(
    `INSERT INTO user_product_scopes(id,tenant_id,user_id,category,assigned_by,created_at)
    VALUES(?,?,?,?,?,?)`,
  )
  for (const category of categories) {
    await insert.run(makeId(), tenantId, userId, category, assignedBy, createdAt)
  }
}

export async function listJobs(
  db,
  { tenantId, assigneeIds = null, status = null, category = null },
) {
  const conditions = ['j.tenant_id=?']
  const params = [tenantId]
  if (Array.isArray(assigneeIds)) {
    if (!assigneeIds.length) return []
    conditions.push(`j.assignee_id IN (${assigneeIds.map(() => '?').join(',')})`)
    params.push(...assigneeIds)
  }
  if (status) {
    conditions.push('j.status=?')
    params.push(status)
  }
  if (category) {
    conditions.push('LOWER(j.category)=LOWER(?)')
    params.push(category)
  }
  const rows = await db
    .prepare(
      `SELECT j.id,j.title,j.description,j.category,j.assignee_id AS assigneeId,
        u.name AS assigneeName,j.assigned_by AS assignedBy,a.name AS assignedByName,
        j.status,j.report_note AS reportNote,j.metadata_json AS metadataJson,
        j.created_at AS createdAt,j.updated_at AS updatedAt
      FROM work_jobs j
      JOIN users u ON u.tenant_id=j.tenant_id AND u.id=j.assignee_id
      JOIN users a ON a.tenant_id=j.tenant_id AND a.id=j.assigned_by
      WHERE ${conditions.join(' AND ')}
      ORDER BY j.updated_at DESC,j.id DESC`,
    )
    .all(...params)
  return rows.map(({ metadataJson, ...row }) => ({
    ...row,
    metadata: metadataJson ? JSON.parse(metadataJson) : {},
  }))
}

export async function findJob(db, tenantId, jobId) {
  const row = await db
    .prepare(
      `SELECT id,title,description,category,assignee_id AS assigneeId,assigned_by AS assignedBy,
        status,report_note AS reportNote,metadata_json AS metadataJson,
        created_at AS createdAt,updated_at AS updatedAt
      FROM work_jobs WHERE tenant_id=? AND id=?`,
    )
    .get(tenantId, jobId)
  if (!row) return null
  const { metadataJson, ...rest } = row
  return { ...rest, metadata: metadataJson ? JSON.parse(metadataJson) : {} }
}

export async function findLinkedPlanLeader(db, tenantId, jobId) {
  const row = await db
    .prepare(
      `SELECT p.leader_id AS leaderId
      FROM employee_plan_jobs pp
      JOIN employee_plans p ON p.tenant_id=pp.tenant_id AND p.id=pp.plan_id
      WHERE pp.tenant_id=? AND pp.work_job_id=?`,
    )
    .get(tenantId, jobId)
  return row?.leaderId ?? null
}

export async function insertJob(db, job) {
  await db
    .prepare(
      `INSERT INTO work_jobs(
        id,tenant_id,title,description,category,assignee_id,assigned_by,
        status,report_note,metadata_json,created_at,updated_at
      ) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)`,
    )
    .run(
      job.id,
      job.tenantId,
      job.title,
      job.description,
      job.category,
      job.assigneeId,
      job.assignedBy,
      job.status,
      job.reportNote,
      JSON.stringify(job.metadata),
      job.createdAt,
      job.updatedAt,
    )
}

export async function updateJobStatus(db, { tenantId, jobId, status, reportNote, updatedAt }) {
  await db
    .prepare(
      'UPDATE work_jobs SET status=?,report_note=COALESCE(?,report_note),updated_at=? WHERE tenant_id=? AND id=?',
    )
    .run(status, reportNote ?? null, updatedAt, tenantId, jobId)
}

export async function insertAudit(
  db,
  { id, tenantId, actorId, action, entityId, details, createdAt },
) {
  await db
    .prepare(
      'INSERT INTO audit_events(id,tenant_id,actor_id,action,entity_id,details_json,created_at) VALUES(?,?,?,?,?,?,?)',
    )
    .run(id, tenantId, actorId, action, entityId, JSON.stringify(details), createdAt)
}
