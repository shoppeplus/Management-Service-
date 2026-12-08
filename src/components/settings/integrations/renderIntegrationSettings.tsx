import {
  ArrowLeft,
  CreditCard,
  ExternalLink,
  LoaderCircle,
  MessageSquare,
  RefreshCw,
  ShoppingBag,
  Truck,
  Webhook,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { SOCIAL_CHANNELS } from '../../../lib/inbox'
import type { Channel } from '../../../types/inbox'
import { APP_MODE } from '../../../services/inboxService'
import IntegrationTile from '../IntegrationTile'
import type { IntegrationSettingsPanelViewState } from './useIntegrationSettingsPanelModel'
import { renderIntegrationSettingsSection } from './renderIntegrationSettingsSection'
import { renderIntegrationMarketplaceGrid } from './renderIntegrationMarketplaceGrid'
import { renderIntegrationTelegramLayout } from './renderIntegrationTelegramLayout'

export function renderIntegrationSettings(model: IntegrationSettingsPanelViewState) {
  const {
    onManageChannels,
    t,
    canManageIntegrations,
    selectedIntegration,
    setSelectedIntegration,
    settingsStatus,
    providerError,
    connectionError,
    connectionNotice,
    loading,
    credentialError,
    credentialNotice,
    load,
    canSaveCredentials,
    channelRow,
    connectedCount,
    integrationTiles,
    selectedTile,
    integrationGroups,
  } = model
  return (
    <div className="integration-settings">
      <div className="integration-settings-intro">
        <div>
          <span className="integration-settings-eyebrow">
            {t('TRUNG TÂM TÍCH HỢP', 'INTEGRATION CENTER')}
          </span>
          <h3>{t('Kết nối API và dịch vụ', 'API and service connections')}</h3>
          <p>
            {t(
              'Theo dõi các kết nối hiện có, xem yêu cầu cấu hình và quản lý dịch vụ tập trung tại đây.',
              'Review current connections, setup requirements, and manage integrations from one place.',
            )}
          </p>
        </div>
        <button
          className="button button-secondary integration-refresh"
          type="button"
          onClick={() => void load()}
          disabled={loading}
        >
          {loading ? (
            <LoaderCircle size={14} className="spin" aria-hidden="true" />
          ) : (
            <RefreshCw size={14} aria-hidden="true" />
          )}
          {t('Làm mới trạng thái', 'Refresh status')}
        </button>
      </div>

      <div className="integration-overview">
        <div>
          <span>{t('Chế độ ứng dụng', 'Application mode')}</span>
          <strong>{APP_MODE === 'live' ? t('Live', 'Live') : t('Demo', 'Demo')}</strong>
        </div>
        <div>
          <span>{t('Kênh đang kết nối', 'Connected channels')}</span>
          <strong>
            {APP_MODE === 'demo' ? t('Mô phỏng', 'Simulated') : loading ? '…' : `${connectedCount}`}
          </strong>
        </div>
        <div>
          <span>{t('Khóa API', 'API secrets')}</span>
          <strong>{t('Chỉ lưu phía máy chủ', 'Server-side only')}</strong>
        </div>
      </div>

      {APP_MODE === 'live' && !canManageIntegrations && (
        <p className="integration-inline-error" role="status">
          {t(
            'Chỉ owner/admin có thể xem và quản lý tích hợp.',
            'Only owners/admins can view and manage integrations.',
          )}
        </p>
      )}
      {providerError && (
        <p className="integration-inline-error" role="alert">
          {providerError}
        </p>
      )}
      {APP_MODE === 'live' && canManageIntegrations && settingsStatus && !canSaveCredentials && (
        <p className="integration-capability-note" role="alert">
          {t(
            'Máy chủ chưa cấu hình INTEGRATION_ENCRYPTION_KEY. Bạn vẫn có thể kiểm tra kết nối, nhưng cần thêm khóa vào .env và khởi động lại API để lưu.',
            'INTEGRATION_ENCRYPTION_KEY is not configured on the server. You can still test connections, but add the key to .env and restart the API before saving.',
          )}
        </p>
      )}
      {credentialError && (
        <p className="integration-inline-error" role="alert">
          {credentialError}
        </p>
      )}
      {credentialNotice && (
        <p className="integration-inline-success" role="status">
          {credentialNotice}
        </p>
      )}

      {selectedIntegration === null ? (
        <div className="integration-catalog" aria-label={t('Danh sách tích hợp', 'Integrations')}>
          {integrationGroups.map((group) => (
            <section className="integration-catalog-group" key={group}>
              <h4>{group}</h4>
              <div className="integration-catalog-grid">
                {integrationTiles
                  .filter((tile) => tile.group === group)
                  .map((tile) => (
                    <IntegrationTile
                      key={tile.target}
                      title={tile.title}
                      description={tile.description}
                      icon={tile.icon}
                      tone={tile.tone}
                      status={tile.status}
                      onSelect={() => setSelectedIntegration(tile.target)}
                    />
                  ))}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <div className="integration-detail-navigation">
          <button
            className="button button-secondary"
            type="button"
            onClick={() => setSelectedIntegration(null)}
          >
            <ArrowLeft size={14} aria-hidden="true" />
            {t('Tất cả tích hợp', 'All integrations')}
          </button>
          {selectedTile && (
            <div>
              <h4>{selectedTile.title}</h4>
              <p>{selectedTile.description}</p>
            </div>
          )}
        </div>
      )}

      {selectedIntegration === 'gemini' && renderIntegrationSettingsSection(model)}

      {(selectedIntegration === 'shopee' ||
        selectedIntegration === 'lazada' ||
        selectedIntegration === 'tiktokshop') && (
        <section className="integration-settings-section">
          <header>
            <span className="integration-section-icon marketplace">
              <ShoppingBag size={17} aria-hidden="true" />
            </span>
            <div>
              <h4>{t('Sàn thương mại điện tử', 'Marketplaces')}</h4>
              <p>
                {t(
                  'Các sàn cần ứng dụng API/OAuth riêng, quyền truy cập và callback do từng nhà cung cấp cấp.',
                  'Each marketplace requires its own API/OAuth app, permissions, and provider-issued callback.',
                )}
              </p>
            </div>
          </header>
          {APP_MODE === 'live' && canManageIntegrations && renderIntegrationMarketplaceGrid(model)}
          {APP_MODE === 'demo' && (
            <p className="integration-capability-note">
              {t(
                'Kết nối sàn thật chỉ hoạt động ở chế độ Live và cần App credentials cùng access token do sàn cấp.',
                'Real marketplace connections are available in Live mode and require provider app credentials and authorization.',
              )}
            </p>
          )}
          <p className="integration-capability-note">
            {t(
              'Nút kiểm tra gọi API chỉ đọc để xác minh tài khoản. Cấu hình token OAuth/thông tin ứng dụng được mã hóa trên máy chủ; việc đồng bộ đơn hàng/sản phẩm là luồng riêng.',
              'Connection tests call read-only seller APIs. OAuth tokens and app secrets are encrypted server-side; order/product sync is a separate workflow.',
            )}
          </p>
        </section>
      )}

      {(selectedIntegration === 'telegram' || selectedIntegration === 'channels') && (
        <section className="integration-settings-section">
          {selectedIntegration === 'channels' && (
            <header>
              <span className="integration-section-icon messaging">
                <MessageSquare size={17} aria-hidden="true" />
              </span>
              <div>
                <h4>{t('Mạng xã hội và hộp thư', 'Social and messaging channels')}</h4>
                <p>
                  {t(
                    'Kết nối tài khoản nhận tin và phản hồi khách hàng.',
                    'Connect accounts for receiving and replying to customer messages.',
                  )}
                </p>
              </div>
            </header>
          )}
          {connectionError && (
            <p className="integration-inline-error" role="alert">
              {connectionError}
            </p>
          )}
          {connectionNotice && (
            <p className="integration-inline-success" role="status">
              {connectionNotice}
            </p>
          )}
          {selectedIntegration === 'telegram' ? (
            renderIntegrationTelegramLayout(model)
          ) : (
            <div className="integration-channel-grid">
              {SOCIAL_CHANNELS.map(channelRow)}
              {(['livechat', 'email'] as Channel[]).map(channelRow)}
            </div>
          )}
          {selectedIntegration === 'channels' && (
            <div className="integration-actions">
              <p>
                {t(
                  'Telegram đồng bộ tin nhắn khi bấm thủ công; các kênh còn lại cần API hộp thư chính thức.',
                  'Telegram syncs messages on demand; other channels require official inbox APIs.',
                )}
              </p>
              {onManageChannels ? (
                <button
                  className="button button-secondary"
                  type="button"
                  onClick={onManageChannels}
                >
                  {t('Quản lý nguồn tin nhắn', 'Manage message sources')}
                </button>
              ) : (
                <Link className="button button-secondary" to="/inbox">
                  {t('Mở Hộp thư', 'Open Inbox')}
                  <ExternalLink size={14} aria-hidden="true" />
                </Link>
              )}
            </div>
          )}
        </section>
      )}

      {selectedIntegration === 'future' && (
        <section className="integration-settings-section future">
          <header>
            <span className="integration-section-icon other">
              <Webhook size={17} aria-hidden="true" />
            </span>
            <div>
              <h4>
                {t('Thanh toán, vận chuyển và API ngoài', 'Payments, shipping, and external APIs')}
              </h4>
              <p>
                {t(
                  'Chưa có connector Live. Mỗi tích hợp sẽ có trạng thái, quyền, kiểm tra kết nối và webhook riêng tại đây khi được triển khai.',
                  'No Live connectors are available yet. Each integration will get its own status, permissions, connection test, and webhook settings here when implemented.',
                )}
              </p>
            </div>
          </header>
          <div className="integration-future-list">
            <span>
              <CreditCard size={14} aria-hidden="true" />
              {t('Cổng thanh toán', 'Payment gateways')}
            </span>
            <span>
              <Truck size={14} aria-hidden="true" />
              {t('Đơn vị vận chuyển', 'Shipping carriers')}
            </span>
            <span>
              <Webhook size={14} aria-hidden="true" />
              {t('Webhook và API tùy chỉnh', 'Webhooks and custom APIs')}
            </span>
          </div>
        </section>
      )}

      <p className="integration-footnote">
        {t(
          'Không hiển thị hoặc lưu API key ở localStorage. Chỉ owner/admin được quản lý tích hợp; không bật kết nối giả nếu backend chưa hỗ trợ.',
          'API keys are never displayed or stored in localStorage. Only owners/admins manage integrations; unsupported backends are not shown as connected.',
        )}
      </p>
    </div>
  )
}
