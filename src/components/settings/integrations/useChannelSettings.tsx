import { RefreshCw } from 'lucide-react'
import { CHANNELS, formatDate, formatTime } from '../../../lib/inbox'
import type { Channel, ChannelConnection } from '../../../types/inbox'
import { inboxService } from '../../../services/inboxService'
import {
  integrationSettingsService,
  type IntegrationProvider,
  type TikTokShopAccount,
} from '../../../services/integrationSettings'
import { ChannelStatus } from '../MarketplaceCredentialForm'
import { useCredentialActions } from './useCredentialActions'
import type { Props } from './integrationFormTypes'
import { errorMessage } from './errorMessage'

export function useChannelSettings({ onManageChannels }: Props) {
  const previous = useCredentialActions({ onManageChannels })
  const {
    t,
    locale,
    settingsStatus,
    connections,
    setConnections,
    setTikTokShopAccounts,
    setConnectionError,
    setConnectionNotice,
    telegramSyncBusy,
    setTelegramSyncBusy,
    setCredentialBusy,
    setCredentialError,
    setCredentialNotice,
    drafts,
  } = previous

  const updateTikTokShopCategories = async (
    account: TikTokShopAccount,
    category: string,
    checked: boolean,
  ) => {
    const categories = account.categories ?? []
    const nextCategories = checked
      ? [...categories, category]
      : categories.filter((item) => item !== category)
    setTikTokShopAccounts((current) =>
      current.map((item) =>
        item.shopId === account.shopId ? { ...item, categories: nextCategories } : item,
      ),
    )
    setCredentialBusy('tiktokshop')
    setCredentialError('')
    setCredentialNotice('')
    try {
      const updated = await integrationSettingsService.setTikTokShopCategories(
        account.shopId,
        nextCategories,
      )
      setTikTokShopAccounts((current) =>
        current.map((item) =>
          item.shopId === account.shopId ? { ...item, categories: updated.categories } : item,
        ),
      )
      setCredentialNotice(
        t(
          `Đã cập nhật danh mục cho ${account.accountName}.`,
          `Categories updated for ${account.accountName}.`,
        ),
      )
    } catch (cause) {
      setTikTokShopAccounts((current) =>
        current.map((item) => (item.shopId === account.shopId ? { ...item, categories } : item)),
      )
      setCredentialError(
        errorMessage(
          cause,
          t(
            'Không cập nhật được danh mục TikTok Shop.',
            'Unable to update TikTok Shop categories.',
          ),
        ),
      )
    } finally {
      setCredentialBusy(null)
    }
  }

  const canSaveCredentials = Boolean(settingsStatus?.canSaveCredentials)
  const telegramWorkspaceTokenLocked = Boolean(
    settingsStatus?.providers.telegram.configured &&
    settingsStatus.providers.telegram.source === 'workspace',
  )
  const canSaveGemini =
    canSaveCredentials &&
    Boolean(drafts.geminiModel.trim()) &&
    Boolean(drafts.geminiKey.trim() || settingsStatus?.providers.gemini.source === 'workspace')
  const sourceLabel = (provider: IntegrationProvider) =>
    settingsStatus?.providers[provider].source === 'workspace'
      ? t('Cấu hình của doanh nghiệp', 'Workspace configuration')
      : t('Cấu hình máy chủ', 'Server configuration')

  const syncTelegram = async (connection: ChannelConnection) => {
    setTelegramSyncBusy(true)
    setConnectionError('')
    setConnectionNotice('')
    try {
      const result = await inboxService.syncConnection(connection.id, crypto.randomUUID())
      setConnections((current) =>
        current.map((item) => (item.id === connection.id ? result.connection : item)),
      )
      setConnectionNotice(
        t(
          `Đã đồng bộ ${result.importedMessages} tin nhắn Telegram.`,
          `Synced ${result.importedMessages} Telegram messages.`,
        ),
      )
    } catch (cause) {
      setConnectionError(
        errorMessage(
          cause,
          t('Không đồng bộ được tin nhắn Telegram.', 'Unable to sync Telegram messages.'),
        ),
      )
    } finally {
      setTelegramSyncBusy(false)
    }
  }

  const connectionFor = (channel: Channel) => connections.find((item) => item.channel === channel)
  const channelRow = (channel: Channel) => {
    const info = CHANNELS.find((item) => item.id === channel)!
    const connection = connectionFor(channel)
    return (
      <div className="integration-channel-row" key={channel}>
        <span className="integration-channel-name">{info.label}</span>
        <ChannelStatus channel={channel} connection={connection} />
        {connection?.accountName && <small>{connection.accountName}</small>}
        {channel === 'telegram' && connection && (
          <small className="integration-channel-sync-meta">
            {connection.lastSyncedAt
              ? `${t('Lần đồng bộ cuối', 'Last sync')}: ${formatDate(connection.lastSyncedAt, locale)} ${formatTime(connection.lastSyncedAt, locale)}`
              : t('Chưa đồng bộ tin nhắn', 'No messages synced yet')}
          </small>
        )}
        {channel === 'telegram' && connection?.status === 'connected' && (
          <button
            className="button button-secondary integration-channel-sync"
            type="button"
            disabled={telegramSyncBusy}
            onClick={() => void syncTelegram(connection)}
          >
            <RefreshCw size={13} className={telegramSyncBusy ? 'spin' : ''} />
            {telegramSyncBusy
              ? t('Đang đồng bộ…', 'Syncing…')
              : t('Đồng bộ tin nhắn', 'Sync messages')}
          </button>
        )}
      </div>
    )
  }
  const connectedCount = connections.filter((item) => item.status === 'connected').length
  return {
    ...previous,
    onManageChannels,
    updateTikTokShopCategories,
    canSaveCredentials,
    telegramWorkspaceTokenLocked,
    canSaveGemini,
    sourceLabel,
    channelRow,
    connectedCount,
  }
}
