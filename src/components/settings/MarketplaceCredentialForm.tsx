import { AlertTriangle, CheckCircle2, CircleHelp } from 'lucide-react'
import { useI18n } from '../../i18n'
import { APP_MODE } from '../../services/inboxService'
import type { ChannelConnection } from '../../types/inbox'
import type { IntegrationSettingsStatus } from '../../services/integrationSettings'
import type { CredentialAction } from './integrations/integrationFormTypes'
import { INT, statusClass } from './integrations/classes'
import { DisconnectButton } from './integrations/DisconnectButton'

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
      <span className={statusClass('unknown')}>
        <CircleHelp size={13} aria-hidden="true" />
        {t('Chưa kiểm tra', 'Not checked')}
      </span>
    )
  return (
    <span className={statusClass(configured ? 'ready' : 'missing')}>
      {configured ? (
        <CheckCircle2 size={13} aria-hidden="true" />
      ) : (
        <AlertTriangle size={13} aria-hidden="true" />
      )}
      {configured ? t('Đã cấu hình', 'Configured') : t('Chưa cấu hình', 'Not configured')}
    </span>
  )
}

export function ChannelStatus({ connection }: { connection?: ChannelConnection }) {
  const { t } = useI18n()
  if (APP_MODE === 'demo')
    return <span className={statusClass('demo')}>{t('Mô phỏng Demo', 'Demo simulation')}</span>
  if (!connection) {
    return (
      <span className={statusClass('planned')}>
        {t('Chưa hỗ trợ', 'Connector not implemented')}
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
  const tone =
    connection.status === 'connected'
      ? 'ready'
      : connection.status === 'error' || connection.status === 'expired'
        ? 'missing'
        : connection.status === 'unavailable'
          ? 'planned'
          : 'unknown'
  return <span className={statusClass(tone)}>{statusLabels[connection.status]}</span>
}

export function MarketplaceCredentialForm({
  title,
  status,
  fields,
  values,
  busy,
  canSave,
  ready,
  onChange,
  onTest,
  onSave,
  onRemove,
}: {
  title: string
  status: IntegrationSettingsStatus['providers'][MarketplaceProvider] | null
  fields: CredentialField[]
  values: MarketplaceDraft
  busy: CredentialAction | null
  canSave: boolean
  ready: boolean
  onChange: (name: string, value: string) => void
  onTest: () => void
  onSave: () => void
  onRemove?: () => void
}) {
  const { t } = useI18n()
  return (
    <div className={INT.credentialCard}>
      <div className={INT.marketplaceHeading}>
        <div>
          <strong>{t('Thông tin truy cập', 'Access credentials')}</strong>
          {status?.accountName && <small>{status.accountName}</small>}
          <small>
            {status?.configured
              ? t(
                  'Nhập lại đầy đủ thông tin để thay thế cấu hình hiện tại.',
                  'Enter all required fields to replace the current configuration.',
                )
              : t(
                  `Dùng thông tin do ${title} cấp. Các trường có dấu * là bắt buộc.`,
                  `Use credentials from ${title}. Fields marked * are required.`,
                )}
          </small>
        </div>
      </div>
      {fields.map((field) => (
        <label className={INT.fieldLabel} key={field.name}>
          <span
            className={field.optional ? '' : "after:ml-1 after:text-rose-700 after:content-['*']"}
          >
            {field.label}
          </span>
          {field.options ? (
            <select
              className={INT.fieldInput}
              disabled={busy !== null}
              required={!field.optional}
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
              className={INT.fieldInput}
              disabled={busy !== null}
              required={!field.optional}
              spellCheck={false}
              type={field.secret ? 'password' : 'text'}
              autoComplete="new-password"
              value={values[field.name] ?? ''}
              onChange={(event) => onChange(field.name, event.target.value)}
              placeholder={
                field.optional ? t('Không bắt buộc', 'Optional') : t('Nhập giá trị', 'Enter value')
              }
            />
          )}
        </label>
      ))}
      <div className={INT.credentialActions}>
        <button
          className="button button-secondary"
          type="button"
          aria-label={t(`Kiểm tra kết nối ${title}`, `Test ${title} connection`)}
          disabled={busy !== null || !ready}
          onClick={onTest}
        >
          {busy === 'test'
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
          {busy === 'save' ? t('Đang lưu…', 'Saving…') : t('Kiểm tra và lưu', 'Verify and save')}
        </button>
        {status?.source === 'workspace' && onRemove && (
          <DisconnectButton
            name={status.accountName || title}
            disabled={busy !== null}
            onConfirm={onRemove}
          />
        )}
      </div>
    </div>
  )
}
