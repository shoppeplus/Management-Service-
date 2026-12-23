import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto'
import { recordExpiryAsync } from '../notifications/service.mjs'
import { createAsyncDatabase } from '../../lib/async-database.mjs'
import {
  cleanClientKey,
  fail,
  isRecord,
  keyFromBase64,
  safeAccountName,
} from './integration-helpers.mjs'

const SQL = {
  getRow:
    'SELECT ciphertext,nonce,auth_tag,account_name FROM integration_credentials WHERE tenant_id=? AND provider=?',
  upsertRow: `INSERT INTO integration_credentials(tenant_id,provider,ciphertext,nonce,auth_tag,account_name,created_at,updated_at)
     VALUES(?,?,?,?,?,?,?,?)
     ON CONFLICT(tenant_id,provider) DO UPDATE SET
       ciphertext=excluded.ciphertext,nonce=excluded.nonce,auth_tag=excluded.auth_tag,
       account_name=excluded.account_name,updated_at=excluded.updated_at`,
  removeRow: 'DELETE FROM integration_credentials WHERE tenant_id=? AND provider=?',
  getShop: 'SELECT * FROM tiktokshop_accounts WHERE tenant_id=? AND shop_id=?',
  findOtherTenantShop:
    'SELECT tenant_id FROM tiktokshop_accounts WHERE shop_id=? AND tenant_id<>? LIMIT 1',
  listShops:
    'SELECT shop_id,account_name FROM tiktokshop_accounts WHERE tenant_id=? ORDER BY account_name,shop_id',
  upsertShop: `INSERT INTO tiktokshop_accounts(
      tenant_id,shop_id,ciphertext,nonce,auth_tag,account_name,created_at,updated_at
    ) VALUES(?,?,?,?,?,?,?,?)
    ON CONFLICT(tenant_id,shop_id) DO UPDATE SET
      ciphertext=excluded.ciphertext,nonce=excluded.nonce,auth_tag=excluded.auth_tag,
      account_name=excluded.account_name,updated_at=excluded.updated_at`,
  upsertRegistry: `INSERT INTO tiktokshop_shop_registry(
      tenant_id,shop_id,shop_name,first_connected_at,last_connected_at
    ) VALUES(?,?,?,?,?)
    ON CONFLICT(tenant_id,shop_id) DO UPDATE SET
      shop_name=excluded.shop_name,last_connected_at=excluded.last_connected_at`,
  insertOAuthState: `INSERT INTO tiktok_oauth_states(
      state_hash,tenant_id,user_id,provider,ciphertext,nonce,auth_tag,expires_at,created_at
    ) VALUES(?,?,?,?,?,?,?,?,?)`,
  getOAuthState: 'SELECT * FROM tiktok_oauth_states WHERE state_hash=? AND provider=?',
  removeOAuthState: 'DELETE FROM tiktok_oauth_states WHERE state_hash=?',
}

export function createCryptoVault(
  db,
  { encryptionKey, defaults, now, requireAdmin, shopCategories },
) {
  const asyncDb = createAsyncDatabase(db)
  const key = keyFromBase64(encryptionKey)
  const getRow = asyncDb.prepare(SQL.getRow)
  const upsert = asyncDb.prepare(SQL.upsertRow)
  const removeRow = asyncDb.prepare(SQL.removeRow)
  const getTikTokShopAccount = asyncDb.prepare(SQL.getShop)
  const listTikTokShopAccountRows = asyncDb.prepare(SQL.listShops)
  const upsertTikTokShopAccount = asyncDb.prepare(SQL.upsertShop)
  const upsertTikTokShopRegistry = asyncDb.prepare(SQL.upsertRegistry)
  const insertOAuthState = asyncDb.prepare(SQL.insertOAuthState)
  const getOAuthState = asyncDb.prepare(SQL.getOAuthState)
  const removeOAuthState = asyncDb.prepare(SQL.removeOAuthState)

  // Call inside the disconnect transaction. The shop registry and sales history stay intact.
  const unlinkShops = async (tenantId, shopId, executor = asyncDb) => {
    const filter = shopId === null ? 'tenant_id=?' : 'tenant_id=? AND shop_id=?'
    const keys = shopId === null ? [tenantId] : [tenantId, shopId]
    await executor.prepare('DELETE FROM tiktokshop_user_assignments WHERE ' + filter).run(...keys)
    await executor.prepare('DELETE FROM tiktokshop_account_categories WHERE ' + filter).run(...keys)
    await executor.prepare('DELETE FROM tiktokshop_accounts WHERE ' + filter).run(...keys)
  }

  const decryptJson = (row, aad, errorCode, errorMessage) => {
    if (!key)
      fail(503, 'INTEGRATION_STORAGE_NOT_CONFIGURED', 'Máy chủ chưa cấu hình khóa mã hóa tích hợp.')
    try {
      const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(row.nonce, 'base64'))
      decipher.setAAD(Buffer.from(aad))
      decipher.setAuthTag(Buffer.from(row.auth_tag, 'base64'))
      const plaintext = Buffer.concat([
        decipher.update(Buffer.from(row.ciphertext, 'base64')),
        decipher.final(),
      ]).toString('utf8')
      const credentials = JSON.parse(plaintext)
      if (!isRecord(credentials)) throw new Error('Invalid credentials payload')
      return credentials
    } catch {
      fail(500, errorCode, errorMessage)
    }
  }

  const readStored = async (actor, provider, executor = asyncDb) => {
    const row = await executor.prepare(SQL.getRow).get(actor.tenantId, provider)
    if (!row) return null
    return decryptJson(
      row,
      `${actor.tenantId}:${provider}`,
      'INTEGRATION_CREDENTIALS_UNREADABLE',
      'Không thể giải mã cấu hình tích hợp đã lưu.',
    )
  }
  const credentialsFor = async (actor, provider) =>
    (await readStored(actor, provider)) ?? defaults[provider] ?? {}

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

  const readTikTokShopAccountCredentials = (row) =>
    decryptJson(
      row,
      `${row.tenant_id}:tiktokshop:${row.shop_id}`,
      'INTEGRATION_CREDENTIALS_UNREADABLE',
      'Không thể giải mã cấu hình TikTok Shop đã lưu.',
    )

  const storeTikTokShopAccounts = async (tenantId, credentials, accounts, executor = asyncDb) => {
    const findOther = executor.prepare(SQL.findOtherTenantShop)
    for (const account of accounts) {
      if (await findOther.get(account.shopId, tenantId)) {
        fail(
          409,
          'TIKTOK_SHOP_CONFLICT',
          'TikTok Shop đã được liên kết với doanh nghiệp khác. Cần đối soát quyền sở hữu.',
        )
      }
    }
    const timestamp = now().toISOString()
    const upsertReg = executor.prepare(SQL.upsertRegistry)
    const upsertAcc = executor.prepare(SQL.upsertShop)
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
      await upsertReg.run(tenantId, account.shopId, account.accountName, timestamp, timestamp)
      await upsertAcc.run(
        tenantId,
        account.shopId,
        encrypted.ciphertext,
        encrypted.nonce,
        encrypted.authTag,
        account.accountName,
        timestamp,
        timestamp,
      )
      await recordExpiryAsync(
        executor,
        tenantId,
        'tiktok',
        account.shopId,
        credentials.accessTokenExpiresAt,
      )
    }
  }

  const migrateLegacyTikTokShopAccount = async (actor) => {
    const legacyRow = await getRow.get(actor.tenantId, 'tiktokshop')
    if (!legacyRow) return
    const legacyCredentials = await readStored(actor, 'tiktokshop')
    const shopId =
      legacyCredentials?.shopId ||
      (typeof legacyCredentials?.shopCipher === 'string' && legacyCredentials.shopCipher
        ? `legacy-${createHash('sha256')
            .update(legacyCredentials.shopCipher)
            .digest('hex')
            .slice(0, 32)}`
        : '')
    if (!shopId) return
    if (await getTikTokShopAccount.get(actor.tenantId, shopId)) return
    const cleanShopId = cleanClientKey(shopId, 'TikTok Shop ID')
    const shopCipher = cleanClientKey(legacyCredentials.shopCipher, 'TikTok Shop cipher')
    await asyncDb.transaction(async (tx) => {
      await storeTikTokShopAccounts(
        actor.tenantId,
        legacyCredentials,
        [
          {
            shopId: cleanShopId,
            shopCipher,
            accountName: safeAccountName(legacyRow.account_name, `TikTok Shop ${cleanShopId}`),
          },
        ],
        tx,
      )
    })
  }

  const readOAuthCredentials = (row) =>
    decryptJson(
      row,
      `${row.tenant_id}:oauth:${row.provider}:${row.state_hash}`,
      'OAUTH_STATE_UNREADABLE',
      'Không thể xác minh yêu cầu OAuth đã bắt đầu.',
    )

  const saveOAuthState = async (actor, provider, credentials) => {
    const state = randomBytes(32).toString('base64url')
    const stateHash = createHash('sha256').update(state).digest('hex')
    const encrypted = encryptWithAad(
      `${actor.tenantId}:oauth:${provider}:${stateHash}`,
      credentials,
    )
    const createdAt = now()
    await asyncDb
      .prepare('DELETE FROM tiktok_oauth_states WHERE expires_at<=?')
      .run(createdAt.toISOString())
    await insertOAuthState.run(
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

  const consumeOAuthState = async (provider, state) => {
    if (typeof state !== 'string' || !/^[A-Za-z0-9_-]{40,60}$/.test(state))
      fail(400, 'OAUTH_STATE_INVALID', 'Yêu cầu OAuth không hợp lệ hoặc đã hết hạn.')
    const stateHash = createHash('sha256').update(state).digest('hex')
    const row = await asyncDb.transaction(async (tx) => {
      const found = await tx.prepare(SQL.getOAuthState).get(stateHash, provider)
      if (found) await tx.prepare(SQL.removeOAuthState).run(stateHash)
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

  const storeOAuthCredentials = async (
    tenantId,
    provider,
    credentials,
    accountName,
    executor = asyncDb,
  ) => {
    const encrypted = encrypt(tenantId, provider, credentials)
    const timestamp = now().toISOString()
    await executor
      .prepare(SQL.upsertRow)
      .run(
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

  const formatAccounts = async (tenantId) => {
    const rows = await listTikTokShopAccountRows.all(tenantId)
    return Promise.all(
      rows.map(async (row) => ({
        shopId: row.shop_id,
        accountName: row.account_name,
        connected: true,
        categories: await shopCategories(tenantId, row.shop_id),
      })),
    )
  }

  const shopAccountOperations = {
    async listTikTokShopAccounts(actor) {
      await requireAdmin(actor)
      await migrateLegacyTikTokShopAccount(actor)
      return formatAccounts(actor.tenantId)
    },
    async removeTikTokShopAccount(actor, shopId) {
      await requireAdmin(actor)
      const cleanShopId = cleanClientKey(shopId, 'TikTok Shop ID')
      await asyncDb.transaction(async (tx) => {
        const row = await tx.prepare(SQL.getShop).get(actor.tenantId, cleanShopId)
        if (!row) fail(404, 'TIKTOK_SHOP_NOT_FOUND', 'Không tìm thấy TikTok Shop đã kết nối.')
        const removedCredentials = readTikTokShopAccountCredentials(row)
        await unlinkShops(actor.tenantId, cleanShopId, tx)
        const defaultCredentials = await readStored(actor, 'tiktokshop', tx)
        if (defaultCredentials?.shopCipher === removedCredentials.shopCipher) {
          const next = await tx
            .prepare(
              'SELECT * FROM tiktokshop_accounts WHERE tenant_id=? ORDER BY account_name,shop_id LIMIT 1',
            )
            .get(actor.tenantId)
          if (next) {
            await storeOAuthCredentials(
              actor.tenantId,
              'tiktokshop',
              readTikTokShopAccountCredentials(next),
              next.account_name,
              tx,
            )
          } else {
            await tx.prepare(SQL.removeRow).run(actor.tenantId, 'tiktokshop')
          }
        }
      })
      return formatAccounts(actor.tenantId)
    },
  }
  return {
    key,
    sql: SQL,
    getRow,
    upsert,
    removeRow,
    getTikTokShopAccount,
    listTikTokShopAccountRows,
    upsertTikTokShopAccount,
    upsertTikTokShopRegistry,
    unlinkShops,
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
