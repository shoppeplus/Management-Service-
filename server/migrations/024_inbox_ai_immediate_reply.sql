DROP TRIGGER ai_inbox_queue_incoming;

CREATE TABLE ai_inbox_settings_next (
  tenant_id TEXT PRIMARY KEY REFERENCES tenants(id) ON DELETE RESTRICT,
  enabled INTEGER NOT NULL DEFAULT 0 CHECK(enabled IN (0,1)),
  sla_seconds INTEGER NOT NULL DEFAULT 0 CHECK(sla_seconds BETWEEN 0 AND 3600),
  updated_at TEXT NOT NULL DEFAULT ''
);

INSERT INTO ai_inbox_settings_next(tenant_id,enabled,sla_seconds,updated_at)
SELECT tenant_id,enabled,0,strftime('%Y-%m-%dT%H:%M:%fZ','now')
FROM ai_inbox_settings;

DROP TABLE ai_inbox_settings;
ALTER TABLE ai_inbox_settings_next RENAME TO ai_inbox_settings;

CREATE TRIGGER ai_inbox_queue_incoming
AFTER INSERT ON messages
WHEN NEW.type='incoming'
BEGIN
  INSERT OR IGNORE INTO ai_inbox_settings(tenant_id)
    SELECT tenant_id FROM conversations
    WHERE tenant_id=NEW.tenant_id AND id=NEW.conversation_id;
  INSERT OR IGNORE INTO ai_inbox_jobs(
    id,tenant_id,conversation_id,source_message_id,due_at,status,created_at,updated_at
  )
    SELECT lower(hex(randomblob(16))),NEW.tenant_id,NEW.conversation_id,NEW.id,
      strftime('%Y-%m-%dT%H:%M:%fZ',NEW.created_at,'+' || settings.sla_seconds || ' seconds'),
      'pending',NEW.created_at,NEW.created_at
    FROM ai_inbox_settings AS settings
    WHERE settings.tenant_id=NEW.tenant_id;
END;
