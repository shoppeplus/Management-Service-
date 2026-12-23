import { ExternalLink, ShieldCheck } from 'lucide-react'
import { Link } from 'react-router-dom'
import { APP_MODE } from '../../../services/inboxService'
import { INT } from './classes'
import { DisconnectButton } from './DisconnectButton'
import type { IntegrationSettingsPanelViewState } from './useIntegrationSettingsPanelModel'

export function renderIntegrationSettingsSection(model: IntegrationSettingsPanelViewState) {
  const {
    t,
    canManageIntegrations,
    settingsStatus,
    credentialBusy,
    drafts,
    setDrafts,
    testCredentials,
    saveCredentials,
    removeCredentials,
    canSaveGemini,
    sourceLabel,
  } = model
  return (
    <section className={INT.section}>
      {settingsStatus?.providers.gemini.configured && (
        <p className="flex flex-wrap items-center justify-between gap-2">
          {sourceLabel('gemini')}
          <strong>{settingsStatus.providers.gemini.model}</strong>
        </p>
      )}
      <p className={INT.securityNote}>
        <ShieldCheck size={15} aria-hidden="true" />
        {t(
          'Khóa được mã hóa trên máy chủ và không hiển thị lại sau khi lưu.',
          'Enter API keys here to test and save them encrypted on the server. Keys are never revealed or stored in the browser.',
        )}
      </p>
      {APP_MODE === 'live' && canManageIntegrations && (
        <div className={INT.credentialGrid}>
          <div className={INT.credentialCard}>
            <div className={INT.credentialHeading}>
              <strong>{t('Cấu hình mô hình', 'Model settings')}</strong>
              <small>
                {settingsStatus?.providers.gemini.source === 'workspace'
                  ? t(
                      'Để trống khóa nếu chỉ đổi mô hình.',
                      'Leave the key blank to update only the model.',
                    )
                  : t(
                      'Nhập khóa API để kiểm tra hoặc lưu cấu hình mới.',
                      'Enter an API key to test or save new settings.',
                    )}
              </small>
            </div>
            <label className={INT.fieldLabel}>
              {t('Gemini API key', 'Gemini API key')}
              <input
                className={INT.fieldInput}
                disabled={credentialBusy !== null}
                type="password"
                autoComplete="new-password"
                value={drafts.geminiKey}
                onChange={(event) =>
                  setDrafts((current) => ({ ...current, geminiKey: event.target.value }))
                }
                placeholder={
                  settingsStatus?.providers.gemini.configured
                    ? t('Đã có khóa · nhập để thay thế', 'Configured · enter to replace')
                    : 'AIza…'
                }
              />
            </label>
            <label className={INT.fieldLabel}>
              {t('Tên mô hình Gemini', 'Gemini model')}
              <input
                className={INT.fieldInput}
                disabled={credentialBusy !== null}
                value={drafts.geminiModel}
                onChange={(event) =>
                  setDrafts((current) => ({ ...current, geminiModel: event.target.value }))
                }
                placeholder="gemini-3.8-flash"
              />
            </label>
            <div className={INT.credentialActions}>
              <button
                className="button button-secondary"
                type="button"
                disabled={
                  credentialBusy !== null || !drafts.geminiKey.trim() || !drafts.geminiModel.trim()
                }
                onClick={() => void testCredentials('gemini')}
              >
                {credentialBusy === 'test'
                  ? t('Đang kiểm tra…', 'Testing…')
                  : t('Kiểm tra kết nối', 'Test connection')}
              </button>
              <button
                className="button button-primary"
                type="button"
                disabled={credentialBusy !== null || !canSaveGemini}
                onClick={() => void saveCredentials('gemini')}
              >
                {credentialBusy === 'save'
                  ? t('Đang lưu…', 'Saving…')
                  : t('Lưu cấu hình', 'Save configuration')}
              </button>
              {settingsStatus?.providers.gemini.source === 'workspace' && (
                <DisconnectButton
                  name="Google Gemini"
                  disabled={credentialBusy !== null}
                  onConfirm={() => void removeCredentials('gemini')}
                />
              )}
            </div>
          </div>
        </div>
      )}
      {APP_MODE === 'demo' && (
        <p className={INT.capabilityNote}>
          {t(
            'Chuyển sang Live để nhập và lưu API key thật. Demo không kết nối dịch vụ bên ngoài.',
            'Switch to Live to enter and save real API keys. Demo does not connect to external services.',
          )}
        </p>
      )}
      <div className={INT.actions}>
        <details>
          <summary className="cursor-pointer text-(--secondary-text)">
            {t('Biến môi trường', 'Environment variables')}
          </summary>
          <code>GEMINI_API_KEY</code>
          <code>GEMINI_MODEL</code>
        </details>
        <Link className="button button-secondary" to="/market-intelligence">
          {t('Mở phân tích AI', 'Open AI analysis')}
          <ExternalLink size={14} aria-hidden="true" />
        </Link>
      </div>
    </section>
  )
}
