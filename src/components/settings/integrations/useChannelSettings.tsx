import { CHANNELS } from '../../../lib/inbox'
import type { Channel } from '../../../types/inbox'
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
  const canSaveGemini =
    canSaveCredentials &&
    Boolean(drafts.geminiModel.trim()) &&
    Boolean(drafts.geminiKey.trim() || settingsStatus?.providers.gemini.source === 'workspace')
  const sourceLabel = (provider: IntegrationProvider) =>
    settingsStatus?.providers[provider].source === 'workspace'
      ? t('Cấu hình của doanh nghiệp', 'Workspace configuration')
      : t('Cấu hình máy chủ', 'Server configuration')

  const connectionFor = (channel: Channel) => connections.find((item) => item.channel === channel)
  const channelRow = (channel: Channel) => {
    const info = CHANNELS.find((item) => item.id === channel)!
    const connection = connectionFor(channel)
    return (
      <div className="integration-channel-row" key={channel}>
        <span className="integration-channel-name">{info.label}</span>
        <ChannelStatus connection={connection} />
        {connection?.accountName && <small>{connection.accountName}</small>}
      </div>
    )
  }
  const connectedCount = connections.filter((item) => item.status === 'connected').length
  return {
    ...previous,
    onManageChannels,
    updateTikTokShopCategories,
    canSaveCredentials,
    canSaveGemini,
    sourceLabel,
    channelRow,
    connectedCount,
  }
}
