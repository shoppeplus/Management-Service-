export function createMarketIntelligenceRepository(db) {
  const prepared = {
    getRun: db.prepare('SELECT * FROM market_research_runs WHERE tenant_id=? AND id=?'),
    findIdempotent: db.prepare(
      'SELECT * FROM market_research_runs WHERE tenant_id=? AND idempotency_key=?',
    ),
    insert: db.prepare(
      `INSERT INTO market_research_runs(
        id,tenant_id,requested_by,idempotency_key,request_hash,industry,market,question,
        status,model,sources_json,created_at
      ) VALUES(?,?,?,?,?,?,?,?,'running',?,'[]',?)`,
    ),
    complete: db.prepare(
      `UPDATE market_research_runs
      SET status='completed',sources_json=?,analysis_json=?,finished_at=?
      WHERE tenant_id=? AND id=?`,
    ),
    fail: db.prepare(
      `UPDATE market_research_runs
      SET status='failed',sources_json=?,error_code=?,finished_at=?
      WHERE tenant_id=? AND id=?`,
    ),
    history: db.prepare(
      `SELECT * FROM market_research_runs
      WHERE tenant_id=? ORDER BY created_at DESC,id DESC LIMIT 20`,
    ),
  }

  return {
    getRun(tenantId, id) {
      return prepared.getRun.get(tenantId, id)
    },
    findIdempotent(tenantId, idempotencyKey) {
      return prepared.findIdempotent.get(tenantId, idempotencyKey)
    },
    insertRun(values) {
      prepared.insert.run(
        values.id,
        values.tenantId,
        values.userId,
        values.idempotencyKey,
        values.requestHash,
        values.industry,
        values.market,
        values.question,
        values.model,
        values.createdAt,
      )
    },
    completeRun(tenantId, id, { sourcesJson, analysisJson, finishedAt }) {
      prepared.complete.run(sourcesJson, analysisJson, finishedAt, tenantId, id)
    },
    failRun(tenantId, id, { sourcesJson, errorCode, finishedAt }) {
      prepared.fail.run(sourcesJson, errorCode, finishedAt, tenantId, id)
    },
    listHistory(tenantId) {
      return prepared.history.all(tenantId)
    },
  }
}
