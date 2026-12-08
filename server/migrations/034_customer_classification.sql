PRAGMA foreign_keys=OFF;

ALTER TABLE customer_profiles RENAME TO customer_profiles_legacy;

CREATE TABLE customer_profiles (
  tenant_id TEXT NOT NULL,
  customer_id TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'lead' CHECK(status IN ('lead','active','inactive')),
  owner_id TEXT,
  source TEXT NOT NULL DEFAULT 'manual',
  tags_json TEXT NOT NULL DEFAULT '[]',
  first_inbound_at TEXT,
  potential_status TEXT NOT NULL DEFAULT 'unrated'
    CHECK(potential_status IN ('unrated','potential','non_potential')),
  potential_updated_by TEXT,
  potential_updated_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY(tenant_id,customer_id),
  FOREIGN KEY(tenant_id,customer_id) REFERENCES customers(tenant_id,id),
  FOREIGN KEY(tenant_id,owner_id) REFERENCES users(tenant_id,id),
  FOREIGN KEY(tenant_id,potential_updated_by) REFERENCES users(tenant_id,id),
  CHECK(
    (potential_updated_by IS NULL AND potential_updated_at IS NULL) OR
    (potential_updated_by IS NOT NULL AND potential_updated_at IS NOT NULL)
  )
);

INSERT INTO customer_profiles(
  tenant_id,customer_id,status,owner_id,source,tags_json,first_inbound_at,
  potential_status,potential_updated_by,potential_updated_at,created_at,updated_at
)
SELECT profile.tenant_id,profile.customer_id,profile.status,profile.owner_id,profile.source,
  profile.tags_json,
  (
    SELECT MIN(message.sent_at)
    FROM conversations AS conversation
    JOIN messages AS message
      ON message.tenant_id=conversation.tenant_id
      AND message.conversation_id=conversation.id
    WHERE conversation.tenant_id=profile.tenant_id
      AND conversation.customer_id=profile.customer_id
      AND message.type='incoming'
  ),
  'unrated',NULL,NULL,profile.created_at,profile.updated_at
FROM customer_profiles_legacy AS profile;

DROP TABLE customer_profiles_legacy;

CREATE INDEX customer_profiles_potential
  ON customer_profiles(tenant_id,potential_status);
