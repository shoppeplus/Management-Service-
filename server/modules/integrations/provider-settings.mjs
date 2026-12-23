import { parseCredentials } from './credential-schema.mjs'
import { createAsyncDatabase } from '../../lib/async-database.mjs'
import { fail, providerNames } from './integration-helpers.mjs'
import { parseProviderName } from './schema.mjs'

export function createIntegrationSettingsOperations({
  db,
  defaults,
  now,
  access,
  vault,
  providerChecker,
  oauth,
}) {
  const asyncDb = createAsyncDatabase(db)
  const { requireAdmin } = access
  const { key, sql, getRow, readStored, credentialsFor, encrypt, storeTikTokShopAccounts } = vault
  const { providerName, normalizeInput, checkProvider } = providerChecker
  const { isTikTokShopOAuthReady } = oauth
  const status = async (actor) => {
    await requireAdmin(actor)
    const saved = Object.fromEntries(
      await Promise.all(
        providerNames.map(async (provider) => [
          provider,
          await getRow.get(actor.tenantId, provider),
        ]),
      ),
    )
    const geminiModel =
      saved.gemini && key
        ? (await credentialsFor(actor, 'gemini')).model
        : defaults.gemini?.model || 'gemini-3.8-flash'
    const hasTikTokShopAccount = Boolean(
      await asyncDb
        .prepare('SELECT 1 FROM tiktokshop_accounts WHERE tenant_id=? LIMIT 1')
        .get(actor.tenantId),
    )
    const providerStatus = (provider, defaultConfigured = false) => ({
      configured: Boolean(
        saved[provider] || defaultConfigured || (provider === 'tiktokshop' && hasTikTokShopAccount),
      ),
      source: saved[provider] ? 'workspace' : 'server',
      accountName: saved[provider]?.account_name || null,
    })
    return {
      canSaveCredentials: Boolean(key),
      encryptionKeyConfigured: Boolean(key),
      providers: {
        gemini: {
          ...providerStatus('gemini', Boolean(defaults.gemini?.apiKey)),
          model: geminiModel,
        },
        shopee: providerStatus('shopee'),
        lazada: providerStatus('lazada'),
        tiktok: providerStatus('tiktok'),
        tiktokshop: {
          ...providerStatus('tiktokshop'),
          oauthReady: isTikTokShopOAuthReady(Boolean(saved.tiktokshop)),
        },
      },
    }
  }

  const credentialOperations = {
    async test(actor, provider, input) {
      await requireAdmin(actor)
      const name = parseProviderName(providerName(provider))
      const credentials = normalizeInput(name, parseCredentials(name, input))
      const { accountName } = await checkProvider(name, credentials)
      return { provider: name, accountName, tested: true }
    },
    async save(actor, provider, payload) {
      await requireAdmin(actor)
      const name = parseProviderName(providerName(provider))
      if (!key)
        fail(
          503,
          'INTEGRATION_STORAGE_NOT_CONFIGURED',
          'Cấu hình INTEGRATION_ENCRYPTION_KEY trên máy chủ trước khi lưu API key.',
        )
      const input = parseCredentials(name, payload)
      const savedGemini =
        name === 'gemini' && input.apiKey === '' && typeof input.model === 'string'
          ? await readStored(actor, 'gemini')
          : null
      const credentials = savedGemini
        ? normalizeInput('gemini', { apiKey: savedGemini.apiKey, model: input.model })
        : normalizeInput(name, input)
      const connection = await checkProvider(name, credentials)
      const encrypted = encrypt(actor.tenantId, name, credentials)
      const timestamp = now().toISOString()
      await asyncDb.transaction(async (tx) => {
        await tx
          .prepare(sql.upsertRow)
          .run(
            actor.tenantId,
            name,
            encrypted.ciphertext,
            encrypted.nonce,
            encrypted.authTag,
            connection.accountName,
            timestamp,
            timestamp,
          )
        if (name === 'tiktokshop')
          await storeTikTokShopAccounts(actor.tenantId, credentials, connection.shops, tx)
      })
      return { provider: name, accountName: connection.accountName, status: await status(actor) }
    },
    async remove(actor, provider) {
      await requireAdmin(actor)
      const name = parseProviderName(providerName(provider))
      await asyncDb.transaction(async (tx) => {
        await tx.prepare(sql.removeRow).run(actor.tenantId, name)
        if (name === 'tiktokshop') await vault.unlinkShops(actor.tenantId, null, tx)
      })
      return status(actor)
    },
  }
  return {
    status,
    test: credentialOperations.test,
    save: credentialOperations.save,
    remove: credentialOperations.remove,
  }
}
