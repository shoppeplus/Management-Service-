import { DatabaseSync } from 'node:sqlite'
import { describe, expect, it } from 'vitest'
import { createInboxSnapshot } from './inbox-snapshot.mjs'

describe('inbox snapshot cursor', () => {
  it('invalidates only the affected tenant cursor after a classification window change', async () => {
    const windows = new Map([
      ['a', 14],
      ['b', 14],
    ])
    const { inboxCursor } = createInboxSnapshot({
      requirePermission: () => {},
      get: () => ({ message_count: 0 }),
      tenantClassificationSettings: (id) => ({ newCustomerWindowDays: windows.get(id) }),
    })
    const before = await inboxCursor({ tenantId: 'a' })
    windows.set('a', 47)
    expect(await inboxCursor({ tenantId: 'a' })).not.toBe(before)
    expect(await inboxCursor({ tenantId: 'b' })).toBe(before)
  })

  it('uses tenant-scoped aggregate watermarks without loading snapshot rows', async () => {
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

    const cursor = JSON.parse(await inboxCursor({ tenantId: 'tenant-a' }))

    expect(cursor).toMatchObject({
      conversation_count: 1,
      conversation_last_message_at: '2026-12-01',
      message_count: 1,
      message_sent_at: '2026-12-05',
    })
    db.close()
  })

  it('omits legacy Telegram records from the current Inbox API snapshot without deleting them', async () => {
    const connectionRows = [
      {
        id: 'legacy-telegram',
        channel: 'telegram',
        account_name: 'Old bot',
        status: 'disconnected',
        last_synced_at: null,
        detail: null,
      },
      {
        id: 'messenger-page',
        channel: 'messenger',
        account_name: 'Current page',
        status: 'connected',
        last_synced_at: null,
        detail: null,
      },
    ]
    const conversationRows = ['telegram', 'messenger'].map((channel) => ({
      id: `${channel}-conversation`,
      customer_id: `${channel}-customer`,
      channel,
      status: 'open',
      priority: 'normal',
      assignee_id: null,
      team_id: null,
      subject: `${channel} chat`,
      unread: 0,
      last_message_at: '2026-12-01T00:00:00.000Z',
      due_at: '2026-12-02T00:00:00.000Z',
      source_url: null,
      connection_id: `${channel}-connection`,
      external_id: `${channel}-external`,
      shop_id: null,
      tags_json: '[]',
      mentioned: 0,
      bot: 0,
    }))
    const { inboxSnapshot } = createInboxSnapshot({
      requirePermission: () => {},
      getCategoryScope: () => ({ isTenantWide: true, connectionIds: new Set() }),
      stamp: () => '2026-12-01T00:00:00.000Z',
      get: () => null,
      all: (sql) => {
        if (sql.includes('FROM channel_connections')) return connectionRows
        if (sql.includes('FROM conversations')) return conversationRows
        return []
      },
      conversationIsInScope: () => true,
      tenantClassificationSettings: () => ({ newCustomerWindowDays: 14 }),
      customerView: (customer) => customer,
    })

    const snapshot = await inboxSnapshot({ tenantId: 'tenant-a' })

    expect(snapshot.connections.map((item) => item.channel)).toEqual(['messenger'])
    expect(snapshot.conversations.map((item) => item.channel)).toEqual(['messenger'])
    expect(connectionRows).toHaveLength(2)
    expect(conversationRows).toHaveLength(2)
  })
})
