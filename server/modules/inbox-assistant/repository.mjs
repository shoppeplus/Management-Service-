import { randomUUID } from 'node:crypto'
import { SQL } from './sql.mjs'

export function createInboxAssistantRepository(db) {
  const queueLatestIncoming = async (executor, tenantId, conversationId, updatedAt) => {
    const latest = await executor
      .prepare(SQL.latestConversationMessage)
      .get(tenantId, conversationId)
    if (latest?.type !== 'incoming') return
    const dueAt = new Date(Date.parse(updatedAt) + 5000).toISOString()
    await executor
      .prepare(
        `INSERT INTO ai_inbox_jobs(
          id,tenant_id,conversation_id,source_message_id,due_at,status,created_at,updated_at
        ) VALUES(?,?,?,?,?,'pending',?,?)
        ON CONFLICT(tenant_id,source_message_id) DO UPDATE SET
          due_at=excluded.due_at,status='pending',attempts=0,last_error='',updated_at=excluded.updated_at
        WHERE ai_inbox_jobs.status IN ('failed','suppressed')`,
      )
      .run(randomUUID(), tenantId, conversationId, latest.id, dueAt, updatedAt, updatedAt)
  }

  const writeEvent = (
    executor,
    tenantId,
    conversationId,
    jobId,
    actorId,
    event,
    details,
    createdAt,
  ) =>
    executor
      .prepare(
        `INSERT INTO ai_inbox_events(
          id,tenant_id,conversation_id,job_id,actor_id,event,details_json,created_at
        ) VALUES(?,?,?,?,?,?,?,?)`,
      )
      .run(
        randomUUID(),
        tenantId,
        conversationId,
        jobId,
        actorId,
        event,
        JSON.stringify(details),
        createdAt,
      )

  return {
    async getGlobalSettings(tenantId) {
      return (
        (await db.prepare(SQL.globalSettings).get(tenantId)) ?? {
          enabled: 0,
          mode: 'off',
          knowledge_base: '',
          updated_at: '',
        }
      )
    },
    async hasSavedGeminiCredential(tenantId) {
      return Boolean(await db.prepare(SQL.tenantCredential).get(tenantId))
    },
    async setGlobalSettings(tenantId, { mode, knowledgeBase, updatedAt }) {
      await db.tenantWriter(tenantId).transaction(async (tx) => {
        await tx
          .prepare(
            `INSERT INTO ai_inbox_settings(
              tenant_id,enabled,sla_seconds,updated_at,mode,knowledge_base
            ) VALUES(?,?,0,?,?,?)
            ON CONFLICT(tenant_id) DO UPDATE SET
              enabled=excluded.enabled,
              updated_at=excluded.updated_at,
              mode=excluded.mode,
              knowledge_base=excluded.knowledge_base`,
          )
          .run(tenantId, mode === 'off' ? 0 : 1, updatedAt, mode, knowledgeBase)
        if (mode !== 'auto_reply')
          await tx
            .prepare(
              `UPDATE ai_inbox_jobs
               SET status='suppressed',last_error='Automatic replies are disabled.',updated_at=?
               WHERE tenant_id=? AND status IN ('pending','processing')`,
            )
            .run(updatedAt, tenantId)
        else {
          const enabledConversations = await tx
            .prepare(
              `SELECT conversation_id FROM ai_inbox_conversation_settings
              WHERE tenant_id=? AND enabled=1`,
            )
            .all(tenantId)
          for (const { conversation_id: conversationId } of enabledConversations)
            await queueLatestIncoming(tx, tenantId, conversationId, updatedAt)
        }
      })
    },
    async getConversationSettings(tenantId, conversationId) {
      return (
        (await db.prepare(SQL.conversationSettings).get(tenantId, conversationId)) ?? {
          enabled: 0,
          updated_by: null,
          updated_at: '',
        }
      )
    },
    async setConversationEnabled(tenantId, conversationId, actorId, enabled, updatedAt) {
      await db.tenantWriter(tenantId).transaction(async (tx) => {
        await tx
          .prepare(
            `INSERT INTO ai_inbox_conversation_settings(
              tenant_id,conversation_id,enabled,updated_by,updated_at
            ) VALUES(?,?,?,?,?)
            ON CONFLICT(tenant_id,conversation_id) DO UPDATE SET
              enabled=excluded.enabled,
              updated_by=excluded.updated_by,
              updated_at=excluded.updated_at`,
          )
          .run(tenantId, conversationId, enabled ? 1 : 0, actorId, updatedAt)
        if (enabled) {
          await tx
            .prepare('DELETE FROM ai_inbox_claims WHERE tenant_id=? AND conversation_id=?')
            .run(tenantId, conversationId)
          const settings = await tx.prepare(SQL.globalSettings).get(tenantId)
          if (settings?.mode === 'auto_reply')
            await queueLatestIncoming(tx, tenantId, conversationId, updatedAt)
        } else {
          await tx
            .prepare(
              `UPDATE ai_inbox_jobs
               SET status='suppressed',last_error='AI was disabled for this conversation.',updated_at=?
               WHERE tenant_id=? AND conversation_id=? AND status IN ('pending','processing')`,
            )
            .run(updatedAt, tenantId, conversationId)
        }
        await writeEvent(
          tx,
          tenantId,
          conversationId,
          null,
          actorId,
          enabled ? 'conversation.enabled' : 'conversation.disabled',
          {},
          updatedAt,
        )
      })
    },
    async claimHuman(tenantId, conversationId, actorId, reason, claimedAt) {
      await db
        .prepare(
          `INSERT INTO ai_inbox_claims(tenant_id,conversation_id,user_id,claimed_at,reason)
           VALUES(?,?,?,?,?)
           ON CONFLICT(tenant_id,conversation_id) DO UPDATE SET
             user_id=excluded.user_id,claimed_at=excluded.claimed_at,reason=excluded.reason`,
        )
        .run(tenantId, conversationId, actorId, claimedAt, reason)
    },
    async releaseTagClaim(tenantId, conversationId) {
      await db
        .prepare(
          `DELETE FROM ai_inbox_claims WHERE tenant_id=? AND conversation_id=? AND reason='tag'`,
        )
        .run(tenantId, conversationId)
    },
    async hasClaim(tenantId, conversationId) {
      return Boolean(
        await db
          .prepare('SELECT 1 FROM ai_inbox_claims WHERE tenant_id=? AND conversation_id=?')
          .get(tenantId, conversationId),
      )
    },
    async listRecentMessages(tenantId, conversationId, limit = 16) {
      const rows = await db.prepare(SQL.recentMessages).all(tenantId, conversationId, limit)
      return rows.reverse().map((row) => ({
        id: row.id,
        type: row.type,
        origin: row.origin,
        text: row.text,
        sentAt: row.sent_at,
        authorName: row.author_name,
      }))
    },
    async listProductCategories(tenantId) {
      const rows = await db
        .prepare(
          `SELECT DISTINCT category FROM inventory_skus
           WHERE tenant_id=? AND active=1 AND price_known=1 AND category<>''
           ORDER BY LOWER(category) LIMIT 100`,
        )
        .all(tenantId)
      return rows.map((row) => row.category)
    },
    async listShopCategories(tenantId, shopId) {
      const rows = await db
        .prepare(
          `SELECT category FROM tiktokshop_account_categories
           WHERE tenant_id=? AND shop_id=? ORDER BY LOWER(category)`,
        )
        .all(tenantId, shopId)
      return rows.map((row) => row.category)
    },
    async listGroundedProducts(tenantId, categories, shopId) {
      if (!categories.length) return []
      const shopFilter = shopId
        ? `AND EXISTS (
            SELECT 1 FROM tiktokshop_product_assignments assignment
            WHERE assignment.tenant_id=sku.tenant_id
              AND assignment.sku_id=sku.id AND assignment.shop_id=?
          )`
        : ''
      const parameters = shopId ? [tenantId, ...categories, shopId] : [tenantId, ...categories]
      return db
        .prepare(
          `SELECT sku.id,sku.sku,sku.name,sku.category,sku.price,
            COALESCE(SUM(MAX(balance.on_hand-balance.reserved,0)),0) AS available
           FROM inventory_skus sku
           LEFT JOIN balances balance
             ON balance.tenant_id=sku.tenant_id AND balance.sku_id=sku.id
           WHERE sku.tenant_id=? AND sku.active=1 AND sku.price_known=1
             AND sku.category IN (${categories.map(() => '?').join(',')})
             ${shopFilter}
           GROUP BY sku.id ORDER BY LOWER(sku.name),sku.id LIMIT 50`,
        )
        .all(...parameters)
    },
    async listDueJobs(tenantId, now, limit = 5) {
      return db.prepare(SQL.dueJobs).all(tenantId, now, limit)
    },
    async claimJob(tenantId, jobId, now) {
      const result = await db
        .prepare(
          `UPDATE ai_inbox_jobs SET status='processing',attempts=attempts+1,updated_at=?
           WHERE tenant_id=? AND id=? AND status='pending' AND due_at<=?`,
        )
        .run(now, tenantId, jobId, now)
      return result.changes === 1
    },
    async getJobSource(tenantId, jobId) {
      const row = await db.prepare(SQL.currentJobSource).get(tenantId, jobId)
      return row?.source_message_id ?? null
    },
    async canSendJob(tenantId, jobId) {
      return Boolean(await db.prepare(SQL.sendableJob).get(tenantId, jobId))
    },
    async completeJob(tenantId, jobId, updatedAt) {
      await db
        .prepare(
          `UPDATE ai_inbox_jobs SET status='completed',last_error='',updated_at=?
           WHERE tenant_id=? AND id=? AND status='processing'`,
        )
        .run(updatedAt, tenantId, jobId)
    },
    async suppressJob(tenantId, jobId, message, updatedAt) {
      await db
        .prepare(
          `UPDATE ai_inbox_jobs SET status='suppressed',last_error=?,updated_at=?
           WHERE tenant_id=? AND id=? AND status IN ('pending','processing')`,
        )
        .run(message, updatedAt, tenantId, jobId)
    },
    async failJob(tenantId, jobId, message, updatedAt) {
      await db
        .prepare(
          `UPDATE ai_inbox_jobs SET status='failed',last_error=?,updated_at=?
           WHERE tenant_id=? AND id=? AND status='processing'`,
        )
        .run(message, updatedAt, tenantId, jobId)
    },
    async recordEscalation(
      tenantId,
      jobId,
      conversationId,
      category,
      reason,
      leaderId,
      memberId,
      status,
      createdAt,
    ) {
      const id = randomUUID()
      await db
        .prepare(
          `INSERT INTO ai_inbox_escalations(
            id,tenant_id,job_id,conversation_id,category,reason,leader_id,member_id,status,created_at,updated_at
          ) VALUES(?,?,?,?,?,?,?,?,?,?,?)`,
        )
        .run(
          id,
          tenantId,
          jobId,
          conversationId,
          category,
          reason,
          leaderId,
          memberId,
          status,
          createdAt,
          createdAt,
        )
      return id
    },
    async listActiveEscalations(tenantId) {
      return db.prepare(SQL.activeEscalations).all(tenantId)
    },
    async resolveEscalation(tenantId, escalationId, actorId, updatedAt) {
      return db.tenantWriter(tenantId).transaction(async (tx) => {
        const escalation = await tx
          .prepare(
            `SELECT id,job_id,conversation_id,status FROM ai_inbox_escalations
             WHERE tenant_id=? AND id=? AND status IN ('waiting_leader','waiting_member')`,
          )
          .get(tenantId, escalationId)
        if (!escalation) return null
        const result = await tx
          .prepare(
            `UPDATE ai_inbox_escalations SET status='resolved',updated_at=?
             WHERE tenant_id=? AND id=? AND status IN ('waiting_leader','waiting_member')`,
          )
          .run(updatedAt, tenantId, escalationId)
        if (result.changes !== 1) return null
        await writeEvent(
          tx,
          tenantId,
          escalation.conversation_id,
          escalation.job_id,
          actorId,
          'conversation.escalation.resolved',
          { escalationId },
          updatedAt,
        )
        return escalation
      })
    },
    async findMember(tenantId, userId) {
      return (
        (await db
          .prepare('SELECT id,role FROM users WHERE tenant_id=? AND id=? AND active=1')
          .get(tenantId, userId)) ?? null
      )
    },
    async findLeader(tenantId, userId) {
      const assigned = await db
        .prepare(
          `SELECT leader_id FROM user_assignments
           WHERE tenant_id=? AND user_id=? ORDER BY created_at,id LIMIT 1`,
        )
        .get(tenantId, userId)
      if (assigned?.leader_id) return assigned.leader_id
      const fallback = await db
        .prepare(
          `SELECT id FROM users WHERE tenant_id=? AND role IN ('owner','admin') AND active=1
           ORDER BY CASE role WHEN 'owner' THEN 0 ELSE 1 END,id LIMIT 1`,
        )
        .get(tenantId)
      return fallback?.id ?? null
    },
    async recordEvent(tenantId, conversationId, jobId, actorId, event, details, createdAt) {
      await writeEvent(db, tenantId, conversationId, jobId, actorId, event, details, createdAt)
    },
  }
}
