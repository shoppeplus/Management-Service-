import {
  ArrowLeft,
  CreditCard,
  ExternalLink,
  LoaderCircle,
  RefreshCw,
  ShieldCheck,
  Truck,
  Webhook,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { APP_MODE } from '../../../services/inboxService'
import IntegrationTile from '../IntegrationTile'
import { INT, sectionIconClass } from './classes'
import type { IntegrationSettingsPanelViewState } from './useIntegrationSettingsPanelModel'
import { renderIntegrationSettingsSection } from './renderIntegrationSettingsSection'
import { renderIntegrationMarketplaceGrid } from './renderIntegrationMarketplaceGrid'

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
    channelRows,
    lastTarget,
    setLastTarget,
    credentialBusy,
    integrationTiles,
    selectedTile,
    integrationGroups,
  } = model
  return (
    <div
      className={INT.root}
      aria-busy={loading}
      onChange={(event) => {
        if (
          event.target instanceof Element &&
          event.target.closest('.integration-credential-card')
        ) {
          model.setCredentialNotice('')
          model.setCredentialError('')
        }
      }}
    >
      <div className={INT.intro}>
        <div className="flex flex-wrap items-center gap-3">
          {selectedTile ? (
            <button
              autoFocus
              disabled={credentialBusy !== null}
              className="button button-secondary"
              type="button"
              onClick={() => {
                model.setCredentialError('')
                model.setCredentialNotice('')
                setLastTarget(selectedTile.target)
                setSelectedIntegration(null)
              }}
            >
              <ArrowLeft size={15} aria-hidden="true" />
              {t('Tất cả tích hợp', 'All integrations')}
            </button>
          ) : (
            <h3>{t('Kết nối API và dịch vụ', 'API and service connections')}</h3>
          )}
          <span className="rounded-full bg-(--primary-light) px-3 py-1 font-semibold text-(--primary)">
            {APP_MODE === 'live' ? t('Trực tiếp', 'Live') : 'Demo'}
          </span>
        </div>
        <button
          className={INT.refresh}
          type="button"
          onClick={() => void load()}
          disabled={loading || credentialBusy !== null}
          aria-label={t('Làm mới trạng thái', 'Refresh status')}
          title={t('Làm mới trạng thái', 'Refresh status')}
        >
          {loading ? (
            <LoaderCircle size={14} className="spin" aria-hidden="true" />
          ) : (
            <RefreshCw size={14} aria-hidden="true" />
          )}
          <span>{loading ? t('Đang tải…', 'Loading…') : t('Làm mới', 'Refresh')}</span>
        </button>
      </div>

      {APP_MODE === 'live' && !canManageIntegrations && (
        <p className={INT.inlineError} role="status">
          {t(
            'Chỉ owner/admin có thể xem và quản lý tích hợp.',
            'Only owners/admins can view and manage integrations.',
          )}
        </p>
      )}
      {providerError && (
        <p className={INT.inlineError} role="alert">
          {providerError}
        </p>
      )}
      {connectionError && (!selectedTile || selectedIntegration === 'channels') && (
        <p className={INT.inlineError} role="alert">
          {connectionError}
        </p>
      )}
      {APP_MODE === 'live' && canManageIntegrations && settingsStatus && !canSaveCredentials && (
        <p className={INT.capabilityNote} role="alert">
          {t(
            'Máy chủ chưa cấu hình INTEGRATION_ENCRYPTION_KEY. Bạn vẫn có thể kiểm tra kết nối, nhưng cần thêm khóa vào .env và khởi động lại API để lưu.',
            'INTEGRATION_ENCRYPTION_KEY is not configured on the server. You can still test connections, but add the key to .env and restart the API before saving.',
          )}
        </p>
      )}
      {credentialError && (
        <p className={INT.inlineError} role="alert">
          {credentialError}
        </p>
      )}
      {credentialNotice && (
        <p className={INT.inlineSuccess} role="status">
          {credentialNotice}
        </p>
      )}

      {selectedIntegration === null ? (
        <div className={INT.catalog} aria-label={t('Danh sách tích hợp', 'Integrations')}>
          {integrationGroups.map((group) => (
            <section className={INT.catalogGroup} key={group}>
              <h4>{group}</h4>
              <div className={INT.tileList}>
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
                      restoreFocus={lastTarget === tile.target}
                      onSelect={() => setSelectedIntegration(tile.target)}
                    />
                  ))}
              </div>
            </section>
          ))}
        </div>
      ) : (
        selectedTile && (
          <div className={INT.detailTitle}>
            <span className={sectionIconClass(selectedTile.tone)} aria-hidden="true">
              {selectedTile.icon}
            </span>
            <h3 className="min-w-0 flex-auto text-[16px]">{selectedTile.title}</h3>
            <span className={`${INT.tileStatus} @max-[480px]:col-start-2`}>
              {selectedTile.status}
            </span>
          </div>
        )
      )}

      {selectedIntegration === 'gemini' && renderIntegrationSettingsSection(model)}

      {(selectedIntegration === 'shopee' ||
        selectedIntegration === 'lazada' ||
        selectedIntegration === 'tiktokshop') && (
        <section className={INT.section}>
          {APP_MODE === 'live' && canManageIntegrations && renderIntegrationMarketplaceGrid(model)}
          {APP_MODE === 'demo' && (
            <p className={INT.capabilityNote}>
              {t(
                'Kết nối sàn thật chỉ hoạt động ở chế độ Live và cần App credentials cùng access token do sàn cấp.',
                'Real marketplace connections are available in Live mode and require provider app credentials and authorization.',
              )}
            </p>
          )}
          {APP_MODE === 'live' && selectedIntegration !== 'tiktokshop' && (
            <p className={INT.capabilityNote}>
              {t(
                'Kiểm tra chỉ xác minh tài khoản. Lưu kết nối không tự đồng bộ đơn hàng hay sản phẩm.',
                'Testing verifies the account. Saving does not start order or product sync.',
              )}
            </p>
          )}
        </section>
      )}

      {selectedIntegration === 'channels' && (
        <section className={INT.section}>
          {connectionNotice && (
            <p className={INT.inlineSuccess} role="status">
              {connectionNotice}
            </p>
          )}
          {!connectionError && !loading && (canManageIntegrations || APP_MODE === 'demo') && (
            <div className={INT.channelGrid}>{channelRows()}</div>
          )}
          <div className={INT.actions}>
            {onManageChannels ? (
              <button className="button button-primary" type="button" onClick={onManageChannels}>
                {t('Quản lý nguồn tin nhắn', 'Manage message sources')}
              </button>
            ) : (
              <Link className="button button-secondary" to="/inbox">
                {t('Mở Hộp thư', 'Open Inbox')}
                <ExternalLink size={14} aria-hidden="true" />
              </Link>
            )}
          </div>
        </section>
      )}

      {selectedIntegration === 'future' && (
        <section className={INT.section}>
          <p>
            {t(
              'Các dịch vụ này chưa hỗ trợ kết nối trực tiếp.',
              'Live connections are not yet available for these services.',
            )}
          </p>
          <div className={INT.futureList}>
            <span>
              <CreditCard size={18} aria-hidden="true" />
              {t('Cổng thanh toán', 'Payment gateways')}
            </span>
            <span>
              <Truck size={18} aria-hidden="true" />
              {t('Đơn vị vận chuyển', 'Shipping carriers')}
            </span>
            <span>
              <Webhook size={18} aria-hidden="true" />
              {t('Webhook và API tùy chỉnh', 'Webhooks and custom APIs')}
            </span>
          </div>
        </section>
      )}

      {!selectedTile && (
        <p className={INT.footnote}>
          <ShieldCheck className="mt-0.5 text-(--primary)" size={15} aria-hidden="true" />
          {t(
            'Khóa API chỉ lưu trên máy chủ. Chỉ chủ sở hữu và quản trị viên được quản lý tích hợp.',
            'API keys stay on the server. Only owners and admins can manage integrations.',
          )}
        </p>
      )}
    </div>
  )
}
