import { createHash, randomUUID } from 'node:crypto'
import { afterEach, describe, expect, it } from 'vitest'
import { createBusiness } from '../business/service.mjs'
import { openDatabase } from '../../database.mjs'
import { createInventory } from '../inventory/service.mjs'
import { importFacebookMessengerMessages } from '../facebook-messenger/inbox.mjs'
import { createChannelDistributionService } from './service.mjs'

const databases = []
const timestamp = '2026-12-01T00:00:00.000Z'

function fixture() {
  const db = openDatabase()
  databases.push(db)
  for (const tenantId of ['tenant-a', 'tenant-b']) {
    db.prepare('INSERT INTO tenants(id,name,created_at) VALUES(?,?,?)').run(
      tenantId,
      tenantId,
      timestamp,
    )
  }
  const users = [
    ['owner-a', 'tenant-a', 'Owner A', 'owner'],
    ['admin-a', 'tenant-a', 'Admin A', 'admin'],
    ['lead-a', 'tenant-a', 'Lead A', 'manager'],
    ['lead-b', 'tenant-a', 'Lead B', 'manager'],
    ['sale-a', 'tenant-a', 'Sale A', 'staff'],
    ['sale-b', 'tenant-a', 'Sale B', 'staff'],
    ['sale-other', 'tenant-a', 'Other Sale', 'staff'],
    ['owner-b', 'tenant-b', 'Owner B', 'owner'],
    ['lead-tenant-b', 'tenant-b', 'Lead Tenant B', 'manager'],
  ]
  const insertUser = db.prepare('INSERT INTO users(id,tenant_id,name,role) VALUES(?,?,?,?)')
  for (const user of users) insertUser.run(...user)
  const assignment = db.prepare(
    `INSERT INTO user_assignments(id,tenant_id,user_id,leader_id,assigned_by,created_at)
     VALUES(?,?,?,?,?,?)`,
  )
  assignment.run(randomUUID(), 'tenant-a', 'sale-a', 'lead-a', 'owner-a', timestamp)
  assignment.run(randomUUID(), 'tenant-a', 'sale-b', 'lead-a', 'owner-a', timestamp)
  assignment.run(randomUUID(), 'tenant-a', 'sale-other', 'lead-b', 'owner-a', timestamp)
  db.prepare(
    `INSERT INTO inventory_skus(id,tenant_id,sku,name,category,created_at)
     VALUES('sku-a','tenant-a','SKU-A','Beauty item','Beauty',?)`,
  ).run(timestamp)
  db.prepare(
    `INSERT INTO channel_connections(
      id,tenant_id,channel,account_name,status,created_at,updated_at
    ) VALUES('connection-a','tenant-a','messenger','Messenger A','connected',?,?)`,
  ).run(timestamp, timestamp)

  const owner = { tenantId: 'tenant-a', userId: 'owner-a', role: 'owner' }
  const distribution = createChannelDistributionService(db, {
    now: () => new Date(timestamp),
  })
  return { db, owner, distribution }
}

function addConversation(db, id, tenantId, connectionId, assigneeId = null) {
  const customerId = `customer-${id}`
  db.prepare(
    `INSERT INTO customers(id,tenant_id,name,created_at,updated_at)
     VALUES(?,?,?, ?,?)`,
  ).run(customerId, tenantId, customerId, timestamp, timestamp)
  db.prepare(
    `INSERT INTO customer_profiles(tenant_id,customer_id,status,source,created_at,updated_at)
     VALUES(?,?,'lead','manual',?,?)`,
  ).run(tenantId, customerId, timestamp, timestamp)
  db.prepare(
    `INSERT INTO conversations(
      id,tenant_id,customer_id,channel,connection_id,status,assignee_id,subject,
      last_message_at,due_at,created_at,updated_at
    ) VALUES(?,?,?,'messenger',?,'open',?,'New conversation',?,?,?,?)`,
  ).run(
    id,
    tenantId,
    customerId,
    connectionId,
    assigneeId,
    timestamp,
    timestamp,
    timestamp,
    timestamp,
  )
}

afterEach(() => {
  while (databases.length) databases.pop().close()
})

describe('channel distribution service', () => {
  it('enforces F0/F1/F2 roles, team membership, and tenant boundaries', () => {
    const { db, owner, distribution } = fixture()
    const manager = { tenantId: 'tenant-a', userId: 'lead-a', role: 'manager' }
    const f2 = { tenantId: 'tenant-a', userId: 'sale-a', role: 'staff' }
    distribution.updateConnectionSettings(owner, 'connection-a', {
      categories: ['Beauty'],
      leaderIds: ['lead-a'],
    })
    expect(
      distribution.updateConnectionSettings(
        { tenantId: 'tenant-a', userId: 'admin-a', role: 'admin' },
        'connection-a',
        { categories: ['Beauty'], leaderIds: ['lead-a'] },
      ).role,
    ).toBe('admin')

    expect(distribution.list(manager).connections.map((connection) => connection.id)).toEqual([
      'connection-a',
    ])
    expect(() => distribution.list(f2)).toThrow('không có quyền')
    expect(() =>
      distribution.updateConnectionSettings(manager, 'connection-a', {
        categories: [],
        leaderIds: [],
      }),
    ).toThrow('không có quyền')
    expect(() =>
      distribution.distribute(manager, 'connection-a', { saleIds: ['sale-other'] }),
    ).toThrow('thuộc nhóm')
    expect(() =>
      distribution.updateConnectionSettings(
        { tenantId: 'tenant-b', userId: 'owner-b', role: 'owner' },
        'connection-a',
        { categories: [], leaderIds: ['lead-tenant-b'] },
      ),
    ).toThrow('Không tìm thấy')
    expect(
      db
        .prepare('SELECT category FROM channel_connection_categories WHERE tenant_id=?')
        .all('tenant-a'),
    ).toEqual([{ category: 'Beauty' }])
    expect(
      db
        .prepare('SELECT COUNT(*) AS total FROM channel_connection_categories WHERE tenant_id=?')
        .get('tenant-b').total,
    ).toBe(0)
  })

  it('distributes open conversations evenly and removes a Lead roster atomically', () => {
    const { db, owner, distribution } = fixture()
    const manager = { tenantId: 'tenant-a', userId: 'lead-a', role: 'manager' }
    distribution.updateConnectionSettings(owner, 'connection-a', {
      categories: ['Beauty'],
      leaderIds: ['lead-a'],
    })
    for (let index = 1; index <= 4; index += 1)
      addConversation(db, `open-${index}`, 'tenant-a', 'connection-a')

    const preview = distribution.preview(manager, 'connection-a', {
      saleIds: ['sale-a', 'sale-b'],
    })
    expect(preview.sales.map((sale) => sale.projectedOpenCount)).toEqual([2, 2])
    distribution.distribute(manager, 'connection-a', { saleIds: ['sale-a', 'sale-b'] })
    expect(
      db
        .prepare(
          `SELECT assignee_id,COUNT(*) AS total FROM conversations
           WHERE tenant_id=? AND connection_id=? AND status='open'
           GROUP BY assignee_id ORDER BY assignee_id`,
        )
        .all('tenant-a', 'connection-a'),
    ).toEqual([
      { assignee_id: 'sale-a', total: 2 },
      { assignee_id: 'sale-b', total: 2 },
    ])

    distribution.updateConnectionSettings(owner, 'connection-a', {
      categories: ['Beauty'],
      leaderIds: [],
    })
    expect(
      db
        .prepare(
          'SELECT COUNT(*) AS total FROM channel_sale_assignments WHERE tenant_id=? AND connection_id=?',
        )
        .get('tenant-a', 'connection-a').total,
    ).toBe(0)
    expect(
      db
        .prepare(
          `SELECT COUNT(*) AS total FROM conversations
           WHERE tenant_id=? AND connection_id=? AND assignee_id IS NOT NULL`,
        )
        .get('tenant-a', 'connection-a').total,
    ).toBe(0)
    expect(
      db.prepare('SELECT COUNT(*) AS total FROM audit_events WHERE tenant_id=?').get('tenant-a')
        .total,
    ).toBeGreaterThanOrEqual(3)
  })

  it('rotates new Facebook conversations across the Lead roster', () => {
    const { db, owner, distribution } = fixture()
    const pageId = '123456'
    const connectionId = `fbm-${createHash('sha256')
      .update(`tenant-a:${pageId}`)
      .digest('hex')
      .slice(0, 32)}`
    db.prepare(
      `INSERT INTO channel_connections(
        id,tenant_id,channel,account_name,status,created_at,updated_at
      ) VALUES(?,?,'messenger','Facebook Page','connected',?,?)`,
    ).run(connectionId, 'tenant-a', timestamp, timestamp)
    db.prepare(
      `INSERT INTO facebook_pages(
        tenant_id,page_id,account_name,ciphertext,nonce,auth_tag,created_at,updated_at
      ) VALUES(?,?,'Facebook Page','cipher','nonce','tag',?,?)`,
    ).run('tenant-a', pageId, timestamp, timestamp)
    distribution.updateConnectionSettings(owner, connectionId, {
      categories: ['Beauty'],
      leaderIds: ['lead-a'],
    })
    distribution.distribute(
      { tenantId: 'tenant-a', userId: 'lead-a', role: 'manager' },
      connectionId,
      { saleIds: ['sale-a', 'sale-b'] },
    )

    importFacebookMessengerMessages(db, {
      tenantId: 'tenant-a',
      pageId,
      messages: ['customer-1', 'customer-2', 'customer-3'].map((participantId) => ({
        participantId: participantId.replace(/\D/g, '') || '1',
        participantName: participantId,
        messageId: `message-${participantId}`,
        text: 'New customer message',
        sentAt: timestamp,
        direction: 'incoming',
      })),
      now: () => new Date(timestamp),
    })
    expect(
      db
        .prepare(
          `SELECT assignee_id FROM conversations
           WHERE tenant_id=? AND connection_id=? ORDER BY external_id`,
        )
        .all('tenant-a', connectionId)
        .map((row) => row.assignee_id),
    ).toEqual(['sale-a', 'sale-b', 'sale-a'])
  })

  it('limits F1 and F2 Inbox snapshots to allocated channels and assigned conversations', () => {
    const { db, owner, distribution } = fixture()
    db.prepare(
      `INSERT INTO channel_connections(
        id,tenant_id,channel,account_name,status,created_at,updated_at
      ) VALUES('connection-b','tenant-a','shopee','Shopee B','connected',?,?)`,
    ).run(timestamp, timestamp)
    distribution.updateConnectionSettings(owner, 'connection-a', {
      categories: ['Beauty'],
      leaderIds: ['lead-a'],
    })
    const manager = { tenantId: 'tenant-a', userId: 'lead-a', role: 'manager' }
    addConversation(db, 'visible', 'tenant-a', 'connection-a', 'sale-a')
    addConversation(db, 'hidden-channel', 'tenant-a', 'connection-b', 'sale-a')
    addConversation(db, 'hidden-assignee', 'tenant-a', 'connection-a', 'sale-b')
    distribution.distribute(manager, 'connection-a', { saleIds: ['sale-a', 'sale-b'] })

    const business = createBusiness(db, { inventory: createInventory(db) })
    const leadInbox = business.inbox(manager)
    const saleInbox = business.inbox({
      tenantId: 'tenant-a',
      userId: 'sale-a',
      role: 'staff',
    })
    expect(leadInbox.connections?.map((connection) => connection.id)).toEqual(['connection-a'])
    expect(
      leadInbox.conversations.every((conversation) => conversation.connectionId === 'connection-a'),
    ).toBe(true)
    expect(saleInbox.connections?.map((connection) => connection.id)).toEqual(['connection-a'])
    expect(
      saleInbox.conversations.every((conversation) => conversation.assigneeId === 'sale-a'),
    ).toBe(true)
  })
})
