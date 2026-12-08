import { Bot, MessageSquare, ShoppingBag, Webhook } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { ProviderState } from '../MarketplaceCredentialForm'
import { useChannelSettings } from './useChannelSettings'
import type { Props } from './integrationFormTypes'
import type { IntegrationTarget } from './integrationFormTypes'

export function useIntegrationSettingsPanelModel({ onManageChannels }: Props) {
  const previous = useChannelSettings({ onManageChannels })
  const { t, selectedIntegration, settingsStatus, loading, connectedCount } = previous

  const integrationTiles: {
    group: string
    target: IntegrationTarget
    title: string
    description: string
    icon: LucideIcon
    tone: 'ai' | 'marketplace' | 'messaging' | 'other'
    status: ReactNode
  }[] = [
    {
      group: t('AI và phân tích', 'AI and analysis'),
      target: 'gemini',
      title: 'Google Gemini',
      description: t(
        'Phân tích thị trường và mô hình AI.',
        'Market research and AI model settings.',
      ),
      icon: Bot,
      tone: 'ai',
      status: <ProviderState configured={settingsStatus?.providers.gemini.configured ?? null} />,
    },
    {
      group: t('Sàn thương mại điện tử', 'Marketplaces'),
      target: 'shopee',
      title: 'Shopee',
      description: t('Kết nối tài khoản người bán Shopee.', 'Connect a Shopee seller account.'),
      icon: ShoppingBag,
      tone: 'marketplace',
      status: <ProviderState configured={settingsStatus?.providers.shopee.configured ?? null} />,
    },
    {
      group: t('Sàn thương mại điện tử', 'Marketplaces'),
      target: 'lazada',
      title: 'Lazada',
      description: t('Kết nối tài khoản người bán Lazada.', 'Connect a Lazada seller account.'),
      icon: ShoppingBag,
      tone: 'marketplace',
      status: <ProviderState configured={settingsStatus?.providers.lazada.configured ?? null} />,
    },
    {
      group: t('Sàn thương mại điện tử', 'Marketplaces'),
      target: 'tiktokshop',
      title: 'TikTok Shop',
      description: t('Ủy quyền shop và quản lý tài khoản.', 'Authorize shops and manage accounts.'),
      icon: ShoppingBag,
      tone: 'marketplace',
      status: (
        <ProviderState configured={settingsStatus?.providers.tiktokshop.configured ?? null} />
      ),
    },
    {
      group: t('Mạng xã hội và hộp thư', 'Social and messaging'),
      target: 'telegram',
      title: 'Telegram Bot API',
      description: t('Cấu hình bot và đồng bộ tin nhắn.', 'Configure the bot and sync messages.'),
      icon: MessageSquare,
      tone: 'messaging',
      status: <ProviderState configured={settingsStatus?.providers.telegram.configured ?? null} />,
    },
    {
      group: t('Mạng xã hội và hộp thư', 'Social and messaging'),
      target: 'channels',
      title: t('Nguồn tin nhắn', 'Message sources'),
      description: t(
        'Theo dõi các kênh và tài khoản đã kết nối.',
        'Review connected channels and accounts.',
      ),
      icon: MessageSquare,
      tone: 'messaging',
      status: (
        <span className={`integration-status ${connectedCount > 0 ? 'is-ready' : 'is-unknown'}`}>
          {loading ? '…' : t(`${connectedCount} kênh đang kết nối`, `${connectedCount} connected`)}
        </span>
      ),
    },
    {
      group: t('Dịch vụ khác', 'Other services'),
      target: 'future',
      title: t('Thanh toán, vận chuyển và API ngoài', 'Payments, shipping, and external APIs'),
      description: t(
        'Các connector đang chờ triển khai.',
        'Connectors planned for a later release.',
      ),
      icon: Webhook,
      tone: 'other',
      status: <span className="integration-status is-planned">{t('Sắp ra mắt', 'Planned')}</span>,
    },
  ]
  const selectedTile = integrationTiles.find((tile) => tile.target === selectedIntegration)
  const integrationGroups = [...new Set(integrationTiles.map((tile) => tile.group))]
  return { ...previous, onManageChannels, integrationTiles, selectedTile, integrationGroups }
}
export type IntegrationSettingsPanelViewState = ReturnType<typeof useIntegrationSettingsPanelModel>
