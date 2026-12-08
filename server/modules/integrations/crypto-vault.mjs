import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto'
import { transaction } from '../../database.mjs'
import {
  cleanClientKey,
  fail,
  isRecord,
  keyFromBase64,
  safeAccountName,
} from './integration-helpers.mjs'

export function createCryptoVault(
  db,
  { encryptionKey, defaults, now, requireAdmin, shopCategories },
) {
  const key = keyFromBase64(encryptionKey)
  const getRow = db.prepare(
    'SELECT ciphertext,nonce,auth_tag,account_name FROM integration_credentials WHERE tenant_id=? AND provider=?',
  )
  const upsert = db.prepare(
    `INSERT INTO integration_credentials(tenant_id,provider,ciphertext,nonce,auth_tag,account_name,created_at,updated_at)
     VALUES(?,?,?,?,?,?,?,?)
     ON CONFLICT(tenant_id,provider) DO UPDATE SET
       ciphertext=excluded.ciphertext,nonce=excluded.nonce,auth_tag=excluded.auth_tag,
       account_name=excluded.account_name,
       updated_at=excluded.updated_at`,
  )
  const removeRow = db.prepare(
    'DELETE FROM integration_credentials WHERE tenant_id=? AND provider=?',
  )
  const getTikTokShopAccount = db.prepare(
    'SELECT * FROM tiktokshop_accounts WHERE tenant_id=? AND shop_id=?',
  )
  const listTikTokShopAccountRows = db.prepare(
    'SELECT shop_id,account_name FROM tiktokshop_accounts WHERE tenant_id=? ORDER BY account_name,shop_id',
  )
  const upsertTikTokShopAccount = db.prepare(
    `INSERT INTO tiktokshop_accounts(
      tenant_id,shop_id,ciphertext,nonce,auth_tag,account_name,created_at,updated_at
    ) VALUES(?,?,?,?,?,?,?,?)
    ON CONFLICT(tenant_id,shop_id) DO UPDATE SET
      ciphertext=excluded.ciphertext,nonce=excluded.nonce,auth_tag=excluded.auth_tag,
      account_name=excluded.account_name,updated_at=excluded.updated_at`,
  )
  const upsertTikTokShopRegistry = db.prepare(
    `INSERT INTO tiktokshop_shop_registry(
      tenant_id,shop_id,shop_name,first_connected_at,last_connected_at
    ) VALUES(?,?,?,?,?)
    ON CONFLICT(tenant_id,shop_id) DO UPDATE SET
      shop_name=excluded.shop_name,last_connected_at=excluded.last_connected_at`,
  )
  const deleteTikTokShopAccount = db.prepare(
    'DELETE FROM tiktokshop_accounts WHERE tenant_id=? AND shop_id=?',
  )
  const insertOAuthState = db.prepare(
    `INSERT INTO tiktok_oauth_states(
      state_hash,tenant_id,user_id,provider,ciphertext,nonce,auth_tag,expires_at,created_at
    ) VALUES(?,?,?,?,?,?,?,?,?)`,
  )
  const getOAuthState = db.prepare(
    'SELECT * FROM tiktok_oauth_states WHERE state_hash=? AND provider=?',
  )
  const removeOAuthState = db.prepare('DELETE FROM tiktok_oauth_states WHERE state_hash=?')

  const readStored = (actor, provider) => {
    const row = getRow.get(actor.tenantId, provider)
    if (!row) return null
    if (!key)
      fail(503, 'INTEGRATION_STORAGE_NOT_CONFIGURED', 'Máy chủ chưa cấu hình khóa mã hóa tích hợp.')
    try {
      const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(row.nonce, 'base64'))
      decipher.setAAD(Buffer.from(`${actor.tenantId}:${provider}`))
      decipher.setAuthTag(Buffer.from(row.auth_tag, 'base64'))
      const plaintext = Buffer.concat([
        decipher.update(Buffer.from(row.ciphertext, 'base64')),
        decipher.final(),
      ]).toString('utf8')
      const credentials = JSON.parse(plaintext)
      if (!isRecord(credentials)) throw new Error('Invalid credentials payload')
      return credentials
    } catch {
      fail(500, 'INTEGRATION_CREDENTIALS_UNREADABLE', 'Không thể giải mã cấu hình tích hợp đã lưu.')
    }
  }
  const credentialsFor = (actor, provider) =>
    readStored(actor, provider) ?? (provider === 'telegram' ? {} : (defaults[provider] ?? {}))

  const encryptWithAad = (aad, value) => {
    if (!key)
      fail(
        503,
        'INTEGRATION_STORAGE_NOT_CONFIGURED',
        'Cấu hình INTEGRATION_ENCRYPTION_KEY trên máy chủ trước khi lưu API key.',
      )
    const nonce = randomBytes(12)
    const cipher = createCipheriv('aes-256-gcm', key, nonce)
    cipher.setAAD(Buffer.from(aad))
    const ciphertext = Buffer.concat([cipher.update(JSON.stringify(value), 'utf8'), cipher.final()])
    return {
      ciphertext: ciphertext.toString('base64'),
      nonce: nonce.toString('base64'),
      authTag: cipher.getAuthTag().toString('base64'),
    }
  }

  const encrypt = (tenantId, provider, credentials) =>
    encryptWithAad(`${tenantId}:${provider}`, credentials)

  const readTikTokShopAccountCredentials = (row) => {
    if (!key)
      fail(503, 'INTEGRATION_STORAGE_NOT_CONFIGURED', 'Máy chủ chưa cấu hình khóa mã hóa tích hợp.')
    try {
      const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(row.nonce, 'base64'))
      decipher.setAAD(Buffer.from(`${row.tenant_id}:tiktokshop:${row.shop_id}`))
      decipher.setAuthTag(Buffer.from(row.auth_tag, 'base64'))
      const plaintext = Buffer.concat([
        decipher.update(Buffer.from(row.ciphertext, 'base64')),
        decipher.final(),
      ]).toString('utf8')
      const credentials = JSON.parse(plaintext)
      if (!isRecord(credentials)) throw new Error('Invalid TikTok Shop credentials')
      return credentials
    } catch {
      fail(
        500,
        'INTEGRATION_CREDENTIALS_UNREADABLE',
        'Không thể giải mã cấu hình TikTok Shop đã lưu.',
      )
    }
  }

  const storeTikTokShopAccounts = (tenantId, credentials, accounts) => {
    const timestamp = now().toISOString()
    for (const account of accounts) {
      const accountCredentials = {
        ...credentials,
        shopId: account.shopId,
        shopCipher: account.shopCipher,
      }
      const encrypted = encryptWithAad(
        `${tenantId}:tiktokshop:${account.shopId}`,
        accountCredentials,
      )
      upsertTikTokShopRegistry.run(
        tenantId,
        account.shopId,
        account.accountName,
        timestamp,
        timestamp,
      )
      upsertTikTokShopAccount.run(
        tenantId,
        account.shopId,
        encrypted.ciphertext,
        encrypted.nonce,
        encrypted.authTag,
        account.accountName,
        timestamp,
        timestamp,
      )
    }
  }

  const migrateLegacyTikTokShopAccount = (actor) => {
    const legacyRow = getRow.get(actor.tenantId, 'tiktokshop')
    if (!legacyRow) return
    const legacyCredentials = readStored(actor, 'tiktokshop')
    const shopId =
      legacyCredentials?.shopId ||
      (typeof legacyCredentials?.shopCipher === 'string' && legacyCredentials.shopCipher
        ? `legacy-${createHash('sha256')
            .update(legacyCredentials.shopCipher)
            .digest('hex')
            .slice(0, 32)}`
        : '')
    if (!shopId) return
    if (getTikTokShopAccount.get(actor.tenantId, shopId)) return
    const cleanShopId = cleanClientKey(shopId, 'TikTok Shop ID')
    const shopCipher = cleanClientKey(legacyCredentials.shopCipher, 'TikTok Shop cipher')
    transaction(db, () =>
      storeTikTokShopAccounts(actor.tenantId, legacyCredentials, [
        {
          shopId: cleanShopId,
          shopCipher,
          accountName: safeAccountName(legacyRow.account_name, `TikTok Shop ${cleanShopId}`),
        },
      ]),
    )
  }

  const readOAuthCredentials = (row) => {
    if (!key)
      fail(503, 'INTEGRATION_STORAGE_NOT_CONFIGURED', 'Máy chủ chưa cấu hình khóa mã hóa tích hợp.')
    try {
      const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(row.nonce, 'base64'))
      decipher.setAAD(Buffer.from(`${row.tenant_id}:oauth:${row.provider}:${row.state_hash}`))
      decipher.setAuthTag(Buffer.from(row.auth_tag, 'base64'))
      const plaintext = Buffer.concat([
        decipher.update(Buffer.from(row.ciphertext, 'base64')),
        decipher.final(),
      ]).toString('utf8')
      const credentials = JSON.parse(plaintext)
      if (!isRecord(credentials)) throw new Error('Invalid OAuth credentials')
      return credentials
    } catch {
      fail(500, 'OAUTH_STATE_UNREADABLE', 'Không thể xác minh yêu cầu OAuth đã bắt đầu.')
    }
  }

  const saveOAuthState = (actor, provider, credentials) => {
    const state = randomBytes(32).toString('base64url')
    const stateHash = createHash('sha256').update(state).digest('hex')
    const encrypted = encryptWithAad(
      `${actor.tenantId}:oauth:${provider}:${stateHash}`,
      credentials,
    )
    const createdAt = now()
    db.prepare('DELETE FROM tiktok_oauth_states WHERE expires_at<=?').run(createdAt.toISOString())
    insertOAuthState.run(
      stateHash,
      actor.tenantId,
      actor.userId,
      provider,
      encrypted.ciphertext,
      encrypted.nonce,
      encrypted.authTag,
      new Date(createdAt.getTime() + 10 * 60 * 1000).toISOString(),
      createdAt.toISOString(),
    )
    return state
  }

  const consumeOAuthState = (provider, state) => {
    if (typeof state !== 'string' || !/^[A-Za-z0-9_-]{40,60}$/.test(state))
      fail(400, 'OAUTH_STATE_INVALID', 'Yêu cầu OAuth không hợp lệ hoặc đã hết hạn.')
    const stateHash = createHash('sha256').update(state).digest('hex')
    const row = transaction(db, () => {
      const found = getOAuthState.get(stateHash, provider)
      if (found) removeOAuthState.run(stateHash)
      return found
    })
    if (!row || row.expires_at <= now().toISOString())
      fail(400, 'OAUTH_STATE_INVALID', 'Yêu cầu OAuth không hợp lệ hoặc đã hết hạn.')
    return { row, credentials: readOAuthCredentials(row) }
  }

  const readProviderJson = async (response, code) => {
    if (!response.ok) fail(502, code, 'Nhà cung cấp không chấp nhận yêu cầu OAuth.')
    try {
      return await response.json()
    } catch {
      fail(502, 'OAUTH_INVALID_RESPONSE', 'Nhà cung cấp trả về dữ liệu OAuth không hợp lệ.')
    }
  }

  const storeOAuthCredentials = (tenantId, provider, credentials, accountName) => {
    const encrypted = encrypt(tenantId, provider, credentials)
    const timestamp = now().toISOString()
    upsert.run(
      tenantId,
      provider,
      encrypted.ciphertext,
      encrypted.nonce,
      encrypted.authTag,
      accountName,
      timestamp,
      timestamp,
    )
  }

  const shopAccountOperations = {
    listTikTokShopAccounts(actor) {
      requireAdmin(actor)
      migrateLegacyTikTokShopAccount(actor)
      return listTikTokShopAccountRows.all(actor.tenantId).map((row) => ({
        shopId: row.shop_id,
        accountName: row.account_name,
        connected: true,
        categories: shopCategories(actor.tenantId, row.shop_id),
      }))
    },
    removeTikTokShopAccount(actor, shopId) {
      requireAdmin(actor)
      const cleanShopId = cleanClientKey(shopId, 'TikTok Shop ID')
      const row = getTikTokShopAccount.get(actor.tenantId, cleanShopId)
      if (!row) fail(404, 'TIKTOK_SHOP_NOT_FOUND', 'Không tìm thấy TikTok Shop đã kết nối.')
      const removedCredentials = readTikTokShopAccountCredentials(row)
      transaction(db, () => {
        deleteTikTokShopAccount.run(actor.tenantId, cleanShopId)
        const defaultCredentials = readStored(actor, 'tiktokshop')
        if (defaultCredentials?.shopCipher === removedCredentials.shopCipher) {
          const next = db
            .prepare(
              'SELECT * FROM tiktokshop_accounts WHERE tenant_id=? ORDER BY account_name,shop_id LIMIT 1',
            )
            .get(actor.tenantId)
          if (next) {
            storeOAuthCredentials(
              actor.tenantId,
              'tiktokshop',
              readTikTokShopAccountCredentials(next),
              next.account_name,
            )
          } else {
            removeRow.run(actor.tenantId, 'tiktokshop')
          }
        }
      })
      return listTikTokShopAccountRows.all(actor.tenantId).map((account) => ({
        shopId: account.shop_id,
        accountName: account.account_name,
        connected: true,
        categories: shopCategories(actor.tenantId, account.shop_id),
      }))
    },
  }
  return {
    key,
    getRow,
    upsert,
    removeRow,
    getTikTokShopAccount,
    listTikTokShopAccountRows,
    upsertTikTokShopAccount,
    upsertTikTokShopRegistry,
    deleteTikTokShopAccount,
    insertOAuthState,
    getOAuthState,
    removeOAuthState,
    readStored,
    credentialsFor,
    encryptWithAad,
    encrypt,
    readTikTokShopAccountCredentials,
    storeTikTokShopAccounts,
    migrateLegacyTikTokShopAccount,
    readOAuthCredentials,
    saveOAuthState,
    consumeOAuthState,
    readProviderJson,
    storeOAuthCredentials,
    ...shopAccountOperations,
  }
}
