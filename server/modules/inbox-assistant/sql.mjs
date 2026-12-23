export const SQL = {
  globalSettings:
    'SELECT enabled,mode,knowledge_base,updated_at FROM ai_inbox_settings WHERE tenant_id=?',
  conversationSettings: `SELECT enabled,updated_by,updated_at
    FROM ai_inbox_conversation_settings WHERE tenant_id=? AND conversation_id=?`,
  tenantCredential:
    "SELECT 1 AS configured FROM integration_credentials WHERE tenant_id=? AND provider='gemini'",
  dueJobs: `SELECT id,conversation_id,source_message_id,due_at FROM ai_inbox_jobs
    WHERE tenant_id=? AND status='pending' AND due_at<=? ORDER BY due_at,id LIMIT ?`,
  currentJobSource: 'SELECT source_message_id FROM ai_inbox_jobs WHERE tenant_id=? AND id=?',
  sendableJob: `SELECT 1 FROM ai_inbox_jobs job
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
  recentMessages: `SELECT id,type,origin,text,sent_at,author_name FROM messages
    WHERE tenant_id=? AND conversation_id=? AND type IN ('incoming','outgoing')
    ORDER BY sent_at DESC,id DESC LIMIT ?`,
  latestConversationMessage: `SELECT message.id,message.type FROM messages message
    JOIN conversations conversation
      ON conversation.tenant_id=message.tenant_id AND conversation.id=message.conversation_id
    WHERE message.tenant_id=? AND message.conversation_id=?
      AND message.type IN ('incoming','outgoing') AND conversation.status<>'closed'
      AND NOT EXISTS (
        SELECT 1 FROM ai_inbox_claims claims
        WHERE claims.tenant_id=message.tenant_id AND claims.conversation_id=message.conversation_id
      )
    ORDER BY message.sent_at DESC,message.created_at DESC,message.id DESC LIMIT 1`,
  activeEscalations: `SELECT id,job_id,conversation_id,category,reason,leader_id,member_id,status,created_at
    FROM ai_inbox_escalations WHERE tenant_id=? AND status IN ('waiting_leader','waiting_member')
    ORDER BY created_at,id LIMIT 100`,
}
