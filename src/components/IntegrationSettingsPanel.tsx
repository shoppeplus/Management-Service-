import { useCallback, useEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  Bot,
  CreditCard,
  ExternalLink,
  LoaderCircle,
  MessageSquare,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
  Truck,
  Webhook,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { ReactNode } from 'react'
import { CHANNELS, SOCIAL_CHANNELS, formatDate, formatTime } from '../lib/inbox'
import type { Channel, ChannelConnection } from '../types/inbox'
import { APP_MODE, inboxService } from '../services/inboxService'
import { canAccessModule, useAppAccess } from '../lib/access'
import { PRODUCT_CATEGORY_TREE } from '../lib/productCategories'
import { useI18n } from '../i18n'
import {
  integrationSettingsService,
  type IntegrationProvider,
  type IntegrationSettingsStatus,
  type ProviderCredentials,
  type TikTokShopAccount,
} from '../modules/settings/service'
import {
  ChannelStatus,
  MarketplaceCredentialForm,
  ProviderState,
  type CredentialField,
  type MarketplaceDraft,
  type MarketplaceProvider,
} from './settings/MarketplaceCredentialForm'
import IntegrationTile from './settings/IntegrationTile'
import TikTokShopProductManager from './settings/TikTokShopProductManager'
import TikTokShopSyncManager from './settings/TikTokShopSyncManager'
import './integration-settings.css'

type Props = {
  onManageChannels?: () => void
}

type IntegrationTarget = Exclude<IntegrationProvider, 'tiktok'> | 'channels' | 'future'

const errorMessage = (cause: unknown, fallback: string) =>
  cause instanceof Error ? cause.message : fallback

const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value)

type CredentialProvider = Exclude<IntegrationProvider, 'tiktok'>
type CredentialDrafts = {
  geminiKey: string
  geminiModel: string
  telegramToken: string
  shopee: MarketplaceDraft
  lazada: MarketplaceDraft
  tiktokshop: MarketplaceDraft
}

const marketplaceCredentialFields: Record<MarketplaceProvider, CredentialField[]> = {
  shopee: [
    { name: 'partnerId', label: 'Shopee Partner ID' },
    { name: 'partnerKey', label: 'Shopee Partner Key', secret: true },
    { name: 'shopId', label: 'Shopee Shop ID' },
    { name: 'accessToken', label: 'Shopee access token', secret: true },
    { name: 'refreshToken', label: 'Shopee refresh token', secret: true, optional: true },
  ],
  lazada: [
    { name: 'appKey', label: 'Lazada App Key' },
    { name: 'appSecret', label: 'Lazada App Secret', secret: true },
    { name: 'accessToken', label: 'Lazada access token', secret: true },
    { name: 'refreshToken', label: 'Lazada refresh token', secret: true, optional: true },
    {
      name: 'region',
      label: 'Lazada region',
      options: [
        { value: 'vn', label: 'Vietnam' },
        { value: 'sg', label: 'Singapore' },
        { value: 'my', label: 'Malaysia' },
        { value: 'id', label: 'Indonesia' },
        { value: 'th', label: 'Thailand' },
        { value: 'ph', label: 'Philippines' },
      ],
    },
  ],
  tiktokshop: [
    { name: 'appKey', label: 'TikTok Shop App Key' },
    { name: 'appSecret', label: 'TikTok Shop App Secret', secret: true },
    { name: 'accessToken', label: 'TikTok Shop access token', secret: true },
    { name: 'shopCipher', label: 'Shop cipher', secret: true, optional: true },
  ],
}

export default function IntegrationSettingsPanel({ onManageChannels }: Props) {
  const { t, locale } = useI18n()
  const access = useAppAccess()
  const canManageIntegrations = canAccessModule('Admin', access)
  const [selectedIntegration, setSelectedIntegration] = useState<IntegrationTarget | null>(null)
  const [settingsStatus, setSettingsStatus] = useState<IntegrationSettingsStatus | null>(null)
  const [connections, setConnections] = useState<ChannelConnection[]>([])
  const [tiktokShopAccounts, setTikTokShopAccounts] = useState<TikTokShopAccount[]>([])
  const [providerError, setProviderError] = useState('')
  const [connectionError, setConnectionError] = useState('')
  const [connectionNotice, setConnectionNotice] = useState('')
  const [loading, setLoading] = useState(true)
  const [telegramSyncBusy, setTelegramSyncBusy] = useState(false)
  const [credentialBusy, setCredentialBusy] = useState<IntegrationProvider | null>(null)
  const [credentialError, setCredentialError] = useState('')
  const [credentialNotice, setCredentialNotice] = useState('')
  const oauthPopupRef = useRef<Window | null>(null)
  const oauthCallbackOriginRef = useRef<string | null>(null)
  const [drafts, setDrafts] = useState<CredentialDrafts>({
    geminiKey: '',
    geminiModel: 'gemini-3.8-flash',
    telegramToken: '',
    shopee: {
      partnerId: '',
      partnerKey: '',
      shopId: '',
      accessToken: '',
      refreshToken: '',
    },
    lazada: {
      appKey: '',
      appSecret: '',
      accessToken: '',
      refreshToken: '',
      region: 'vn',
    },
    tiktokshop: {
      appKey: '',
      appSecret: '',
      accessToken: '',
      shopCipher: '',
    },
  })

  const load = useCallback(async () => {
    setLoading(true)
    setProviderError('')
    setConnectionError('')
    if (APP_MODE === 'live' && !canManageIntegrations) {
      setSettingsStatus(null)
      setConnections([])
      setTikTokShopAccounts([])
      setLoading(false)
      return
    }
    const [providers, channels, shopAccounts] = await Promise.allSettled([
      APP_MODE === 'live' ? integrationSettingsService.status() : Promise.resolve(null),
      inboxService.listConnections(),
      APP_MODE === 'live'
        ? integrationSettingsService.listTikTokShopAccounts()
        : Promise.resolve([]),
    ])
    const integrationErrors: string[] = []
    if (providers.status === 'fulfilled') {
      const currentStatus = providers.value
      setSettingsStatus(currentStatus)
      if (currentStatus) {
        setDrafts((current) => ({
          ...current,
          geminiModel: currentStatus.providers.gemini.model ?? current.geminiModel,
        }))
      }
    } else {
      setSettingsStatus(null)
      integrationErrors.push(
        errorMessage(
          providers.reason,
          t('Không tải được cấu hình tích hợp.', 'Unable to load integration settings.'),
        ),
      )
    }
    if (shopAccounts.status === 'fulfilled') setTikTokShopAccounts(shopAccounts.value)
    else {
      setTikTokShopAccounts([])
      integrationErrors.push(
        errorMessage(
          shopAccounts.reason,
          t('Không tải được danh sách TikTok Shop.', 'Unable to load TikTok Shop accounts.'),
        ),
      )
    }
    setProviderError(integrationErrors.join(' '))
    if (channels.status === 'fulfilled') setConnections(channels.value)
    else {
      setConnections([])
      setConnectionError(
        errorMessage(
          channels.reason,
          t('Không tải được trạng thái kênh.', 'Unable to load channel status.'),
        ),
      )
    }
    setLoading(false)
  }, [canManageIntegrations, t])

  useEffect(() => {
    void load()
  }, [load])

  useEffect(() => {
    const handleOAuthMessage = (event: MessageEvent<unknown>) => {
      if (
        event.source !== oauthPopupRef.current ||
        event.origin !== oauthCallbackOriginRef.current ||
        !isRecord(event.data)
      )
        return
      if (
        event.data.type !== 'SMARTSALES_REAL_TIKTOK_OAUTH_CALLBACK' ||
        event.data.provider !== 'tiktokshop'
      )
        return
      oauthPopupRef.current = null
      oauthCallbackOriginRef.current = null
      if (event.data.ok !== true) {
        setCredentialError(
          typeof event.data.error === 'string'
            ? event.data.error
            : t('Kết nối TikTok Shop thất bại.', 'TikTok Shop authorization failed.'),
        )
        setCredentialBusy(null)
        return
      }

      const accountName =
        typeof event.data.accountName === 'string' ? event.data.accountName : 'TikTok Shop'
      setCredentialBusy('tiktokshop')
      setCredentialError('')
      void Promise.all([
        integrationSettingsService.status(),
        integrationSettingsService.listTikTokShopAccounts(),
      ])
        .then(([status, accounts]) => {
          setSettingsStatus(status)
          setTikTokShopAccounts(accounts)
          setCredentialNotice(t(`Đã kết nối ${accountName}.`, `${accountName} connected.`))
        })
        .catch((cause: unknown) => {
          setCredentialError(
            errorMessage(
              cause,
              t(
                'Không tải lại được trạng thái TikTok Shop.',
                'Unable to refresh TikTok Shop status.',
              ),
            ),
          )
        })
        .finally(() => setCredentialBusy(null))
    }

    window.addEventListener('message', handleOAuthMessage)
    return () => window.removeEventListener('message', handleOAuthMessage)
  }, [t])

  const credentialsFor = (provider: CredentialProvider): ProviderCredentials => {
    if (provider === 'gemini') return { apiKey: drafts.geminiKey, model: drafts.geminiModel }
    if (provider === 'telegram') return { botToken: drafts.telegramToken }
    if (provider === 'shopee')
      return {
        partnerId: drafts.shopee.partnerId,
        partnerKey: drafts.shopee.partnerKey,
        shopId: drafts.shopee.shopId,
        accessToken: drafts.shopee.accessToken,
        refreshToken: drafts.shopee.refreshToken,
      }
    if (provider === 'lazada')
      return {
        appKey: drafts.lazada.appKey,
        appSecret: drafts.lazada.appSecret,
        accessToken: drafts.lazada.accessToken,
        refreshToken: drafts.lazada.refreshToken,
        region: drafts.lazada.region,
      }
    return {
      appKey: drafts.tiktokshop.appKey,
      appSecret: drafts.tiktokshop.appSecret,
      accessToken: drafts.tiktokshop.accessToken,
      shopCipher: drafts.tiktokshop.shopCipher,
    }
  }

  const updateMarketplaceDraft = (provider: MarketplaceProvider, name: string, value: string) =>
    setDrafts((current) => ({
      ...current,
      [provider]: { ...current[provider], [name]: value },
    }))

  const marketplaceCredentialsReady = (provider: MarketplaceProvider) => {
    const values = drafts[provider]
    return marketplaceCredentialFields[provider]
      .filter((field) => !field.optional)
      .every((field) => Boolean(values[field.name]?.trim()))
  }

  const testCredentials = async (provider: CredentialProvider) => {
    setCredentialBusy(provider)
    setCredentialError('')
    setCredentialNotice('')
    try {
      const result = await integrationSettingsService.test(provider, credentialsFor(provider))
      setCredentialNotice(
        t(`Kết nối ${result.accountName} hoạt động.`, `${result.accountName} connection verified.`),
      )
    } catch (cause) {
      setCredentialError(
        errorMessage(cause, t('Không kiểm tra được kết nối.', 'Unable to test the connection.')),
      )
    } finally {
      setCredentialBusy(null)
    }
  }

  const saveCredentials = async (provider: CredentialProvider) => {
    setCredentialBusy(provider)
    setCredentialError('')
    setCredentialNotice('')
    try {
      const result = await integrationSettingsService.save(provider, credentialsFor(provider))
      setSettingsStatus(result.status)
      if (provider === 'tiktokshop')
        setTikTokShopAccounts(await integrationSettingsService.listTikTokShopAccounts())
      setDrafts((current) => ({
        ...current,
        ...(provider === 'gemini' ? { geminiKey: '' } : {}),
        ...(provider === 'telegram' ? { telegramToken: '' } : {}),
        ...(provider === 'shopee'
          ? {
              shopee: {
                partnerId: '',
                partnerKey: '',
                shopId: '',
                accessToken: '',
                refreshToken: '',
              },
            }
          : {}),
        ...(provider === 'lazada'
          ? {
              lazada: {
                appKey: '',
                appSecret: '',
                accessToken: '',
                refreshToken: '',
                region: 'vn',
              },
            }
          : {}),
        ...(provider === 'tiktokshop'
          ? {
              tiktokshop: { appKey: '', appSecret: '', accessToken: '', shopCipher: '' },
            }
          : {}),
      }))
      setCredentialNotice(
        t(
          `Đã kiểm tra và lưu kết nối ${result.accountName}.`,
          `${result.accountName} was verified and saved.`,
        ),
      )
    } catch (cause) {
      setCredentialError(
        errorMessage(cause, t('Không lưu được cấu hình.', 'Unable to save the configuration.')),
      )
    } finally {
      setCredentialBusy(null)
    }
  }

  const startOAuth = async (
    provider: 'tiktok' | 'tiktokshop',
    credentials: Record<string, string> = {},
  ) => {
    setCredentialBusy(provider)
    setCredentialError('')
    setCredentialNotice('')
    let popup: Window | null = null
    try {
      if (provider === 'tiktokshop') {
        popup = window.open(
          'about:blank',
          'tiktokshop-oauth',
          'width=920,height=720,resizable=yes,scrollbars=yes',
        )
        if (!popup)
          throw new Error(
            t(
              'Cho phép cửa sổ bật lên để kết nối TikTok Shop.',
              'Allow pop-ups to connect TikTok Shop.',
            ),
          )
      }
      const authorization = await integrationSettingsService.authorize(provider, credentials)
      if (popup) {
        oauthPopupRef.current = popup
        oauthCallbackOriginRef.current = authorization.callbackOrigin
        popup.location.href = authorization.authorizationUrl
      } else window.location.assign(authorization.authorizationUrl)
    } catch (cause) {
      popup?.close()
      oauthPopupRef.current = null
      oauthCallbackOriginRef.current = null
      setCredentialError(
        errorMessage(cause, t('Không bắt đầu được OAuth.', 'Unable to start OAuth.')),
      )
      setCredentialBusy(null)
    }
  }

  const removeCredentials = async (provider: IntegrationProvider) => {
    setCredentialBusy(provider)
    setCredentialError('')
    setCredentialNotice('')
    try {
      setSettingsStatus(await integrationSettingsService.remove(provider))
      if (provider === 'tiktokshop') setTikTokShopAccounts([])
      setCredentialNotice(t('Đã ngắt cấu hình đã lưu.', 'Saved credentials disconnected.'))
    } catch (cause) {
      setCredentialError(
        errorMessage(cause, t('Không ngắt được kết nối.', 'Unable to disconnect the integration.')),
      )
    } finally {
      setCredentialBusy(null)
    }
  }

  const removeTikTokShopAccount = async (shopId: string) => {
    setCredentialBusy('tiktokshop')
    setCredentialError('')
    setCredentialNotice('')
    try {
      setTikTokShopAccounts(await integrationSettingsService.removeTikTokShopAccount(shopId))
      setSettingsStatus(await integrationSettingsService.status())
      setCredentialNotice(t('Đã ngắt kết nối TikTok Shop.', 'TikTok Shop disconnected.'))
    } catch (cause) {
      setCredentialError(
        errorMessage(cause, t('Không ngắt được TikTok Shop.', 'Unable to disconnect TikTok Shop.')),
      )
    } finally {
      setCredentialBusy(null)
    }
  }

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

  return (
    <div className="integration-settings">
      <div className="integration-settings-intro">
        <div>
          <span className="integration-settings-eyebrow">
            {t('TRUNG TÂM TÍCH HỢP', 'INTEGRATION CENTER')}
          </span>
          <h3>{t('Kết nối API và dịch vụ', 'API and service connections')}</h3>
          <p>
            {t(
              'Theo dõi các kết nối hiện có, xem yêu cầu cấu hình và quản lý dịch vụ tập trung tại đây.',
              'Review current connections, setup requirements, and manage integrations from one place.',
            )}
          </p>
        </div>
        <button
          className="button button-secondary integration-refresh"
          type="button"
          onClick={() => void load()}
          disabled={loading}
        >
          {loading ? (
            <LoaderCircle size={14} className="spin" aria-hidden="true" />
          ) : (
            <RefreshCw size={14} aria-hidden="true" />
          )}
          {t('Làm mới trạng thái', 'Refresh status')}
        </button>
      </div>

      <div className="integration-overview">
        <div>
          <span>{t('Chế độ ứng dụng', 'Application mode')}</span>
          <strong>{APP_MODE === 'live' ? t('Live', 'Live') : t('Demo', 'Demo')}</strong>
        </div>
        <div>
          <span>{t('Kênh đang kết nối', 'Connected channels')}</span>
          <strong>
            {APP_MODE === 'demo' ? t('Mô phỏng', 'Simulated') : loading ? '…' : `${connectedCount}`}
          </strong>
        </div>
        <div>
          <span>{t('Khóa API', 'API secrets')}</span>
          <strong>{t('Chỉ lưu phía máy chủ', 'Server-side only')}</strong>
        </div>
      </div>

      {APP_MODE === 'live' && !canManageIntegrations && (
        <p className="integration-inline-error" role="status">
          {t(
            'Chỉ owner/admin có thể xem và quản lý tích hợp.',
            'Only owners/admins can view and manage integrations.',
          )}
        </p>
      )}
      {providerError && (
        <p className="integration-inline-error" role="alert">
          {providerError}
        </p>
      )}
      {APP_MODE === 'live' && canManageIntegrations && settingsStatus && !canSaveCredentials && (
        <p className="integration-capability-note" role="alert">
          {t(
            'Máy chủ chưa cấu hình INTEGRATION_ENCRYPTION_KEY. Bạn vẫn có thể kiểm tra kết nối, nhưng cần thêm khóa vào .env và khởi động lại API để lưu.',
            'INTEGRATION_ENCRYPTION_KEY is not configured on the server. You can still test connections, but add the key to .env and restart the API before saving.',
          )}
        </p>
      )}
      {credentialError && (
        <p className="integration-inline-error" role="alert">
          {credentialError}
        </p>
      )}
      {credentialNotice && (
        <p className="integration-inline-success" role="status">
          {credentialNotice}
        </p>
      )}

      {selectedIntegration === null ? (
        <div className="integration-catalog" aria-label={t('Danh sách tích hợp', 'Integrations')}>
          {integrationGroups.map((group) => (
            <section className="integration-catalog-group" key={group}>
              <h4>{group}</h4>
              <div className="integration-catalog-grid">
                {integrationTiles
                  .filter((tile) => tile.group === group)
                  .map((tile) => (
                    <IntegrationTile
                      key={tile.target}
                      title={tile.title}
                      description={tile.description}
                      icon={tile.icon}
                      tone={tile.tone}
                      status={tile.status}
                      onSelect={() => setSelectedIntegration(tile.target)}
                    />
                  ))}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <div className="integration-detail-navigation">
          <button
            className="button button-secondary"
            type="button"
            onClick={() => setSelectedIntegration(null)}
          >
            <ArrowLeft size={14} aria-hidden="true" />
            {t('Tất cả tích hợp', 'All integrations')}
          </button>
          {selectedTile && (
            <div>
              <h4>{selectedTile.title}</h4>
              <p>{selectedTile.description}</p>
            </div>
          )}
        </div>
      )}

      {selectedIntegration === 'gemini' && (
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
      )}

      {(selectedIntegration === 'shopee' ||
        selectedIntegration === 'lazada' ||
        selectedIntegration === 'tiktokshop') && (
        <section className="integration-settings-section">
          <header>
            <span className="integration-section-icon marketplace">
              <ShoppingBag size={17} aria-hidden="true" />
            </span>
            <div>
              <h4>{t('Sàn thương mại điện tử', 'Marketplaces')}</h4>
              <p>
                {t(
                  'Các sàn cần ứng dụng API/OAuth riêng, quyền truy cập và callback do từng nhà cung cấp cấp.',
                  'Each marketplace requires its own API/OAuth app, permissions, and provider-issued callback.',
                )}
              </p>
            </div>
          </header>
          {APP_MODE === 'live' && canManageIntegrations && (
            <div className="integration-marketplace-grid">
              {selectedIntegration === 'shopee' && (
                <MarketplaceCredentialForm
                  provider="shopee"
                  title="Shopee"
                  status={settingsStatus?.providers.shopee ?? null}
                  fields={marketplaceCredentialFields.shopee}
                  values={drafts.shopee}
                  busy={credentialBusy}
                  canSave={canSaveCredentials}
                  ready={marketplaceCredentialsReady('shopee')}
                  onChange={(name, value) => updateMarketplaceDraft('shopee', name, value)}
                  onTest={() => void testCredentials('shopee')}
                  onSave={() => void saveCredentials('shopee')}
                  onRemove={() => void removeCredentials('shopee')}
                />
              )}
              {selectedIntegration === 'lazada' && (
                <MarketplaceCredentialForm
                  provider="lazada"
                  title="Lazada"
                  status={settingsStatus?.providers.lazada ?? null}
                  fields={marketplaceCredentialFields.lazada}
                  values={drafts.lazada}
                  busy={credentialBusy}
                  canSave={canSaveCredentials}
                  ready={marketplaceCredentialsReady('lazada')}
                  onChange={(name, value) => updateMarketplaceDraft('lazada', name, value)}
                  onTest={() => void testCredentials('lazada')}
                  onSave={() => void saveCredentials('lazada')}
                  onRemove={() => void removeCredentials('lazada')}
                />
              )}
              {selectedIntegration === 'tiktokshop' && (
                <MarketplaceCredentialForm
                  provider="tiktokshop"
                  title="TikTok Shop"
                  status={settingsStatus?.providers.tiktokshop ?? null}
                  fields={[]}
                  values={drafts.tiktokshop}
                  busy={credentialBusy}
                  canSave={canSaveCredentials}
                  ready={marketplaceCredentialsReady('tiktokshop')}
                  onChange={(name, value) => updateMarketplaceDraft('tiktokshop', name, value)}
                  onTest={() => void testCredentials('tiktokshop')}
                  onSave={() => void saveCredentials('tiktokshop')}
                  canAuthorize={Boolean(settingsStatus?.providers.tiktokshop.oauthReady)}
                  oauthOnly
                  onAuthorize={() => void startOAuth('tiktokshop')}
                />
              )}
              {selectedIntegration === 'tiktokshop' && (
                <p className="integration-capability-note">
                  {settingsStatus?.providers.tiktokshop.oauthReady
                    ? t(
                        'Ứng dụng TikTok Shop đã sẵn sàng. Ủy quyền sẽ liên kết shop thật; token chỉ được lưu mã hóa phía máy chủ. Đồng bộ tin nhắn, đơn hàng và sản phẩm chưa nằm trong luồng này.',
                        'TikTok Shop app configuration is ready. Authorization links a real shop; tokens are encrypted on the server. Message, order, and product sync are not included in this flow.',
                      )
                    : t(
                        'Cần cấu hình TIKTOK_SHOP_APP_KEY, TIKTOK_SHOP_APP_SECRET, TIKTOK_SHOP_SERVICE_ID, TIKTOK_SHOP_REDIRECT_URI và INTEGRATION_ENCRYPTION_KEY trên máy chủ API; đăng ký đúng callback HTTPS trong TikTok Shop Partner Center.',
                        'Configure TIKTOK_SHOP_APP_KEY, TIKTOK_SHOP_APP_SECRET, TIKTOK_SHOP_SERVICE_ID, TIKTOK_SHOP_REDIRECT_URI, and INTEGRATION_ENCRYPTION_KEY on the API server; register the exact HTTPS callback in TikTok Shop Partner Center.',
                      )}
                </p>
              )}
              {selectedIntegration === 'tiktokshop' && (
                <section
                  className="integration-tiktokshop-accounts"
                  aria-label={t(
                    'Tài khoản TikTok Shop đã kết nối',
                    'Connected TikTok Shop accounts',
                  )}
                >
                  <h5>{t('Shop đã kết nối', 'Connected shops')}</h5>
                  {tiktokShopAccounts.length === 0 ? (
                    <p>{t('Chưa có shop TikTok Shop nào.', 'No TikTok Shops connected.')}</p>
                  ) : (
                    <ul>
                      {tiktokShopAccounts.map((account) => (
                        <li key={account.shopId}>
                          <div className="integration-tiktokshop-account-header">
                            <span>
                              <strong>{account.accountName}</strong>
                              <small>{account.shopId}</small>
                            </span>
                            <button
                              className="button button-secondary"
                              type="button"
                              aria-label={t(
                                `Ngắt kết nối ${account.accountName}`,
                                `Disconnect ${account.accountName}`,
                              )}
                              disabled={credentialBusy !== null}
                              onClick={() => void removeTikTokShopAccount(account.shopId)}
                            >
                              {t('Ngắt kết nối', 'Disconnect')}
                            </button>
                          </div>
                          <fieldset className="integration-tiktokshop-categories">
                            <legend>{t('Danh mục Shop', 'Shop categories')}</legend>
                            {PRODUCT_CATEGORY_TREE.map((category) => (
                              <label key={category.id}>
                                <input
                                  type="checkbox"
                                  checked={(account.categories ?? []).includes(category.name)}
                                  disabled={credentialBusy !== null}
                                  onChange={(event) =>
                                    void updateTikTokShopCategories(
                                      account,
                                      category.name,
                                      event.target.checked,
                                    )
                                  }
                                />
                                {category.name}
                              </label>
                            ))}
                          </fieldset>
                          <TikTokShopProductManager
                            shopId={account.shopId}
                            accountName={account.accountName}
                          />
                          <TikTokShopSyncManager
                            shopId={account.shopId}
                            accountName={account.accountName}
                          />
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              )}
            </div>
          )}
          {APP_MODE === 'demo' && (
            <p className="integration-capability-note">
              {t(
                'Kết nối sàn thật chỉ hoạt động ở chế độ Live và cần App credentials cùng access token do sàn cấp.',
                'Real marketplace connections are available in Live mode and require provider app credentials and authorization.',
              )}
            </p>
          )}
          <p className="integration-capability-note">
            {t(
              'Nút kiểm tra gọi API chỉ đọc để xác minh tài khoản. Cấu hình token OAuth/thông tin ứng dụng được mã hóa trên máy chủ; việc đồng bộ đơn hàng/sản phẩm là luồng riêng.',
              'Connection tests call read-only seller APIs. OAuth tokens and app secrets are encrypted server-side; order/product sync is a separate workflow.',
            )}
          </p>
        </section>
      )}

      {(selectedIntegration === 'telegram' || selectedIntegration === 'channels') && (
        <section className="integration-settings-section">
          {selectedIntegration === 'channels' && (
            <header>
              <span className="integration-section-icon messaging">
                <MessageSquare size={17} aria-hidden="true" />
              </span>
              <div>
                <h4>{t('Mạng xã hội và hộp thư', 'Social and messaging channels')}</h4>
                <p>
                  {t(
                    'Kết nối tài khoản nhận tin và phản hồi khách hàng.',
                    'Connect accounts for receiving and replying to customer messages.',
                  )}
                </p>
              </div>
            </header>
          )}
          {connectionError && (
            <p className="integration-inline-error" role="alert">
              {connectionError}
            </p>
          )}
          {connectionNotice && (
            <p className="integration-inline-success" role="status">
              {connectionNotice}
            </p>
          )}
          {selectedIntegration === 'telegram' ? (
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
                        credentialBusy !== null ||
                        !canSaveCredentials ||
                        !drafts.telegramToken.trim()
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
              <div className="integration-channel-grid is-single-channel">
                {channelRow('telegram')}
              </div>
            </div>
          ) : (
            <div className="integration-channel-grid">
              {SOCIAL_CHANNELS.map(channelRow)}
              {(['livechat', 'email'] as Channel[]).map(channelRow)}
            </div>
          )}
          {selectedIntegration === 'channels' && (
            <div className="integration-actions">
              <p>
                {t(
                  'Telegram đồng bộ tin nhắn khi bấm thủ công; các kênh còn lại cần API hộp thư chính thức.',
                  'Telegram syncs messages on demand; other channels require official inbox APIs.',
                )}
              </p>
              {onManageChannels ? (
                <button
                  className="button button-secondary"
                  type="button"
                  onClick={onManageChannels}
                >
                  {t('Quản lý nguồn tin nhắn', 'Manage message sources')}
                </button>
              ) : (
                <Link className="button button-secondary" to="/inbox">
                  {t('Mở Hộp thư', 'Open Inbox')}
                  <ExternalLink size={14} aria-hidden="true" />
                </Link>
              )}
            </div>
          )}
        </section>
      )}

      {selectedIntegration === 'future' && (
        <section className="integration-settings-section future">
          <header>
            <span className="integration-section-icon other">
              <Webhook size={17} aria-hidden="true" />
            </span>
            <div>
              <h4>
                {t('Thanh toán, vận chuyển và API ngoài', 'Payments, shipping, and external APIs')}
              </h4>
              <p>
                {t(
                  'Chưa có connector Live. Mỗi tích hợp sẽ có trạng thái, quyền, kiểm tra kết nối và webhook riêng tại đây khi được triển khai.',
                  'No Live connectors are available yet. Each integration will get its own status, permissions, connection test, and webhook settings here when implemented.',
                )}
              </p>
            </div>
          </header>
          <div className="integration-future-list">
            <span>
              <CreditCard size={14} aria-hidden="true" />
              {t('Cổng thanh toán', 'Payment gateways')}
            </span>
            <span>
              <Truck size={14} aria-hidden="true" />
              {t('Đơn vị vận chuyển', 'Shipping carriers')}
            </span>
            <span>
              <Webhook size={14} aria-hidden="true" />
              {t('Webhook và API tùy chỉnh', 'Webhooks and custom APIs')}
            </span>
          </div>
        </section>
      )}

      <p className="integration-footnote">
        {t(
          'Không hiển thị hoặc lưu API key ở localStorage. Chỉ owner/admin được quản lý tích hợp; không bật kết nối giả nếu backend chưa hỗ trợ.',
          'API keys are never displayed or stored in localStorage. Only owners/admins manage integrations; unsupported backends are not shown as connected.',
        )}
      </p>
    </div>
  )
}
