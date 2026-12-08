import { APP_MODE } from '../../../services/inboxService'
import type { IntegrationSettingsPanelViewState } from './useIntegrationSettingsPanelModel'

export function renderIntegrationTelegramLayout(model: IntegrationSettingsPanelViewState) {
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
    canSaveCredentials,
    telegramWorkspaceTokenLocked,
    channelRow,
  } = model
  return (
    <div className="integration-telegram-layout">
      {APP_MODE === 'live' && canManageIntegrations && (
        <div className="integration-credential-card integration-telegram-card">
          <label>
            {t('Telegram bot token', 'Telegram bot token')}
            <input
              type="password"
              autoComplete="new-password"
              value={drafts.telegramToken}
              disabled={credentialBusy !== null || telegramWorkspaceTokenLocked}
              onChange={(event) =>
                setDrafts((current) => ({ ...current, telegramToken: event.target.value }))
              }
              placeholder={
                telegramWorkspaceTokenLocked
                  ? t(
                      'Token đã lưu · ngắt kết nối để thay thế',
                      'Token saved · disconnect to replace',
                    )
                  : settingsStatus?.providers.telegram.configured
                    ? t(
                        'Đã cấu hình máy chủ · nhập để ghi đè',
                        'Server configured · enter to override',
                      )
                    : t('Nhập bot token từ BotFather', 'Enter bot token from BotFather')
              }
            />
          </label>
          <div className="integration-credential-actions">
            <button
              className="button button-secondary"
              type="button"
              disabled={credentialBusy !== null || !drafts.telegramToken.trim()}
              onClick={() => void testCredentials('telegram')}
            >
              {credentialBusy === 'telegram'
                ? t('Đang kiểm tra…', 'Testing…')
                : t('Kiểm tra bot', 'Test bot')}
            </button>
            <button
              className="button button-primary"
              type="button"
              disabled={
                credentialBusy !== null || !canSaveCredentials || !drafts.telegramToken.trim()
              }
              onClick={() => void saveCredentials('telegram')}
            >
              {t('Lưu cấu hình', 'Save configuration')}
            </button>
            {settingsStatus?.providers.telegram.source === 'workspace' && (
              <button
                className="button button-secondary"
                type="button"
                disabled={credentialBusy !== null}
                onClick={() => void removeCredentials('telegram')}
              >
                {t('Ngắt kết nối', 'Disconnect')}
              </button>
            )}
          </div>
        </div>
      )}
      <div className="integration-channel-grid is-single-channel">{channelRow('telegram')}</div>
    </div>
  )
}
