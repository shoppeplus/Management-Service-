import { Link2, ShoppingBag, Users } from 'lucide-react'
import { MARKETPLACE_CHANNELS, SOCIAL_CHANNELS } from '../../../lib/inbox'
import { listPublicTikTokShops, removeTikTokShopAccount } from '../../../lib/tiktokShops'
import { inboxService } from '../../../services/inboxService'
import type { Channel, ChannelConnection } from '../../../types/inbox'
import { useShopAdvertising } from './useShopAdvertising'
import type { Props } from './Props'

export function useChannelConnectionsModel({
  mode,
  onClose,
  onOpenIntegrations,
  onSynced,
  onNotify,
}: Props) {
  const previous = useShopAdvertising({
    mode,
    onClose,
    onOpenIntegrations,
    onSynced,
    onNotify,
  })
  const {
    t,
    setConnections,
    setError,
    setBusy,
    lock,
    requests,
    setEmbeddedShops,
    adAccountList,
    adSearchQuery,
  } = previous

  const sync = async (connection: ChannelConnection) => {
    if (lock.current) return
    lock.current = true
    setBusy(connection.id)
    setError('')
    const requestId = requests.current.get(connection.id) ?? crypto.randomUUID()
    requests.current.set(connection.id, requestId)
    try {
      const result = await inboxService.syncConnection(connection.id, requestId)
      setConnections((previous) =>
        previous.map((item) => (item.id === connection.id ? result.connection : item)),
      )
      onSynced(result.inbox)
      requests.current.delete(connection.id)
      onNotify(
        mode === 'demo'
          ? t(
              `Đã nhập ${result.importedMessages} tin nhắn mẫu.`,
              `Imported ${result.importedMessages} sample messages.`,
            )
          : t(
              `Đã đồng bộ ${result.importedMessages} tin nhắn.`,
              `Synced ${result.importedMessages} messages.`,
            ),
      )
    } catch (cause) {
      const message =
        cause instanceof Error
          ? cause.message
          : t('Đồng bộ thất bại. Hãy thử lại.', 'Sync failed. Please retry.')
      setError(message)
      onNotify(message, 'error')
    } finally {
      lock.current = false
      setBusy(null)
    }
  }

  const connect = async (channel: Channel) => {
    if (lock.current) return
    lock.current = true
    setBusy(channel)
    setError('')
    try {
      window.location.assign(await inboxService.beginChannelConnection(channel))
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : t('Không thể liên kết tài khoản.', 'Unable to connect account.'),
      )
    } finally {
      lock.current = false
      setBusy(null)
    }
  }

  const handleRemoveTikTokShop = (shopId: string) => {
    const updated = removeTikTokShopAccount(shopId)
    setEmbeddedShops(listPublicTikTokShops(updated))
    onNotify(t(`Đã gỡ kết nối ${shopId}.`, `Disconnected ${shopId}.`))
  }

  const statuses: Record<ChannelConnection['status'], string> = {
    demo: t('Mô phỏng', 'Demo'),
    connected: t('Đã kết nối', 'Connected'),
    disconnected: t('Chưa kết nối', 'Disconnected'),
    expired: t('Cần cấp quyền lại', 'Authorization expired'),
    error: t('Kết nối lỗi', 'Connection error'),
    unavailable: t('Chưa hỗ trợ nhắn tin', 'Messaging unavailable'),
  }
  const groups = [
    {
      name: t('Sàn thương mại điện tử', 'Marketplaces'),
      icon: ShoppingBag,
      channels: MARKETPLACE_CHANNELS,
    },
    { name: t('Mạng xã hội', 'Social channels'), icon: Users, channels: SOCIAL_CHANNELS },
    {
      name: t('Kênh khác', 'Other channels'),
      icon: Link2,
      channels: ['livechat', 'email'] as Channel[],
    },
  ]

  const filteredAdAccounts = adAccountList.filter(
    (item) =>
      item.id.toLowerCase().includes(adSearchQuery.toLowerCase()) ||
      item.name.toLowerCase().includes(adSearchQuery.toLowerCase()),
  )
  return {
    ...previous,
    mode,
    onClose,
    onOpenIntegrations,
    sync,
    connect,
    handleRemoveTikTokShop,
    statuses,
    groups,
    filteredAdAccounts,
  }
}
export type ChannelConnectionsViewState = ReturnType<typeof useChannelConnectionsModel> & {
  businessTabLabel: string
  shopTabLabel: string
}
