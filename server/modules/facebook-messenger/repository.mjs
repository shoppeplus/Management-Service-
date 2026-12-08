import { transaction } from '../../database.mjs'

export function createFacebookMessengerRepository(db) {
  const rowForPage = db.prepare('SELECT * FROM facebook_pages WHERE tenant_id=? AND page_id=?')
  const pagesForTenant = db.prepare(
    'SELECT page_id,account_name,webhook_subscribed,created_at,updated_at FROM facebook_pages WHERE tenant_id=? ORDER BY account_name COLLATE NOCASE,page_id',
  )
  const upsertPage = db.prepare(
    `INSERT INTO facebook_pages(
      tenant_id,page_id,account_name,ciphertext,nonce,auth_tag,webhook_subscribed,created_at,updated_at
    ) VALUES(?,?,?,?,?,?,?,?,?)
    ON CONFLICT(tenant_id,page_id) DO UPDATE SET
      account_name=excluded.account_name,ciphertext=excluded.ciphertext,
      nonce=excluded.nonce,auth_tag=excluded.auth_tag,
      webhook_subscribed=excluded.webhook_subscribed,updated_at=excluded.updated_at`,
  )
  const insertState = db.prepare(
    'INSERT INTO facebook_oauth_states(state_hash,tenant_id,user_id,ciphertext,nonce,auth_tag,expires_at,created_at) VALUES(?,?,?,?,?,?,?,?)',
  )
  const findState = db.prepare('SELECT * FROM facebook_oauth_states WHERE state_hash=?')
  const deleteState = db.prepare('DELETE FROM facebook_oauth_states WHERE state_hash=?')
  const findActiveOAuthActor = db.prepare(
    "SELECT id AS userId,tenant_id AS tenantId,role FROM users WHERE id=? AND tenant_id=? AND active=1 AND role IN ('owner','admin')",
  )

  return {
    findPage: (tenantId, pageId) => rowForPage.get(tenantId, pageId),
    listPages: (tenantId) => pagesForTenant.all(tenantId),
    savePage: (...values) => upsertPage.run(...values),
    insertState: (...values) => insertState.run(...values),
    deleteExpiredStates: (timestamp) =>
      db.prepare('DELETE FROM facebook_oauth_states WHERE expires_at<=?').run(timestamp),
    findState: (stateHash) => findState.get(stateHash),
    deleteState: (stateHash) => deleteState.run(stateHash),
    findActiveOAuthActor: (userId, tenantId) => findActiveOAuthActor.get(userId, tenantId),
    hasActiveUser: (tenantId, userId) =>
      db
        .prepare('SELECT id FROM users WHERE tenant_id=? AND id=? AND active=1')
        .get(tenantId, userId),
    saveConnection({ id, tenantId, accountName, detail, timestamp }) {
      db.prepare(
        `INSERT INTO channel_connections(
          id,tenant_id,channel,account_name,status,last_synced_at,detail,created_at,updated_at
        ) VALUES(?,?,'messenger',?,'connected',NULL,?,?,?)
        ON CONFLICT(id) DO UPDATE SET
          account_name=excluded.account_name,status='connected',
          detail=excluded.detail,updated_at=excluded.updated_at
        WHERE channel_connections.tenant_id=excluded.tenant_id`,
      ).run(id, tenantId, accountName, detail, timestamp, timestamp)
    },
    updateLastSync({ timestamp, detail, tenantId, id }) {
      db.prepare(
        'UPDATE channel_connections SET last_synced_at=?,detail=?,updated_at=? WHERE tenant_id=? AND id=?',
      ).run(timestamp, detail, timestamp, tenantId, id)
    },
    removePage(tenantId, pageId, connectionId) {
      transaction(db, () => {
        db.prepare('DELETE FROM facebook_pages WHERE tenant_id=? AND page_id=?').run(
          tenantId,
          pageId,
        )
        db.prepare('DELETE FROM channel_connections WHERE tenant_id=? AND id=?').run(
          tenantId,
          connectionId,
        )
      })
    },
    findPageForWebhook(pageId) {
      const rows = db
        .prepare(
          'SELECT tenant_id,page_id,account_name FROM facebook_pages WHERE page_id=? LIMIT 2',
        )
        .all(pageId)
      return rows
    },
    findCustomerName(tenantId, customerId) {
      return db
        .prepare('SELECT name FROM customers WHERE tenant_id=? AND id=?')
        .get(tenantId, customerId)
    },
  }
}
