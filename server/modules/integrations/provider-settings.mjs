import { transaction } from '../../database.mjs'
import { fail, isRecord, providerNames } from './integration-helpers.mjs'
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
  const { requireAdmin } = access
  const {
    key,
    getRow,
    upsert,
    removeRow,
    readStored,
    credentialsFor,
    encrypt,
    storeTikTokShopAccounts,
  } = vault
  const { providerName, normalizeInput, checkProvider } = providerChecker
  const { isTikTokShopOAuthReady } = oauth
  const status = (actor) => {
    requireAdmin(actor)
    const saved = Object.fromEntries(
      providerNames.map((provider) => [provider, getRow.get(actor.tenantId, provider)]),
    )
    const geminiModel =
      saved.gemini && key
        ? credentialsFor(actor, 'gemini').model
        : defaults.gemini?.model || 'gemini-3.8-flash'
    const providerStatus = (provider, defaultConfigured = false) => ({
      configured: Boolean(
        saved[provider] ||
        defaultConfigured ||
        (provider === 'tiktokshop' &&
          db
            .prepare('SELECT 1 FROM tiktokshop_accounts WHERE tenant_id=? LIMIT 1')
            .get(actor.tenantId)),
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
        telegram: providerStatus('telegram'),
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
      requireAdmin(actor)
      const name = parseProviderName(providerName(provider))
      const credentials = normalizeInput(name, input)
      const { accountName } = await checkProvider(name, credentials)
      return { provider: name, accountName, tested: true }
    },
    async save(actor, provider, input) {
      requireAdmin(actor)
      const name = parseProviderName(providerName(provider))
      if (!key)
        fail(
          503,
          'INTEGRATION_STORAGE_NOT_CONFIGURED',
          'Cấu hình INTEGRATION_ENCRYPTION_KEY trên máy chủ trước khi lưu API key.',
        )
      const savedGemini =
        name === 'gemini' &&
        isRecord(input) &&
        input.apiKey === '' &&
        typeof input.model === 'string'
          ? readStored(actor, 'gemini')
          : null
      const credentials = savedGemini
        ? normalizeInput('gemini', { apiKey: savedGemini.apiKey, model: input.model })
        : normalizeInput(name, input)
      const connection = await checkProvider(name, credentials)
      const encrypted = encrypt(actor.tenantId, name, credentials)
      const timestamp = now().toISOString()
      transaction(db, () => {
        upsert.run(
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
          storeTikTokShopAccounts(actor.tenantId, credentials, connection.shops)
        if (name === 'telegram')
          db.prepare(
            `UPDATE channel_connections SET status='disconnected',updated_at=?
             WHERE tenant_id=? AND channel='telegram' AND status='connected'
               AND telegram_bot_id IS NOT ?`,
          ).run(timestamp, actor.tenantId, Number(credentials.botToken.split(':')[0]))
      })
      return { provider: name, accountName: connection.accountName, status: status(actor) }
    },
    remove(actor, provider) {
      requireAdmin(actor)
      const name = parseProviderName(providerName(provider))
      transaction(db, () => {
        removeRow.run(actor.tenantId, name)
        if (name === 'telegram')
          db.prepare(
            `UPDATE channel_connections SET status='disconnected',updated_at=?
             WHERE tenant_id=? AND channel='telegram' AND status='connected'`,
          ).run(now().toISOString(), actor.tenantId)
        if (name === 'tiktokshop')
          db.prepare('DELETE FROM tiktokshop_accounts WHERE tenant_id=?').run(actor.tenantId)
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
