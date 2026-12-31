import { afterEach, describe, expect, it } from 'vitest'
import { openDatabase } from '../../database.mjs'
import { importFacebookMessengerMessages } from './inbox.mjs'

const databases = []

afterEach(() => {
  while (databases.length) databases.pop().close()
})

describe('Facebook Messenger customer history', () => {
  it('records the earliest inbound message and ignores outbound messages', async () => {
    const db = openDatabase()
    databases.push(db)
    db.prepare('INSERT INTO tenants(id,name,created_at) VALUES(?,?,?)').run(
      'tenant-a',
      'Tenant A',
      '2026-01-01T00:00:00.000Z',
    )
    db.prepare('INSERT INTO users(id,tenant_id,name,role) VALUES(?,?,?,?)').run(
      'owner-a',
      'tenant-a',
      'Owner',
      'owner',
    )
    db.prepare(
      `INSERT INTO facebook_pages(
        tenant_id,page_id,account_name,ciphertext,nonce,auth_tag,created_at,updated_at
      ) VALUES('tenant-a','1234','Page','cipher','nonce','tag',
        '2026-01-01T00:00:00.000Z','2026-01-01T00:00:00.000Z')`,
    ).run()

    const result = await importFacebookMessengerMessages(db, {
      tenantId: 'tenant-a',
      pageId: '1234',
      messages: [
        {
          participantId: '12345',
          participantName: 'Customer',
          messageId: 'later-inbound',
          text: 'Later',
          sentAt: '2026-02-03T00:00:00.000Z',
          direction: 'incoming',
        },
        {
          participantId: '12345',
          participantName: 'Customer',
          messageId: 'outbound',
          text: 'Reply',
          sentAt: '2026-02-01T00:00:00.000Z',
          direction: 'outgoing',
        },
        {
          participantId: '12345',
          participantName: 'Customer',
          messageId: 'first-inbound',
          text: 'Hello',
          sentAt: '2026-02-02T00:00:00.000Z',
          direction: 'incoming',
        },
      ],
      now: () => new Date('2026-02-04T00:00:00.000Z'),
    })

    expect(result).toMatchObject({ importedMessages: 3, importedIncoming: 2 })
    expect(
      db.prepare('SELECT first_inbound_at FROM customer_profiles WHERE tenant_id=?').get('tenant-a')
        .first_inbound_at,
    ).toBe('2026-02-02T00:00:00.000Z')
  })

  it('stores and refreshes valid HTTPS customer avatar URLs while ignoring unsafe schemes', async () => {
    const db = openDatabase()
    databases.push(db)
    db.prepare('INSERT INTO tenants(id,name,created_at) VALUES(?,?,?)').run(
      'tenant-a',
      'Tenant A',
      '2026-01-01T00:00:00.000Z',
    )
    db.prepare('INSERT INTO users(id,tenant_id,name,role) VALUES(?,?,?,?)').run(
      'owner-a',
      'tenant-a',
      'Owner',
      'owner',
    )
    db.prepare(
      `INSERT INTO facebook_pages(
        tenant_id,page_id,account_name,ciphertext,nonce,auth_tag,created_at,updated_at
      ) VALUES('tenant-a','1234','Page','cipher','nonce','tag',
        '2026-01-01T00:00:00.000Z','2026-01-01T00:00:00.000Z')`,
    ).run()

    await importFacebookMessengerMessages(db, {
      tenantId: 'tenant-a',
      pageId: '1234',
      messages: [
        {
          participantId: '99999',
          participantName: 'Lê Hải',
          participantAvatarUrl: 'javascript:alert(1)',
          messageId: 'm-1',
          text: 'Xin chào',
          sentAt: '2026-02-01T00:00:00.000Z',
          direction: 'incoming',
        },
      ],
    })
    expect(
      db.prepare('SELECT avatar_url FROM customers WHERE tenant_id=?').get('tenant-a').avatar_url,
    ).toBe('')

    await importFacebookMessengerMessages(db, {
      tenantId: 'tenant-a',
      pageId: '1234',
      messages: [
        {
          participantId: '99999',
          participantName: 'Lê Hải',
          participantAvatarUrl: 'https://platform-lookaside.fbsbx.com/platform/profilepic/?asid=1',
          messageId: 'm-2',
          text: 'Shop ơi',
          sentAt: '2026-02-02T00:00:00.000Z',
          direction: 'incoming',
        },
      ],
    })
    expect(
      db.prepare('SELECT avatar_url FROM customers WHERE tenant_id=?').get('tenant-a').avatar_url,
    ).toBe('https://platform-lookaside.fbsbx.com/platform/profilepic/?asid=1')
  })
})
