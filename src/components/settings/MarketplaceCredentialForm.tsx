import { AlertTriangle, CheckCircle2, CircleHelp } from 'lucide-react'
import { useI18n } from '../../i18n'
import { APP_MODE } from '../../services/inboxService'
import type { Channel, ChannelConnection } from '../../types/inbox'
import type {
  IntegrationProvider,
  IntegrationSettingsStatus,
} from '../../services/integrationSettings'

export type MarketplaceProvider = 'shopee' | 'lazada' | 'tiktokshop'
export type MarketplaceDraft = Record<string, string>
export type CredentialField = {
  name: string
  label: string
  secret?: boolean
  optional?: boolean
  options?: { value: string; label: string }[]
}

export function ProviderState({ configured }: { configured: boolean | null }) {
  const { t } = useI18n()
  if (configured === null)
    return (
      <span className="integration-status is-unknown">
        <CircleHelp size={13} aria-hidden="true" />
        {t('Chưa kiểm tra', 'Not checked')}
      </span>
    )
  return (
    <span className={`integration-status ${configured ? 'is-ready' : 'is-missing'}`}>
      {configured ? (
        <CheckCircle2 size={13} aria-hidden="true" />
      ) : (
        <AlertTriangle size={13} aria-hidden="true" />
      )}
      {configured ? t('Đã cấu hình', 'Configured') : t('Chưa cấu hình', 'Not configured')}
    </span>
  )
}

export function ChannelStatus({
  channel,
  connection,
}: {
  channel: Channel
  connection?: ChannelConnection
}) {
  const { t } = useI18n()
  if (APP_MODE === 'demo')
    return (
      <span className="integration-status is-demo">{t('Mô phỏng Demo', 'Demo simulation')}</span>
    )
  if (!connection) {
    return (
      <span
        className={`integration-status ${channel === 'telegram' ? 'is-missing' : 'is-planned'}`}
      >
        {channel === 'telegram'
          ? t('Chưa kết nối', 'Not connected')
          : t('Chưa có connector', 'Connector not implemented')}
      </span>
    )
  }
  const statusLabels: Record<ChannelConnection['status'], string> = {
    demo: t('Mô phỏng Demo', 'Demo simulation'),
    connected: t('Đã kết nối', 'Connected'),
    disconnected: t('Chưa kết nối', 'Not connected'),
    expired: t('Cần cấp quyền lại', 'Authorization expired'),
    error: t('Có lỗi', 'Error'),
    unavailable: t('Chưa hỗ trợ', 'Unavailable'),
  }
  const statusClass =
    connection.status === 'connected'
      ? 'is-ready'
      : connection.status === 'error' || connection.status === 'expired'
        ? 'is-missing'
        : connection.status === 'unavailable'
          ? 'is-planned'
          : 'is-unknown'
  return (
    <span className={`integration-status ${statusClass}`}>{statusLabels[connection.status]}</span>
  )
}

export function MarketplaceCredentialForm({
  provider,
  title,
  status,
  fields,
  values,
  busy,
  canSave,
  canAuthorize,
  oauthOnly = false,
  ready,
  onChange,
  onTest,
  onSave,
  onAuthorize,
  onRemove,
}: {
  provider: MarketplaceProvider
  title: string
  status: IntegrationSettingsStatus['providers'][MarketplaceProvider] | null
  fields: CredentialField[]
  values: MarketplaceDraft
  busy: IntegrationProvider | null
  canSave: boolean
  canAuthorize?: boolean
  oauthOnly?: boolean
  ready: boolean
  onChange: (name: string, value: string) => void
  onTest: () => void
  onSave: () => void
  onAuthorize?: () => void
  onRemove?: () => void
}) {
  const { t } = useI18n()
  return (
    <div className="integration-credential-card">
      <div className="integration-marketplace-heading">
        <div>
          <strong>{title}</strong>
          <small>
            {status?.source === 'workspace'
              ? t('Cấu hình doanh nghiệp', 'Workspace credentials')
              : t('Chưa lưu thông tin riêng', 'No workspace credentials')}
          </small>
          {status?.accountName && <small>{status.accountName}</small>}
        </div>
        <ProviderState configured={status?.configured ?? null} />
      </div>
      {fields.map((field) => (
        <label key={field.name}>
          {field.label}
          {field.options ? (
            <select
              value={values[field.name] ?? field.options[0].value}
              onChange={(event) => onChange(field.name, event.target.value)}
            >
              {field.options.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          ) : (
            <input
              type={field.secret ? 'password' : 'text'}
              autoComplete="new-password"
              value={values[field.name] ?? ''}
              onChange={(event) => onChange(field.name, event.target.value)}
              placeholder={
                field.optional
                  ? t('Không bắt buộc', 'Optional')
                  : status?.configured
                    ? t('Đã có cấu hình · nhập để thay thế', 'Configured · enter to replace')
                    : t(
                        'Nhập từ cổng nhà phát triển của sàn',
                        'Enter from the marketplace developer portal',
                      )
              }
            />
          )}
        </label>
      ))}
      <div className="integration-credential-actions">
        {onAuthorize && (
          <button
            className="button button-secondary"
            type="button"
            aria-label={t(`Kết nối ${title} qua OAuth`, `Authorize ${title} with OAuth`)}
            disabled={busy !== null || !canAuthorize}
            onClick={onAuthorize}
          >
            {t('Ủy quyền qua TikTok', 'Authorize with TikTok')}
          </button>
        )}
        {!oauthOnly && (
          <>
            <button
              className="button button-secondary"
              type="button"
              aria-label={t(`Kiểm tra kết nối ${title}`, `Test ${title} connection`)}
              disabled={busy !== null || !ready}
              onClick={onTest}
            >
              {busy === provider
                ? t('Đang kiểm tra…', 'Testing…')
                : t('Kiểm tra kết nối', 'Test connection')}
            </button>
            <button
              className="button button-primary"
              type="button"
              aria-label={t(`Lưu kết nối ${title}`, `Save ${title} connection`)}
              disabled={busy !== null || !canSave || !ready}
              onClick={onSave}
            >
              {t('Kiểm tra và lưu', 'Verify and save')}
            </button>
          </>
        )}
        {status?.source === 'workspace' && onRemove && (
          <button
            className="button button-secondary"
            type="button"
            disabled={busy !== null}
            onClick={onRemove}
          >
            {t('Ngắt kết nối', 'Disconnect')}
          </button>
        )}
      </div>
    </div>
  )
}
