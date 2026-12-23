import { APP_MODE } from '../../../services/inboxService'
import { ChannelIcon } from '../../shared'
import { CHANNELS, MARKETPLACE_CHANNELS } from '../../../lib/inbox'
import {
  integrationSettingsService,
  type IntegrationProvider,
  type TikTokShopAccount,
} from '../../../services/integrationSettings'
import { ChannelStatus } from '../MarketplaceCredentialForm'
import { INT, statusClass } from './classes'
import { useCredentialActions } from './useCredentialActions'
import type { Props } from './integrationFormTypes'
import { errorMessage } from './errorMessage'

export function useChannelSettings({ onManageChannels }: Props) {
  const previous = useCredentialActions({ onManageChannels })
  const {
    t,
    settingsStatus,
    connections,
    setTikTokShopAccounts,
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
    setCredentialBusy('categories')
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
  const canSaveGemini =
    canSaveCredentials &&
    Boolean(drafts.geminiModel.trim()) &&
    Boolean(drafts.geminiKey.trim() || settingsStatus?.providers.gemini.source === 'workspace')
  const sourceLabel = (provider: IntegrationProvider) =>
    settingsStatus?.providers[provider].source === 'workspace'
      ? t('Cấu hình của doanh nghiệp', 'Workspace configuration')
      : t('Cấu hình máy chủ', 'Server configuration')

  const channelRows = () => {
    const available = new Set(connections.map((item) => item.channel))
    available.add('messenger')
    const ordered = [...CHANNELS].sort(
      (a, b) => Number(available.has(b.id)) - Number(available.has(a.id)),
    )
    return ordered.flatMap((info) => {
      const channel = info.id
      const accounts = connections.filter((item) => item.channel === channel)
      if (!accounts.length && MARKETPLACE_CHANNELS.includes(channel)) return []
      return (accounts.length ? accounts : [undefined]).map((connection) => (
        <div className={INT.channelRow} key={connection?.id ?? channel}>
          <span className="flex min-w-0 items-center gap-3">
            <ChannelIcon channel={channel} size={18} />
            <span className="grid">
              <strong>{info.label}</strong>
              {connection?.accountName && <small>{connection.accountName}</small>}
            </span>
          </span>
          <span className={INT.tileStatus}>
            {!connection && channel === 'messenger' && APP_MODE === 'live' ? (
              <span className={statusClass('unknown')}>{t('Chưa kết nối', 'Not connected')}</span>
            ) : (
              <ChannelStatus connection={connection} />
            )}
          </span>
        </div>
      ))
    })
  }
  const connectedCount = connections.filter((item) => item.status === 'connected').length
  return {
    ...previous,
    onManageChannels,
    updateTikTokShopCategories,
    canSaveCredentials,
    canSaveGemini,
    sourceLabel,
    channelRows,
    connectedCount,
  }
}
