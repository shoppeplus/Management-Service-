import { Bot, ExternalLink, ShieldCheck } from 'lucide-react'
import { Link } from 'react-router-dom'
import { APP_MODE } from '../../../services/inboxService'
import { ProviderState } from '../MarketplaceCredentialForm'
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
    <section className="integration-settings-section">
      <header>
        <span className="integration-section-icon ai">
          <Bot size={17} aria-hidden="true" />
        </span>
        <div>
          <h4>{t('AI và phân tích thị trường', 'AI and market intelligence')}</h4>
          <p>
            {t(
              'Gemini tự tìm kiếm trên web và tạo bản phân tích tóm tắt.',
              'Gemini searches the web and produces a concise analysis.',
            )}
          </p>
        </div>
      </header>
      <div className="integration-provider-grid">
        <div className="integration-provider-row">
          <div>
            <strong>Google Gemini</strong>
            <small>{settingsStatus?.providers.gemini.model ?? 'GEMINI_MODEL'}</small>
          </div>
          <div>
            <ProviderState configured={settingsStatus?.providers.gemini.configured ?? null} />
            <small>{sourceLabel('gemini')}</small>
          </div>
        </div>
      </div>
      <p className="integration-security-note">
        <ShieldCheck size={15} aria-hidden="true" />
        {t(
          'Nhập API key tại đây để kiểm tra và lưu mã hóa phía máy chủ. Khóa không được đọc lại hoặc lưu trong trình duyệt.',
          'Enter API keys here to test and save them encrypted on the server. Keys are never revealed or stored in the browser.',
        )}
      </p>
      {APP_MODE === 'live' && canManageIntegrations && (
        <div className="integration-credential-grid">
          <div className="integration-credential-card">
            <div>
              <strong>Google Gemini</strong>
              <small>{sourceLabel('gemini')}</small>
            </div>
            <label>
              {t('Gemini API key', 'Gemini API key')}
              <input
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
            <label>
              {t('Tên mô hình Gemini', 'Gemini model')}
              <input
                value={drafts.geminiModel}
                onChange={(event) =>
                  setDrafts((current) => ({ ...current, geminiModel: event.target.value }))
                }
                placeholder="gemini-3.8-flash"
              />
            </label>
            <div className="integration-credential-actions">
              <button
                className="button button-secondary"
                type="button"
                disabled={credentialBusy !== null || !drafts.geminiKey.trim()}
                onClick={() => void testCredentials('gemini')}
              >
                {credentialBusy === 'gemini'
                  ? t('Đang kiểm tra…', 'Testing…')
                  : t('Kiểm tra kết nối', 'Test connection')}
              </button>
              <button
                className="button button-primary"
                type="button"
                disabled={credentialBusy !== null || !canSaveGemini}
                onClick={() => void saveCredentials('gemini')}
              >
                {t('Lưu cấu hình', 'Save configuration')}
              </button>
              {settingsStatus?.providers.gemini.source === 'workspace' && (
                <button
                  className="button button-secondary"
                  type="button"
                  disabled={credentialBusy !== null}
                  onClick={() => void removeCredentials('gemini')}
                >
                  {t('Ngắt kết nối', 'Disconnect')}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
      {APP_MODE === 'demo' && (
        <p className="integration-capability-note">
          {t(
            'Chuyển sang Live để nhập và lưu API key thật. Demo không kết nối dịch vụ bên ngoài.',
            'Switch to Live to enter and save real API keys. Demo does not connect to external services.',
          )}
        </p>
      )}
      <div className="integration-actions">
        <span>
          <code>GEMINI_API_KEY</code>
          <code>GEMINI_MODEL</code>
        </span>
        <Link className="button button-secondary" to="/market-intelligence">
          {t('Mở phân tích AI', 'Open AI analysis')}
          <ExternalLink size={14} aria-hidden="true" />
        </Link>
      </div>
    </section>
  )
}
