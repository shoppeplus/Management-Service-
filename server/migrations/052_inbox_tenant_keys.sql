PRAGMA foreign_keys = OFF;
-- Preserve rowids and references from existing triggers during each swap.
-- The migration runner verifies foreign keys before committing.
PRAGMA legacy_alter_table = ON;

CREATE TABLE next_customers (
  id TEXT NOT NULL,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  name TEXT NOT NULL,
  phone TEXT NOT NULL DEFAULT '',
  phone_normalized TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  company TEXT NOT NULL DEFAULT '',
  membership TEXT NOT NULL DEFAULT 'Standard'
    CHECK(membership IN ('Standard','Silver','Gold','Platinum')),
  location TEXT NOT NULL DEFAULT '',
  avatar_color TEXT NOT NULL DEFAULT '#dedcf5',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL, metadata_json TEXT NOT NULL DEFAULT '{}',
  PRIMARY KEY(tenant_id,id)
);
INSERT INTO next_customers(rowid,id,tenant_id,name,phone,phone_normalized,email,company,membership,location,avatar_color,created_at,updated_at,metadata_json)
  SELECT rowid,* FROM customers WHERE tenant_id IS NOT NULL;
DROP TABLE customers;
ALTER TABLE next_customers RENAME TO customers;
CREATE UNIQUE INDEX customers_tenant_email
  ON customers(tenant_id,email COLLATE NOCASE) WHERE email<>'';
CREATE UNIQUE INDEX customers_tenant_phone
  ON customers(tenant_id,phone_normalized) WHERE phone_normalized<>'';
CREATE INDEX customers_tenant_name ON customers(tenant_id,name COLLATE NOCASE);

CREATE TABLE next_conversations (
  id TEXT NOT NULL,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  customer_id TEXT NOT NULL,
  channel TEXT NOT NULL CHECK(channel IN (
    'shopee','lazada','tiktok','zalo','whatsapp','instagram',
    'messenger','telegram','livechat','email'
  )),
  connection_id TEXT,
  external_id TEXT,
  status TEXT NOT NULL DEFAULT 'open'
    CHECK(status IN ('open','pending','resolved','closed')),
  priority TEXT NOT NULL DEFAULT 'normal'
    CHECK(priority IN ('low','normal','high','urgent')),
  assignee_id TEXT,
  team_id TEXT,
  subject TEXT NOT NULL,
  unread INTEGER NOT NULL DEFAULT 0 CHECK(unread>=0),
  last_message_at TEXT NOT NULL,
  due_at TEXT NOT NULL,
  source_url TEXT,
  tags_json TEXT NOT NULL DEFAULT '[]',
  mentioned INTEGER NOT NULL DEFAULT 0 CHECK(mentioned IN (0,1)),
  bot INTEGER NOT NULL DEFAULT 0 CHECK(bot IN (0,1)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL, shop_id TEXT,
  PRIMARY KEY(tenant_id,id),
  UNIQUE(tenant_id,channel,external_id),
  FOREIGN KEY(tenant_id,customer_id) REFERENCES customers(tenant_id,id),
  FOREIGN KEY(tenant_id,connection_id) REFERENCES channel_connections(tenant_id,id),
  FOREIGN KEY(tenant_id,assignee_id) REFERENCES users(tenant_id,id),
  FOREIGN KEY(tenant_id,team_id) REFERENCES teams(tenant_id,id)
);
INSERT INTO next_conversations(rowid,id,tenant_id,customer_id,channel,connection_id,external_id,status,priority,assignee_id,team_id,subject,unread,last_message_at,due_at,source_url,tags_json,mentioned,bot,created_at,updated_at,shop_id)
  SELECT rowid,* FROM conversations WHERE tenant_id IS NOT NULL;
DROP TABLE conversations;
ALTER TABLE next_conversations RENAME TO conversations;
CREATE INDEX conversations_tenant_activity
  ON conversations(tenant_id,last_message_at DESC,id);
CREATE INDEX conversations_tenant_assignee
  ON conversations(tenant_id,assignee_id,status);
CREATE INDEX idx_conversations_tenant_shop
  ON conversations(tenant_id,shop_id);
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

CREATE TABLE next_messages (
  id TEXT NOT NULL,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  conversation_id TEXT NOT NULL,
  external_id TEXT,
  type TEXT NOT NULL CHECK(type IN ('incoming','outgoing','note')),
  text TEXT NOT NULL DEFAULT '',
  sent_at TEXT NOT NULL,
  delivery TEXT NOT NULL DEFAULT 'sent' CHECK(delivery IN ('sent','delivered','read')),
  author_name TEXT,
  attachments_json TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL, origin TEXT NOT NULL DEFAULT 'human'
  CHECK(origin IN ('human','ai')), delivery_status TEXT NOT NULL DEFAULT 'sent'
  CHECK(delivery_status IN ('pending','sent','failed')),
  PRIMARY KEY(tenant_id,id),
  UNIQUE(tenant_id,conversation_id,external_id),
  FOREIGN KEY(tenant_id,conversation_id) REFERENCES conversations(tenant_id,id)
);
INSERT INTO next_messages(rowid,id,tenant_id,conversation_id,external_id,type,text,sent_at,delivery,author_name,attachments_json,created_at,origin,delivery_status)
  SELECT rowid,* FROM messages WHERE tenant_id IS NOT NULL;
DROP TABLE messages;
ALTER TABLE next_messages RENAME TO messages;
CREATE INDEX messages_conversation_time
  ON messages(tenant_id,conversation_id,sent_at,id);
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

CREATE TABLE next_customer_notes (
  id TEXT NOT NULL,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  customer_id TEXT NOT NULL,
  author_id TEXT NOT NULL,
  text TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY(tenant_id,id),
  FOREIGN KEY(tenant_id,customer_id) REFERENCES customers(tenant_id,id),
  FOREIGN KEY(tenant_id,author_id) REFERENCES users(tenant_id,id)
);
INSERT INTO next_customer_notes(rowid,id,tenant_id,customer_id,author_id,text,created_at)
  SELECT rowid,* FROM customer_notes WHERE tenant_id IS NOT NULL;
DROP TABLE customer_notes;
ALTER TABLE next_customer_notes RENAME TO customer_notes;
CREATE INDEX customer_notes_customer_time
  ON customer_notes(tenant_id,customer_id,created_at DESC);

CREATE TABLE next_ai_inbox_jobs (
  id TEXT NOT NULL,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  conversation_id TEXT NOT NULL,
  source_message_id TEXT NOT NULL,
  due_at TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK(status IN ('pending','processing','completed','escalated','suppressed','failed')),
  attempts INTEGER NOT NULL DEFAULT 0 CHECK(attempts >= 0),
  last_error TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY(tenant_id,id),
  UNIQUE(tenant_id,source_message_id),
  FOREIGN KEY(tenant_id,conversation_id) REFERENCES conversations(tenant_id,id) ON DELETE RESTRICT,
  FOREIGN KEY(tenant_id,source_message_id) REFERENCES messages(tenant_id,id) ON DELETE RESTRICT
);
INSERT INTO next_ai_inbox_jobs(rowid,id,tenant_id,conversation_id,source_message_id,due_at,status,attempts,last_error,created_at,updated_at)
  SELECT rowid,* FROM ai_inbox_jobs WHERE tenant_id IS NOT NULL;
DROP TABLE ai_inbox_jobs;
ALTER TABLE next_ai_inbox_jobs RENAME TO ai_inbox_jobs;
CREATE INDEX ai_inbox_jobs_due ON ai_inbox_jobs(tenant_id,status,due_at);

CREATE TABLE next_ai_inbox_escalations (
  id TEXT NOT NULL,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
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
  PRIMARY KEY(tenant_id,id),
  UNIQUE(tenant_id,job_id),
  FOREIGN KEY(tenant_id,job_id) REFERENCES ai_inbox_jobs(tenant_id,id) ON DELETE RESTRICT,
  FOREIGN KEY(tenant_id,conversation_id) REFERENCES conversations(tenant_id,id) ON DELETE RESTRICT,
  FOREIGN KEY(tenant_id,leader_id) REFERENCES users(tenant_id,id) ON DELETE RESTRICT,
  FOREIGN KEY(tenant_id,member_id) REFERENCES users(tenant_id,id) ON DELETE RESTRICT
);
INSERT INTO next_ai_inbox_escalations(rowid,id,tenant_id,job_id,conversation_id,category,reason,leader_id,member_id,status,created_at,updated_at)
  SELECT rowid,* FROM ai_inbox_escalations WHERE tenant_id IS NOT NULL;
DROP TABLE ai_inbox_escalations;
ALTER TABLE next_ai_inbox_escalations RENAME TO ai_inbox_escalations;
CREATE INDEX ai_inbox_escalations_leader
  ON ai_inbox_escalations(tenant_id,leader_id,status,created_at);
CREATE INDEX ai_inbox_escalations_member
  ON ai_inbox_escalations(tenant_id,member_id,status,created_at);

PRAGMA legacy_alter_table = OFF;
