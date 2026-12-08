import { DatabaseSync } from 'node:sqlite'
import { describe, expect, it } from 'vitest'
import { createInboxSnapshot } from './inbox-snapshot.mjs'

describe('inbox snapshot cursor', () => {
  it('uses tenant-scoped aggregate watermarks without loading snapshot rows', () => {
    const db = new DatabaseSync(':memory:')
    db.exec(`
      CREATE TABLE conversations (tenant_id TEXT, last_message_at TEXT, updated_at TEXT);
      CREATE TABLE messages (tenant_id TEXT, sent_at TEXT);
      CREATE TABLE customers (tenant_id TEXT, updated_at TEXT);
      CREATE TABLE channel_connections (tenant_id TEXT, updated_at TEXT);
      CREATE TABLE customer_profiles (tenant_id TEXT, updated_at TEXT);
      CREATE TABLE users (tenant_id TEXT, updated_at TEXT);
      INSERT INTO conversations VALUES ('tenant-a', '2026-12-01', '2026-12-02');
      INSERT INTO conversations VALUES ('tenant-b', '2026-12-03', '2026-12-04');
      INSERT INTO messages VALUES ('tenant-a', '2026-12-05');
      INSERT INTO messages VALUES ('tenant-b', '2026-12-06');
    `)
    const { inboxCursor } = createInboxSnapshot({
      requirePermission: () => {},
      getCategoryScope: () => ({}),
      stamp: () => '',
      get: (sql, ...values) => db.prepare(sql).get(...values),
      all: () => {
        throw new Error('Cursor calculation must not load snapshot rows.')
      },
      conversationIsInScope: () => true,
      tenantClassificationSettings: () => ({}),
      customerView: () => ({}),
    })

    const cursor = JSON.parse(inboxCursor({ tenantId: 'tenant-a' }))

    expect(cursor).toMatchObject({
      conversation_count: 1,
      conversation_last_message_at: '2026-12-01',
      message_count: 1,
      message_sent_at: '2026-12-05',
    })
    db.close()
  })
})
