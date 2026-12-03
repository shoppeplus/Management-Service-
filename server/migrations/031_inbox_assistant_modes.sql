ALTER TABLE ai_inbox_settings
  ADD COLUMN mode TEXT NOT NULL DEFAULT 'off'
  CHECK(mode IN ('off','copilot','auto_reply'));

ALTER TABLE ai_inbox_settings
  ADD COLUMN knowledge_base TEXT NOT NULL DEFAULT '';

ALTER TABLE ai_inbox_claims
  ADD COLUMN reason TEXT NOT NULL DEFAULT 'human'
  CHECK(reason IN ('human','tag'));

CREATE TABLE ai_inbox_conversation_settings (
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  conversation_id TEXT NOT NULL,
  enabled INTEGER NOT NULL DEFAULT 0 CHECK(enabled IN (0,1)),
  updated_by TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (tenant_id,conversation_id),
  FOREIGN KEY (tenant_id,conversation_id)
    REFERENCES conversations(tenant_id,id) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id,updated_by)
    REFERENCES users(tenant_id,id) ON DELETE RESTRICT
);

CREATE INDEX idx_ai_inbox_conversation_settings_enabled
  ON ai_inbox_conversation_settings(tenant_id,enabled,conversation_id);

DROP TRIGGER IF EXISTS ai_inbox_queue_incoming;

CREATE TRIGGER ai_inbox_pause_on_claim
AFTER INSERT ON ai_inbox_claims
BEGIN
  UPDATE ai_inbox_jobs
  SET status='suppressed',
      last_error='Conversation handed over to a human.',
      updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')
  WHERE tenant_id=NEW.tenant_id
    AND conversation_id=NEW.conversation_id
    AND status IN ('pending','processing');
END;

CREATE TRIGGER ai_inbox_pause_on_claim_update
AFTER UPDATE ON ai_inbox_claims
BEGIN
  UPDATE ai_inbox_jobs
  SET status='suppressed',
      last_error='Conversation handed over to a human.',
      updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')
  WHERE tenant_id=NEW.tenant_id
    AND conversation_id=NEW.conversation_id
    AND status IN ('pending','processing');
END;

CREATE TRIGGER ai_inbox_pause_on_handover_tag
AFTER UPDATE OF tags_json ON conversations
WHEN EXISTS (
  SELECT 1 FROM json_each(NEW.tags_json)
  WHERE value='Ngắt chuỗi' COLLATE NOCASE
)
BEGIN
  INSERT OR IGNORE INTO ai_inbox_claims(
    tenant_id,conversation_id,user_id,claimed_at,reason
  )
  SELECT NEW.tenant_id,NEW.id,
    COALESCE(
      NEW.assignee_id,
      (SELECT id FROM users
       WHERE tenant_id=NEW.tenant_id AND role IN ('owner','admin') AND active=1
       ORDER BY CASE role WHEN 'owner' THEN 0 ELSE 1 END,id LIMIT 1)
    ),
    strftime('%Y-%m-%dT%H:%M:%fZ','now'),'tag'
  WHERE COALESCE(
    NEW.assignee_id,
    (SELECT id FROM users
     WHERE tenant_id=NEW.tenant_id AND role IN ('owner','admin') AND active=1
     ORDER BY CASE role WHEN 'owner' THEN 0 ELSE 1 END,id LIMIT 1)
  ) IS NOT NULL;
END;

CREATE TRIGGER ai_inbox_release_handover_tag
AFTER UPDATE OF tags_json ON conversations
WHEN NOT EXISTS (
  SELECT 1 FROM json_each(NEW.tags_json)
  WHERE value='Ngắt chuỗi' COLLATE NOCASE
)
BEGIN
  DELETE FROM ai_inbox_claims
  WHERE tenant_id=NEW.tenant_id
    AND conversation_id=NEW.id
    AND reason='tag';
END;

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
