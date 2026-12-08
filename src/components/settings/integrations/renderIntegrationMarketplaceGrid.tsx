import { MarketplaceCredentialForm } from '../MarketplaceCredentialForm'
import type { IntegrationSettingsPanelViewState } from './useIntegrationSettingsPanelModel'
import { renderIntegrationTiktokshopAccounts } from './renderIntegrationTiktokshopAccounts'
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
    <div className="integration-marketplace-grid">
      {selectedIntegration === 'shopee' && (
        <MarketplaceCredentialForm
          provider="shopee"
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
          provider="lazada"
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
        <MarketplaceCredentialForm
          provider="tiktokshop"
          title="TikTok Shop"
          status={settingsStatus?.providers.tiktokshop ?? null}
          fields={[]}
          values={drafts.tiktokshop}
          busy={credentialBusy}
          canSave={canSaveCredentials}
          ready={marketplaceCredentialsReady('tiktokshop')}
          onChange={(name, value) => updateMarketplaceDraft('tiktokshop', name, value)}
          onTest={() => void testCredentials('tiktokshop')}
          onSave={() => void saveCredentials('tiktokshop')}
          canAuthorize={Boolean(settingsStatus?.providers.tiktokshop.oauthReady)}
          oauthOnly
          onAuthorize={() => void startOAuth('tiktokshop')}
        />
      )}
      {selectedIntegration === 'tiktokshop' && (
        <p className="integration-capability-note">
          {settingsStatus?.providers.tiktokshop.oauthReady
            ? t(
                'Ứng dụng TikTok Shop đã sẵn sàng. Ủy quyền sẽ liên kết shop thật; token chỉ được lưu mã hóa phía máy chủ. Đồng bộ tin nhắn, đơn hàng và sản phẩm chưa nằm trong luồng này.',
                'TikTok Shop app configuration is ready. Authorization links a real shop; tokens are encrypted on the server. Message, order, and product sync are not included in this flow.',
              )
            : t(
                'Cần cấu hình TIKTOK_SHOP_APP_KEY, TIKTOK_SHOP_APP_SECRET, TIKTOK_SHOP_SERVICE_ID, TIKTOK_SHOP_REDIRECT_URI và INTEGRATION_ENCRYPTION_KEY trên máy chủ API; đăng ký đúng callback HTTPS trong TikTok Shop Partner Center.',
                'Configure TIKTOK_SHOP_APP_KEY, TIKTOK_SHOP_APP_SECRET, TIKTOK_SHOP_SERVICE_ID, TIKTOK_SHOP_REDIRECT_URI, and INTEGRATION_ENCRYPTION_KEY on the API server; register the exact HTTPS callback in TikTok Shop Partner Center.',
              )}
        </p>
      )}
      {selectedIntegration === 'tiktokshop' && renderIntegrationTiktokshopAccounts(model)}
    </div>
  )
}
