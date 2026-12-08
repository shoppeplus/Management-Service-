import { randomUUID } from 'node:crypto'
import { transaction } from '../../database.mjs'

export function createInboxAssistantRepository(db) {
  const globalSettings = db.prepare(
    'SELECT enabled,mode,knowledge_base,updated_at FROM ai_inbox_settings WHERE tenant_id=?',
  )
  const conversationSettings = db.prepare(
    `SELECT enabled,updated_by,updated_at
     FROM ai_inbox_conversation_settings
     WHERE tenant_id=? AND conversation_id=?`,
  )
  const tenantCredential = db.prepare(
    "SELECT 1 AS configured FROM integration_credentials WHERE tenant_id=? AND provider='gemini'",
  )
  const dueJobs = db.prepare(
    `SELECT id,conversation_id,source_message_id,due_at
     FROM ai_inbox_jobs
     WHERE tenant_id=? AND status='pending' AND due_at<=?
     ORDER BY due_at,id LIMIT ?`,
  )
  const currentJobSource = db.prepare(
    'SELECT source_message_id FROM ai_inbox_jobs WHERE tenant_id=? AND id=?',
  )
  const sendableJob = db.prepare(
    `SELECT 1
     FROM ai_inbox_jobs job
     JOIN ai_inbox_settings settings ON settings.tenant_id=job.tenant_id
     JOIN ai_inbox_conversation_settings conversation_settings
       ON conversation_settings.tenant_id=job.tenant_id
      AND conversation_settings.conversation_id=job.conversation_id
     JOIN conversations conversation
       ON conversation.tenant_id=job.tenant_id AND conversation.id=job.conversation_id
     WHERE job.tenant_id=? AND job.id=? AND job.status='processing'
       AND settings.mode='auto_reply' AND conversation_settings.enabled=1
       AND conversation.status<>'closed'
       AND NOT EXISTS (
         SELECT 1 FROM ai_inbox_claims claims
         WHERE claims.tenant_id=job.tenant_id AND claims.conversation_id=job.conversation_id
       )`,
  )
  const recentMessages = db.prepare(
    `SELECT id,type,origin,text,sent_at,author_name
     FROM messages
     WHERE tenant_id=? AND conversation_id=? AND type IN ('incoming','outgoing')
     ORDER BY sent_at DESC,id DESC LIMIT ?`,
  )
  const latestConversationMessage = db.prepare(
    `SELECT message.id,message.type
     FROM messages message
     JOIN conversations conversation
       ON conversation.tenant_id=message.tenant_id AND conversation.id=message.conversation_id
     WHERE message.tenant_id=? AND message.conversation_id=?
       AND message.type IN ('incoming','outgoing') AND conversation.status<>'closed'
       AND NOT EXISTS (
         SELECT 1 FROM ai_inbox_claims claims
         WHERE claims.tenant_id=message.tenant_id AND claims.conversation_id=message.conversation_id
       )
     ORDER BY message.sent_at DESC,message.created_at DESC,message.id DESC LIMIT 1`,
  )
  const activeEscalations = db.prepare(
    `SELECT id,job_id,conversation_id,category,reason,leader_id,member_id,status,created_at
     FROM ai_inbox_escalations
     WHERE tenant_id=? AND status IN ('waiting_leader','waiting_member')
     ORDER BY created_at,id LIMIT 100`,
  )
  const queueLatestIncoming = (tenantId, conversationId, updatedAt) => {
    const latest = latestConversationMessage.get(tenantId, conversationId)
    if (latest?.type !== 'incoming') return
    const dueAt = new Date(Date.parse(updatedAt) + 5000).toISOString()
    db.prepare(
      `INSERT INTO ai_inbox_jobs(
        id,tenant_id,conversation_id,source_message_id,due_at,status,created_at,updated_at
      ) VALUES(?,?,?,?,?,'pending',?,?)
      ON CONFLICT(tenant_id,source_message_id) DO UPDATE SET
        due_at=excluded.due_at,status='pending',attempts=0,last_error='',updated_at=excluded.updated_at
      WHERE ai_inbox_jobs.status IN ('failed','suppressed')`,
    ).run(randomUUID(), tenantId, conversationId, latest.id, dueAt, updatedAt, updatedAt)
  }

  return {
    getGlobalSettings(tenantId) {
      return (
        globalSettings.get(tenantId) ?? {
          enabled: 0,
          mode: 'off',
          knowledge_base: '',
          updated_at: '',
        }
      )
    },
    hasSavedGeminiCredential(tenantId) {
      return Boolean(tenantCredential.get(tenantId))
    },
    setGlobalSettings(tenantId, { mode, knowledgeBase, updatedAt }) {
      transaction(db, () => {
        db.prepare(
          `INSERT INTO ai_inbox_settings(
            tenant_id,enabled,sla_seconds,updated_at,mode,knowledge_base
          ) VALUES(?,?,0,?,?,?)
          ON CONFLICT(tenant_id) DO UPDATE SET
            enabled=excluded.enabled,
            updated_at=excluded.updated_at,
            mode=excluded.mode,
            knowledge_base=excluded.knowledge_base`,
        ).run(tenantId, mode === 'off' ? 0 : 1, updatedAt, mode, knowledgeBase)
        if (mode !== 'auto_reply')
          db.prepare(
            `UPDATE ai_inbox_jobs
             SET status='suppressed',last_error='Automatic replies are disabled.',updated_at=?
             WHERE tenant_id=? AND status IN ('pending','processing')`,
          ).run(updatedAt, tenantId)
        else {
          const enabledConversations = db
            .prepare(
              `SELECT conversation_id FROM ai_inbox_conversation_settings
              WHERE tenant_id=? AND enabled=1`,
            )
            .all(tenantId)
          for (const { conversation_id: conversationId } of enabledConversations)
            queueLatestIncoming(tenantId, conversationId, updatedAt)
        }
      })
    },
    getConversationSettings(tenantId, conversationId) {
      return (
        conversationSettings.get(tenantId, conversationId) ?? {
          enabled: 0,
          updated_by: null,
          updated_at: '',
        }
      )
    },
    setConversationEnabled(tenantId, conversationId, actorId, enabled, updatedAt) {
      transaction(db, () => {
        db.prepare(
          `INSERT INTO ai_inbox_conversation_settings(
            tenant_id,conversation_id,enabled,updated_by,updated_at
          ) VALUES(?,?,?,?,?)
          ON CONFLICT(tenant_id,conversation_id) DO UPDATE SET
            enabled=excluded.enabled,
            updated_by=excluded.updated_by,
            updated_at=excluded.updated_at`,
        ).run(tenantId, conversationId, enabled ? 1 : 0, actorId, updatedAt)
        if (enabled) {
          db.prepare('DELETE FROM ai_inbox_claims WHERE tenant_id=? AND conversation_id=?').run(
            tenantId,
            conversationId,
          )
          if (globalSettings.get(tenantId)?.mode === 'auto_reply')
            queueLatestIncoming(tenantId, conversationId, updatedAt)
        } else {
          db.prepare(
            `UPDATE ai_inbox_jobs
             SET status='suppressed',last_error='AI was disabled for this conversation.',updated_at=?
             WHERE tenant_id=? AND conversation_id=? AND status IN ('pending','processing')`,
          ).run(updatedAt, tenantId, conversationId)
        }
        this.recordEvent(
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
    claimHuman(tenantId, conversationId, actorId, reason, claimedAt) {
      db.prepare(
        `INSERT INTO ai_inbox_claims(tenant_id,conversation_id,user_id,claimed_at,reason)
         VALUES(?,?,?,?,?)
         ON CONFLICT(tenant_id,conversation_id) DO UPDATE SET
           user_id=excluded.user_id,claimed_at=excluded.claimed_at,reason=excluded.reason`,
      ).run(tenantId, conversationId, actorId, claimedAt, reason)
    },
    releaseTagClaim(tenantId, conversationId) {
      db.prepare(
        `DELETE FROM ai_inbox_claims
         WHERE tenant_id=? AND conversation_id=? AND reason='tag'`,
      ).run(tenantId, conversationId)
    },
    hasClaim(tenantId, conversationId) {
      return Boolean(
        db
          .prepare('SELECT 1 FROM ai_inbox_claims WHERE tenant_id=? AND conversation_id=?')
          .get(tenantId, conversationId),
      )
    },
    listRecentMessages(tenantId, conversationId, limit = 16) {
      return recentMessages
        .all(tenantId, conversationId, limit)
        .reverse()
        .map((row) => ({
          id: row.id,
          type: row.type,
          origin: row.origin,
          text: row.text,
          sentAt: row.sent_at,
          authorName: row.author_name,
        }))
    },
    listProductCategories(tenantId) {
      return db
        .prepare(
          `SELECT DISTINCT category FROM inventory_skus
           WHERE tenant_id=? AND active=1 AND price_known=1 AND category<>''
           ORDER BY LOWER(category) LIMIT 100`,
        )
        .all(tenantId)
        .map((row) => row.category)
    },
    listShopCategories(tenantId, shopId) {
      return db
        .prepare(
          `SELECT category FROM tiktokshop_account_categories
           WHERE tenant_id=? AND shop_id=? ORDER BY LOWER(category)`,
        )
        .all(tenantId, shopId)
        .map((row) => row.category)
    },
    listGroundedProducts(tenantId, categories, shopId) {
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
           GROUP BY sku.id
           ORDER BY LOWER(sku.name),sku.id LIMIT 50`,
        )
        .all(...parameters)
    },
    listDueJobs(tenantId, now, limit = 5) {
      return dueJobs.all(tenantId, now, limit)
    },
    claimJob(tenantId, jobId, now) {
      const result = db
        .prepare(
          `UPDATE ai_inbox_jobs SET status='processing',attempts=attempts+1,updated_at=?
           WHERE tenant_id=? AND id=? AND status='pending' AND due_at<=?`,
        )
        .run(now, tenantId, jobId, now)
      return result.changes === 1
    },
    getJobSource(tenantId, jobId) {
      return currentJobSource.get(tenantId, jobId)?.source_message_id ?? null
    },
    canSendJob(tenantId, jobId) {
      return Boolean(sendableJob.get(tenantId, jobId))
    },
    completeJob(tenantId, jobId, updatedAt) {
      db.prepare(
        `UPDATE ai_inbox_jobs SET status='completed',last_error='',updated_at=?
         WHERE tenant_id=? AND id=? AND status='processing'`,
      ).run(updatedAt, tenantId, jobId)
    },
    suppressJob(tenantId, jobId, message, updatedAt) {
      db.prepare(
        `UPDATE ai_inbox_jobs SET status='suppressed',last_error=?,updated_at=?
         WHERE tenant_id=? AND id=? AND status IN ('pending','processing')`,
      ).run(message, updatedAt, tenantId, jobId)
    },
    failJob(tenantId, jobId, message, updatedAt) {
      db.prepare(
        `UPDATE ai_inbox_jobs SET status='failed',last_error=?,updated_at=?
         WHERE tenant_id=? AND id=? AND status='processing'`,
      ).run(message, updatedAt, tenantId, jobId)
    },
    recordEscalation(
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
      db.prepare(
        `INSERT INTO ai_inbox_escalations(
          id,tenant_id,job_id,conversation_id,category,reason,leader_id,member_id,status,created_at,updated_at
        ) VALUES(?,?,?,?,?,?,?,?,?,?,?)`,
      ).run(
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
    listActiveEscalations(tenantId) {
      return activeEscalations.all(tenantId)
    },
    resolveEscalation(tenantId, escalationId, actorId, updatedAt) {
      return transaction(db, () => {
        const escalation = db
          .prepare(
            `SELECT id,job_id,conversation_id,status
             FROM ai_inbox_escalations
             WHERE tenant_id=? AND id=? AND status IN ('waiting_leader','waiting_member')`,
          )
          .get(tenantId, escalationId)
        if (!escalation) return null
        const result = db
          .prepare(
            `UPDATE ai_inbox_escalations SET status='resolved',updated_at=?
           WHERE tenant_id=? AND id=? AND status IN ('waiting_leader','waiting_member')`,
          )
          .run(updatedAt, tenantId, escalationId)
        if (result.changes !== 1) return null
        this.recordEvent(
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
    findMember(tenantId, userId) {
      return (
        db
          .prepare('SELECT id,role FROM users WHERE tenant_id=? AND id=? AND active=1')
          .get(tenantId, userId) ?? null
      )
    },
    findLeader(tenantId, userId) {
      return (
        db
          .prepare(
            `SELECT leader_id FROM user_assignments
             WHERE tenant_id=? AND user_id=? ORDER BY created_at,id LIMIT 1`,
          )
          .get(tenantId, userId)?.leader_id ??
        db
          .prepare(
            `SELECT id FROM users
             WHERE tenant_id=? AND role IN ('owner','admin') AND active=1
             ORDER BY CASE role WHEN 'owner' THEN 0 ELSE 1 END,id LIMIT 1`,
          )
          .get(tenantId)?.id ??
        null
      )
    },
    recordEvent(tenantId, conversationId, jobId, actorId, event, details, createdAt) {
      db.prepare(
        `INSERT INTO ai_inbox_events(
          id,tenant_id,conversation_id,job_id,actor_id,event,details_json,created_at
        ) VALUES(?,?,?,?,?,?,?,?)`,
      ).run(
        randomUUID(),
        tenantId,
        conversationId,
        jobId,
        actorId,
        event,
        JSON.stringify(details),
        createdAt,
      )
    },
  }
}
