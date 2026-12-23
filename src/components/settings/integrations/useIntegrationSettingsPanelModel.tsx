import { MessageSquare, Sparkles, Webhook } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { APP_MODE } from '../../../services/inboxService'
import { ChannelIcon } from '../../shared'
import type { IntegrationTone } from '../IntegrationTile'
import { ProviderState } from '../MarketplaceCredentialForm'
import { statusClass } from './classes'
import { useChannelSettings } from './useChannelSettings'
import type { Props } from './integrationFormTypes'
import type { IntegrationTarget } from './integrationFormTypes'

export function useIntegrationSettingsPanelModel({ onManageChannels }: Props) {
  const previous = useChannelSettings({ onManageChannels })
  const { t, selectedIntegration, settingsStatus, loading, connectedCount } = previous
  const [lastTarget, setLastTarget] = useState<IntegrationTarget | null>(null)
  const apps = t('AI và hộp thư', 'AI and inbox')
  const connected = APP_MODE === 'live' && !loading && connectedCount > 0
  const channelStatus = () => {
    if (APP_MODE === 'demo') return t('Mô phỏng', 'Simulated')
    if (!previous.canManageIntegrations) return t('Không có quyền', 'Access restricted')
    if (loading) return t('Đang tải…', 'Loading…')
    if (previous.connectionError) return t('Không tải được', 'Unavailable')
    return t(`${connectedCount} kênh đang kết nối`, `${connectedCount} connected`)
  }

  const integrationTiles: {
    group: string
    target: IntegrationTarget
    title: string
    description: string
    icon: ReactNode
    tone: IntegrationTone
    status: ReactNode
  }[] = [
    {
      group: apps,
      target: 'gemini',
      title: 'Google Gemini',
      description: t(
        'Phân tích thị trường và mô hình AI.',
        'Market research and AI model settings.',
      ),
      icon: <Sparkles size={18} />,
      tone: 'ai',
      status: <ProviderState configured={settingsStatus?.providers.gemini.configured ?? null} />,
    },
    {
      group: t('Sàn thương mại điện tử', 'Marketplaces'),
      target: 'shopee',
      title: 'Shopee',
      description: t('Kết nối tài khoản người bán.', 'Connect a seller account.'),
      icon: <ChannelIcon channel="shopee" size={21} />,
      tone: 'channel-brand-shopee',
      status: <ProviderState configured={settingsStatus?.providers.shopee.configured ?? null} />,
    },
    {
      group: t('Sàn thương mại điện tử', 'Marketplaces'),
      target: 'lazada',
      title: 'Lazada',
      description: t('Kết nối tài khoản người bán.', 'Connect a seller account.'),
      icon: <ChannelIcon channel="lazada" size={22} />,
      tone: 'channel-brand-lazada',
      status: <ProviderState configured={settingsStatus?.providers.lazada.configured ?? null} />,
    },
    {
      group: t('Sàn thương mại điện tử', 'Marketplaces'),
      target: 'tiktokshop',
      title: 'TikTok Shop',
      description: t('Ủy quyền shop và quản lý tài khoản.', 'Authorize shops and manage accounts.'),
      icon: <ChannelIcon channel="tiktok" size={20} />,
      tone: 'channel-brand-tiktok',
      status: (
        <ProviderState configured={settingsStatus?.providers.tiktokshop.configured ?? null} />
      ),
    },
    {
      group: apps,
      target: 'channels',
      title: t('Nguồn tin nhắn', 'Message sources'),
      description: t(
        'Theo dõi các kênh và tài khoản đã kết nối.',
        'Review connected channels and accounts.',
      ),
      icon: <MessageSquare size={18} />,
      tone: 'messaging',
      status: (
        <span className={statusClass(connected ? 'ready' : 'unknown')}>{channelStatus()}</span>
      ),
    },
    {
      group: t('Dịch vụ khác', 'Other services'),
      target: 'future',
      title: t('Thanh toán, vận chuyển và API ngoài', 'Payments, shipping, and external APIs'),
      description: t('Xem các dịch vụ dự kiến hỗ trợ.', 'Preview upcoming services.'),
      icon: <Webhook size={18} />,
      tone: 'other',
      status: <span className={statusClass('planned')}>{t('Sắp ra mắt', 'Planned')}</span>,
    },
  ]
  const selectedTile = integrationTiles.find((tile) => tile.target === selectedIntegration)
  const integrationGroups = [...new Set(integrationTiles.map((tile) => tile.group))]
  return {
    ...previous,
    onManageChannels,
    integrationTiles,
    selectedTile,
    integrationGroups,
    lastTarget,
    setLastTarget,
  }
}
export type IntegrationSettingsPanelViewState = ReturnType<typeof useIntegrationSettingsPanelModel>
