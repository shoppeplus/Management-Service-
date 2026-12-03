ALTER TABLE messages ADD COLUMN origin TEXT NOT NULL DEFAULT 'human'
  CHECK(origin IN ('human','ai'));

CREATE TABLE ai_inbox_settings (
  tenant_id TEXT PRIMARY KEY REFERENCES tenants(id) ON DELETE RESTRICT,
  enabled INTEGER NOT NULL DEFAULT 0 CHECK(enabled IN (0,1)),
  sla_seconds INTEGER NOT NULL DEFAULT 300 CHECK(sla_seconds BETWEEN 60 AND 3600),
  updated_at TEXT NOT NULL DEFAULT ''
);

CREATE TABLE ai_inbox_jobs (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL,
  conversation_id TEXT NOT NULL,
  source_message_id TEXT NOT NULL,
  due_at TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK(status IN ('pending','processing','completed','escalated','suppressed','failed')),
  attempts INTEGER NOT NULL DEFAULT 0 CHECK(attempts >= 0),
  last_error TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE(tenant_id,id),
  UNIQUE(tenant_id,source_message_id),
  FOREIGN KEY(tenant_id,conversation_id) REFERENCES conversations(tenant_id,id) ON DELETE RESTRICT,
  FOREIGN KEY(tenant_id,source_message_id) REFERENCES messages(tenant_id,id) ON DELETE RESTRICT
);
CREATE INDEX ai_inbox_jobs_due ON ai_inbox_jobs(tenant_id,status,due_at);

CREATE TABLE ai_inbox_escalations (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL,
  job_id TEXT NOT NULL,
  conversation_id TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT '',
  reason TEXT NOT NULL,
  leader_id TEXT NOT NULL,
  member_id TEXT,
  status TEXT NOT NULL DEFAULT 'waiting_leader'
    CHECK(status IN ('waiting_leader','waiting_member','resolved','cancelled')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE(tenant_id,id),
  UNIQUE(tenant_id,job_id),
  FOREIGN KEY(tenant_id,job_id) REFERENCES ai_inbox_jobs(tenant_id,id) ON DELETE RESTRICT,
  FOREIGN KEY(tenant_id,conversation_id) REFERENCES conversations(tenant_id,id) ON DELETE RESTRICT,
  FOREIGN KEY(tenant_id,leader_id) REFERENCES users(tenant_id,id) ON DELETE RESTRICT,
  FOREIGN KEY(tenant_id,member_id) REFERENCES users(tenant_id,id) ON DELETE RESTRICT
);
CREATE INDEX ai_inbox_escalations_leader
  ON ai_inbox_escalations(tenant_id,leader_id,status,created_at);
CREATE INDEX ai_inbox_escalations_member
  ON ai_inbox_escalations(tenant_id,member_id,status,created_at);

CREATE TABLE ai_inbox_claims (
  tenant_id TEXT NOT NULL,
  conversation_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  claimed_at TEXT NOT NULL,
  PRIMARY KEY(tenant_id,conversation_id),
  FOREIGN KEY(tenant_id,conversation_id) REFERENCES conversations(tenant_id,id) ON DELETE RESTRICT,
  FOREIGN KEY(tenant_id,user_id) REFERENCES users(tenant_id,id) ON DELETE RESTRICT
);

CREATE TABLE ai_inbox_events (
  sequence INTEGER PRIMARY KEY AUTOINCREMENT,
  id TEXT NOT NULL UNIQUE,
  tenant_id TEXT NOT NULL,
  conversation_id TEXT NOT NULL,
  job_id TEXT,
  actor_id TEXT,
  event TEXT NOT NULL,
  details_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL,
  FOREIGN KEY(tenant_id,conversation_id) REFERENCES conversations(tenant_id,id) ON DELETE RESTRICT,
  FOREIGN KEY(tenant_id,job_id) REFERENCES ai_inbox_jobs(tenant_id,id) ON DELETE RESTRICT,
  FOREIGN KEY(tenant_id,actor_id) REFERENCES users(tenant_id,id) ON DELETE RESTRICT
);
CREATE INDEX ai_inbox_events_conversation
  ON ai_inbox_events(tenant_id,conversation_id,created_at);
CREATE TRIGGER ai_inbox_events_no_update
  BEFORE UPDATE ON ai_inbox_events BEGIN SELECT RAISE(ABORT,'AI inbox audit is immutable'); END;
CREATE TRIGGER ai_inbox_events_no_delete
  BEFORE DELETE ON ai_inbox_events BEGIN SELECT RAISE(ABORT,'AI inbox audit is immutable'); END;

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
