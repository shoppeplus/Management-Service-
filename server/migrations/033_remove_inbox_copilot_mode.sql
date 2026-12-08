DROP TRIGGER IF EXISTS ai_inbox_queue_incoming;

UPDATE ai_inbox_conversation_settings
SET enabled=0,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')
WHERE tenant_id IN (
  SELECT tenant_id FROM ai_inbox_settings WHERE mode='copilot'
);

CREATE TABLE ai_inbox_settings_next (
  tenant_id TEXT PRIMARY KEY REFERENCES tenants(id) ON DELETE RESTRICT,
  enabled INTEGER NOT NULL DEFAULT 0 CHECK(enabled IN (0,1)),
  sla_seconds INTEGER NOT NULL DEFAULT 0 CHECK(sla_seconds BETWEEN 0 AND 3600),
  updated_at TEXT NOT NULL DEFAULT '',
  mode TEXT NOT NULL DEFAULT 'off' CHECK(mode IN ('off','auto_reply')),
  knowledge_base TEXT NOT NULL DEFAULT ''
);

INSERT INTO ai_inbox_settings_next(
  tenant_id,enabled,sla_seconds,updated_at,mode,knowledge_base
)
SELECT tenant_id,
  CASE WHEN mode='copilot' THEN 0 ELSE enabled END,
  sla_seconds,
  updated_at,
  CASE WHEN mode='copilot' THEN 'off' ELSE mode END,
  knowledge_base
FROM ai_inbox_settings;

DROP TABLE ai_inbox_settings;
ALTER TABLE ai_inbox_settings_next RENAME TO ai_inbox_settings;

CREATE TRIGGER ai_inbox_queue_incoming
AFTER INSERT ON messages
WHEN NEW.type='incoming'
BEGIN
  UPDATE ai_inbox_jobs
  SET status='suppressed',
      last_error='A newer customer message arrived.',
      updated_at=NEW.created_at
  WHERE tenant_id=NEW.tenant_id
    AND conversation_id=NEW.conversation_id
    AND status='processing';

  UPDATE ai_inbox_jobs
  SET source_message_id=NEW.id,
      due_at=strftime('%Y-%m-%dT%H:%M:%fZ',NEW.created_at,'+5 seconds'),
      attempts=0,
      last_error='',
      updated_at=NEW.created_at
  WHERE tenant_id=NEW.tenant_id
    AND conversation_id=NEW.conversation_id
    AND status='pending'
    AND EXISTS (
      SELECT 1
      FROM ai_inbox_settings settings
      JOIN ai_inbox_conversation_settings conversation_settings
        ON conversation_settings.tenant_id=settings.tenant_id
      WHERE settings.tenant_id=NEW.tenant_id
        AND settings.mode='auto_reply'
        AND conversation_settings.conversation_id=NEW.conversation_id
        AND conversation_settings.enabled=1
    )
    AND NOT EXISTS (
      SELECT 1 FROM ai_inbox_claims claims
      WHERE claims.tenant_id=NEW.tenant_id
        AND claims.conversation_id=NEW.conversation_id
    );

  INSERT INTO ai_inbox_jobs(
    id,tenant_id,conversation_id,source_message_id,due_at,status,created_at,updated_at
  )
  SELECT lower(hex(randomblob(16))),NEW.tenant_id,NEW.conversation_id,NEW.id,
    strftime('%Y-%m-%dT%H:%M:%fZ',NEW.created_at,'+5 seconds'),
    'pending',NEW.created_at,NEW.created_at
  WHERE EXISTS (
    SELECT 1
    FROM ai_inbox_settings settings
    JOIN ai_inbox_conversation_settings conversation_settings
      ON conversation_settings.tenant_id=settings.tenant_id
    WHERE settings.tenant_id=NEW.tenant_id
      AND settings.mode='auto_reply'
      AND conversation_settings.conversation_id=NEW.conversation_id
      AND conversation_settings.enabled=1
  )
    AND NOT EXISTS (
      SELECT 1 FROM ai_inbox_claims claims
      WHERE claims.tenant_id=NEW.tenant_id
        AND claims.conversation_id=NEW.conversation_id
    )
    AND NOT EXISTS (
      SELECT 1 FROM ai_inbox_jobs jobs
      WHERE jobs.tenant_id=NEW.tenant_id
        AND jobs.conversation_id=NEW.conversation_id
        AND jobs.status='pending'
    );
END;
