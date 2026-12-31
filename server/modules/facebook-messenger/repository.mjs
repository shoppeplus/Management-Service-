import { createAsyncDatabase } from '../../lib/async-database.mjs'

export function createFacebookMessengerRepository(db) {
  const asyncDb = createAsyncDatabase(db)
  const rowForPage = asyncDb.prepare('SELECT * FROM facebook_pages WHERE tenant_id=? AND page_id=?')
  const pagesForTenant = asyncDb.prepare(
    'SELECT page_id,account_name,webhook_subscribed,created_at,updated_at FROM facebook_pages WHERE tenant_id=? ORDER BY account_name COLLATE NOCASE,page_id',
  )
  const upsertPage = asyncDb.prepare(
    `INSERT INTO facebook_pages(
      tenant_id,page_id,account_name,ciphertext,nonce,auth_tag,webhook_subscribed,created_at,updated_at
    ) VALUES(?,?,?,?,?,?,?,?,?)
    ON CONFLICT(tenant_id,page_id) DO UPDATE SET
      account_name=excluded.account_name,ciphertext=excluded.ciphertext,
      nonce=excluded.nonce,auth_tag=excluded.auth_tag,
      webhook_subscribed=excluded.webhook_subscribed,updated_at=excluded.updated_at`,
  )
  const insertState = asyncDb.prepare(
    'INSERT INTO facebook_oauth_states(state_hash,tenant_id,user_id,ciphertext,nonce,auth_tag,expires_at,created_at) VALUES(?,?,?,?,?,?,?,?)',
  )
  const findState = asyncDb.prepare('SELECT * FROM facebook_oauth_states WHERE state_hash=?')
  const deleteState = asyncDb.prepare('DELETE FROM facebook_oauth_states WHERE state_hash=?')
  const findActiveOAuthActor = asyncDb.prepare(
    "SELECT id AS userId,tenant_id AS tenantId,role FROM users WHERE id=? AND tenant_id=? AND active=1 AND role IN ('owner','admin')",
  )

  return {
    findPage: (tenantId, pageId) => rowForPage.get(tenantId, pageId),
    listPages: (tenantId) => pagesForTenant.all(tenantId),
    savePage: (...values) => upsertPage.run(...values),
    insertState: (...values) => insertState.run(...values),
    deleteExpiredStates: (timestamp) =>
      asyncDb.prepare('DELETE FROM facebook_oauth_states WHERE expires_at<=?').run(timestamp),
    findState: (stateHash) => findState.get(stateHash),
    deleteState: (stateHash) => deleteState.run(stateHash),
    findActiveOAuthActor: (userId, tenantId) => findActiveOAuthActor.get(userId, tenantId),
    hasActiveUser: (tenantId, userId) =>
      asyncDb
        .prepare('SELECT id FROM users WHERE tenant_id=? AND id=? AND active=1')
        .get(tenantId, userId),
    saveConnection({ id, tenantId, accountName, detail, timestamp }) {
      return asyncDb
        .prepare(
          `INSERT INTO channel_connections(
          id,tenant_id,channel,account_name,status,last_synced_at,detail,created_at,updated_at
        ) VALUES(?,?,'messenger',?,'connected',NULL,?,?,?)
        ON CONFLICT(tenant_id,id) DO UPDATE SET
          account_name=excluded.account_name,status='connected',
          detail=excluded.detail,updated_at=excluded.updated_at
        WHERE channel_connections.tenant_id=excluded.tenant_id`,
        )
        .run(id, tenantId, accountName, detail, timestamp, timestamp)
    },
    updateLastSync({ timestamp, detail, tenantId, id }) {
      return asyncDb
        .prepare(
          'UPDATE channel_connections SET last_synced_at=?,detail=?,updated_at=? WHERE tenant_id=? AND id=?',
        )
        .run(timestamp, detail, timestamp, tenantId, id)
    },
    removePage(tenantId, pageId, connectionId, timestamp) {
      return asyncDb.transaction(async (tx) => {
        await tx
          .prepare('DELETE FROM facebook_pages WHERE tenant_id=? AND page_id=?')
          .run(tenantId, pageId)
        // Existing conversations and routing rules still reference this channel.
        await tx
          .prepare(
            `UPDATE channel_connections SET status='disconnected',detail='',updated_at=?
             WHERE tenant_id=? AND id=? AND channel='messenger'`,
          )
          .run(timestamp, tenantId, connectionId)
      })
    },
    findPageForWebhook(pageId) {
      return asyncDb
        .prepare(
          'SELECT tenant_id,page_id,account_name FROM facebook_pages WHERE page_id=? LIMIT 2',
        )
        .all(pageId)
    },
    findCustomerName(tenantId, customerId) {
      return asyncDb
        .prepare('SELECT name,avatar_url FROM customers WHERE tenant_id=? AND id=?')
        .get(tenantId, customerId)
    },
  }
}
