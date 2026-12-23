import { MarketplaceCredentialForm } from '../MarketplaceCredentialForm'
import { INT } from './classes'
import type { IntegrationSettingsPanelViewState } from './useIntegrationSettingsPanelModel'
import { TikTokShopAccounts } from './renderIntegrationTiktokshopAccounts'
import { marketplaceCredentialFields } from './marketplaceCredentialFields'

export function renderIntegrationMarketplaceGrid(model: IntegrationSettingsPanelViewState) {
  const {
    t,
    selectedIntegration,
    settingsStatus,
    credentialBusy,
    drafts,
    updateMarketplaceDraft,
    marketplaceCredentialsReady,
    testCredentials,
    saveCredentials,
    startOAuth,
    removeCredentials,
    canSaveCredentials,
  } = model
  return (
    <div className={INT.marketplaceGrid}>
      {selectedIntegration === 'shopee' && (
        <MarketplaceCredentialForm
          title="Shopee"
          status={settingsStatus?.providers.shopee ?? null}
          fields={marketplaceCredentialFields.shopee}
          values={drafts.shopee}
          busy={credentialBusy}
          canSave={canSaveCredentials}
          ready={marketplaceCredentialsReady('shopee')}
          onChange={(name, value) => updateMarketplaceDraft('shopee', name, value)}
          onTest={() => void testCredentials('shopee')}
          onSave={() => void saveCredentials('shopee')}
          onRemove={() => void removeCredentials('shopee')}
        />
      )}
      {selectedIntegration === 'lazada' && (
        <MarketplaceCredentialForm
          title="Lazada"
          status={settingsStatus?.providers.lazada ?? null}
          fields={marketplaceCredentialFields.lazada}
          values={drafts.lazada}
          busy={credentialBusy}
          canSave={canSaveCredentials}
          ready={marketplaceCredentialsReady('lazada')}
          onChange={(name, value) => updateMarketplaceDraft('lazada', name, value)}
          onTest={() => void testCredentials('lazada')}
          onSave={() => void saveCredentials('lazada')}
          onRemove={() => void removeCredentials('lazada')}
        />
      )}
      {selectedIntegration === 'tiktokshop' && (
        <div className="flex flex-wrap items-center gap-4 rounded-xl border border-(--border) p-4">
          <div className="min-w-0 flex-[1_1_260px]">
            <strong className="text-[13px]">{t('Ủy quyền cửa hàng', 'Shop authorization')}</strong>
            <div className={INT.capabilityNote}>
              {settingsStatus?.providers.tiktokshop.oauthReady ? (
                t(
                  'Chọn cửa hàng trên TikTok. Máy chủ sẽ mã hóa và lưu mã truy cập.',
                  'Choose a shop on TikTok. Tokens are encrypted on the server.',
                )
              ) : (
                <details>
                  <summary className="cursor-pointer font-semibold text-amber-800">
                    {t(
                      'Chưa thể ủy quyền · Xem yêu cầu cấu hình',
                      'Authorization unavailable · View setup requirements',
                    )}
                  </summary>
                  {t(
                    'Cần cấu hình TIKTOK_SHOP_APP_KEY, TIKTOK_SHOP_APP_SECRET, TIKTOK_SHOP_SERVICE_ID, TIKTOK_SHOP_REDIRECT_URI và INTEGRATION_ENCRYPTION_KEY trên máy chủ API. Đăng ký đúng callback HTTPS trong TikTok Shop Partner Center.',
                    'Configure TIKTOK_SHOP_APP_KEY, TIKTOK_SHOP_APP_SECRET, TIKTOK_SHOP_SERVICE_ID, TIKTOK_SHOP_REDIRECT_URI, and INTEGRATION_ENCRYPTION_KEY on the API server. Register the exact HTTPS callback in TikTok Shop Partner Center.',
                  )}
                </details>
              )}
            </div>
          </div>
          <button
            className="button button-primary"
            type="button"
            aria-label={t('Kết nối TikTok Shop qua OAuth', 'Authorize TikTok Shop with OAuth')}
            disabled={credentialBusy !== null || !settingsStatus?.providers.tiktokshop.oauthReady}
            onClick={() => void startOAuth('tiktokshop')}
          >
            {credentialBusy === 'authorize'
              ? t('Đang chờ TikTok…', 'Waiting for TikTok…')
              : t('Ủy quyền qua TikTok', 'Authorize with TikTok')}
          </button>
        </div>
      )}
      {selectedIntegration === 'tiktokshop' && <TikTokShopAccounts model={model} />}
    </div>
  )
}
