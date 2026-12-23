import { expect, vi } from 'vitest'
import { fixture, test } from '../inventory/test-fixture.mjs'
import { createBusiness } from './service.mjs'
import { importFacebookMessengerMessages } from '../facebook-messenger/inbox.mjs'
import { randomUUID } from 'node:crypto'

async function setup(t) {
  const { db, actor, inventory } = await fixture(t)
  const page = { tenantId: actor.tenantId, pageId: '123', accountName: 'Demo' }
  const sentAt = new Date().toISOString()
  db.prepare(
    'INSERT INTO facebook_pages(tenant_id,page_id,account_name,ciphertext,nonce,auth_tag,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?)',
  ).run(actor.tenantId, '123', 'Demo', 'x', 'x', 'x', sentAt, sentAt)
  const sync = (direction, messageId, metadata) =>
    importFacebookMessengerMessages(db, {
      ...page,
      messages: [{ messageId, direction, participantId: '456', text: 'Hello', sentAt, metadata }],
    })
  await sync('incoming', 'in')
  const id = db
    .prepare('SELECT id FROM conversations WHERE tenant_id=? AND external_id=?')
    .get(actor.tenantId, '123:456').id
  const business = createBusiness(db, { inventory })
  const adapter = { sendMessage: vi.fn(async () => ({ messageId: 'mid', sentAt })) }
  const input = { type: 'outgoing', text: 'Hello', requestId: randomUUID() }
  const send = (extra = {}) =>
    business.sendMessage(actor, id, { ...input, ...extra }, 'human', adapter)
  const rows = () =>
    db
      .prepare(
        "SELECT id,external_id,delivery_status FROM messages WHERE tenant_id=? AND conversation_id=? AND type='outgoing'",
      )
      .all(actor.tenantId, id)
  return { send, adapter, rows, sync, db }
}
test('blocks uncertain retries until a verified echo resolves the same local id', async (t) => {
  const { send, adapter, rows, sync } = await setup(t)
  adapter.sendMessage.mockRejectedValueOnce(
    Object.assign(new Error('timeout'), { code: 'FACEBOOK_API_UNAVAILABLE' }),
  )
  await expect(send()).rejects.toMatchObject({ code: 'MESSAGE_DELIVERY_UNCERTAIN' })
  await expect(send()).rejects.toMatchObject({ code: 'MESSAGE_DELIVERY_UNCERTAIN' })
  expect(rows()[0].delivery_status).toBe('pending')
  await sync('outgoing', 'mid', rows()[0].id)
  await send()
  await expect(send({ text: 'Other' })).rejects.toMatchObject({ code: 'IDEMPOTENCY_CONFLICT' })
  expect(adapter.sendMessage).toHaveBeenCalledTimes(1)
  expect(rows()).toEqual([{ id: expect.any(String), external_id: 'mid', delivery_status: 'sent' }])
})
test('merges a provider echo that precedes the send response and replays without another send', async (t) => {
  const { send, adapter, rows, sync } = await setup(t)
  adapter.sendMessage.mockImplementationOnce(async () => {
    await sync('outgoing', 'mid')
    return { messageId: 'mid', sentAt: new Date().toISOString() }
  })
  await send()
  await send()
  expect(rows()).toHaveLength(1)
  expect(adapter.sendMessage).toHaveBeenCalledTimes(1)
})
test('does not re-send after a failed local commit following provider acknowledgement', async (t) => {
  const { send, adapter, rows, db } = await setup(t)
  db.exec(
    "CREATE TEMP TRIGGER reject_receipt BEFORE UPDATE OF external_id ON messages BEGIN SELECT RAISE(ABORT,'temporary failure'); END",
  )
  await expect(send()).rejects.toMatchObject({ code: 'MESSAGE_DELIVERY_UNCERTAIN' })
  db.exec('DROP TRIGGER reject_receipt')
  await expect(send()).rejects.toMatchObject({ code: 'MESSAGE_DELIVERY_UNCERTAIN' })
  expect(rows()).toHaveLength(1)
  expect(adapter.sendMessage).toHaveBeenCalledTimes(1)
})

test('rejects a concurrent repeat while awaiting the first receipt', async (t) => {
  const { send, adapter, rows } = await setup(t)
  let confirm
  adapter.sendMessage.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        confirm = resolve
      }),
  )
  const original = send()
  await expect(send()).rejects.toMatchObject({ code: 'MESSAGE_DELIVERY_UNCERTAIN' })
  expect(adapter.sendMessage).toHaveBeenCalledTimes(1)
  confirm({ messageId: 'mid', sentAt: new Date().toISOString() })
  await original
  expect(rows()).toHaveLength(1)
  expect(rows()[0].delivery_status).toBe('sent')
})
