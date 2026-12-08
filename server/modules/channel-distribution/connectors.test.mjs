import { afterEach, describe, expect, it } from 'vitest'
import { createBusiness } from '../business/service.mjs'
import { openDatabase } from '../../database.mjs'
import { createInventory } from '../inventory/service.mjs'
import { createChannelDistributionService } from './service.mjs'

const databases = []
const timestamp = '2026-12-01T00:00:00.000Z'

function fixture() {
  const db = openDatabase()
  databases.push(db)
  db.prepare('INSERT INTO tenants(id,name,created_at) VALUES(?,?,?)').run(
    'tenant-a',
    'Tenant A',
    timestamp,
  )
  const user = db.prepare('INSERT INTO users(id,tenant_id,name,role) VALUES(?,?,?,?)')
  user.run('owner-a', 'tenant-a', 'Owner', 'owner')
  user.run('lead-a', 'tenant-a', 'Lead', 'manager')
  user.run('sale-a', 'tenant-a', 'Sale A', 'staff')
  user.run('sale-b', 'tenant-a', 'Sale B', 'staff')
  db.prepare(
    `INSERT INTO user_assignments(id,tenant_id,user_id,leader_id,assigned_by,created_at)
     VALUES('assignment-a','tenant-a','sale-a','lead-a','owner-a',?)`,
  ).run(timestamp)
  db.prepare(
    `INSERT INTO user_assignments(id,tenant_id,user_id,leader_id,assigned_by,created_at)
     VALUES('assignment-b','tenant-a','sale-b','lead-a','owner-a',?)`,
  ).run(timestamp)
  db.prepare(
    `INSERT INTO tiktokshop_accounts(
      tenant_id,shop_id,ciphertext,nonce,auth_tag,account_name,created_at,updated_at
    ) VALUES('tenant-a','shop-a','cipher','nonce','tag','Shop A',?,?)`,
  ).run(timestamp, timestamp)

  const owner = { tenantId: 'tenant-a', userId: 'owner-a', role: 'owner' }
  const lead = { tenantId: 'tenant-a', userId: 'lead-a', role: 'manager' }
  const business = createBusiness(db, {
    inventory: createInventory(db),
    now: () => new Date(timestamp),
    telegramTokenForActor: () => '12345:fixture',
    telegramFetch: async () =>
      new Response(
        JSON.stringify({
          ok: true,
          result: [
            {
              update_id: 1,
              message: {
                message_id: 1,
                date: 1796083200,
                chat: { id: 101, type: 'private' },
                from: { id: 101, first_name: 'Telegram Customer' },
                text: 'First incoming message',
              },
            },
            {
              update_id: 2,
              message: {
                message_id: 2,
                date: 1796083201,
                chat: { id: 102, type: 'private' },
                from: { id: 102, first_name: 'Second Customer' },
                text: 'Second incoming message',
              },
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
  })
  const distribution = createChannelDistributionService(db, {
    now: () => new Date(timestamp),
  })
  return { db, owner, lead, business, distribution }
}

afterEach(() => {
  while (databases.length) databases.pop().close()
})

describe('channel distribution message connectors', () => {
  it('auto-assigns Telegram and TikTok Shop inbound conversations in rotation', async () => {
    const { db, owner, lead, business, distribution } = fixture()
    db.prepare(
      `INSERT INTO channel_connections(
        id,tenant_id,channel,telegram_bot_id,account_name,status,created_at,updated_at
      ) VALUES('telegram-a','tenant-a','telegram',12345,'Telegram Bot','connected',?,?)`,
    ).run(timestamp, timestamp)

    distribution.updateConnectionSettings(owner, 'telegram-a', {
      categories: [],
      leaderIds: ['lead-a'],
    })
    distribution.distribute(lead, 'telegram-a', { saleIds: ['sale-a', 'sale-b'] })
    await business.syncConnection(owner, 'telegram-a', 'telegram-sync-1')
    expect(
      db
        .prepare(
          `SELECT assignee_id FROM conversations
           WHERE tenant_id=? AND connection_id=? ORDER BY external_id`,
        )
        .all('tenant-a', 'telegram-a')
        .map((row) => row.assignee_id),
    ).toEqual(['sale-a', 'sale-b'])

    business.importTikTokShopMessages(owner, 'shop-a', [])
    const tiktokConnection = db
      .prepare("SELECT id FROM channel_connections WHERE tenant_id=? AND channel='tiktok'")
      .get('tenant-a')
    distribution.updateConnectionSettings(owner, tiktokConnection.id, {
      categories: [],
      leaderIds: ['lead-a'],
    })
    distribution.distribute(lead, tiktokConnection.id, { saleIds: ['sale-a', 'sale-b'] })
    business.importTikTokShopMessages(owner, 'shop-a', [
      {
        conversationId: 'buyer-conversation-a',
        buyerId: 'buyer-a',
        buyerName: 'Buyer A',
        messages: [
          {
            id: 'buyer-message-a',
            role: 'buyer',
            text: 'New TikTok customer',
            sentAt: timestamp,
          },
        ],
      },
      {
        conversationId: 'buyer-conversation-b',
        buyerId: 'buyer-b',
        buyerName: 'Buyer B',
        messages: [
          {
            id: 'buyer-message-b',
            role: 'buyer',
            text: 'Another TikTok customer',
            sentAt: timestamp,
          },
        ],
      },
    ])
    expect(
      db
        .prepare(
          `SELECT assignee_id FROM conversations
           WHERE tenant_id=? AND connection_id=? ORDER BY external_id`,
        )
        .all('tenant-a', tiktokConnection.id)
        .map((row) => row.assignee_id),
    ).toEqual(['sale-a', 'sale-b'])
  })
})
