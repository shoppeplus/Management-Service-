import { useRef, useState } from 'react'

import { listPublicTikTokShops, loadActiveTikTokShops } from '../../../lib/tiktokShops'
import { facebookMessengerService } from '../../../services/facebookMessenger'
import type { ChannelConnection } from '../../../types/inbox'
import { useI18n } from '../../../i18n'
import {
  DEFAULT_AD_ACCOUNTS,
  WAREHOUSE_OPTIONS,
  type PendingPosShop,
  type TikTokAdAccountOption,
} from '../channelOptions'
import type { Props } from './Props'

export function useConnectionState({
  mode,
  onClose,
  onOpenIntegrations,
  onSynced,
  onNotify,
}: Props) {
  const { t, locale } = useI18n()
  const [connections, setConnections] = useState<ChannelConnection[]>([])
  const [facebookPages, setFacebookPages] = useState<
    Awaited<ReturnType<typeof facebookMessengerService.listPages>>
  >([])
  const [facebookError, setFacebookError] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState<string | null>(null)
  const lock = useRef(false)
  const requests = useRef(new Map<string, string>())
  const facebookOAuthPopup = useRef<{ popup: Window; callbackOrigin: string } | null>(null)
  const tiktokOAuthPopup = useRef<{ popup: Window; callbackOrigin: string } | null>(null)
  const isTestEnv = import.meta.env.MODE === 'test' || import.meta.env.VITEST === true
  const tiktokBusinessEnabled = import.meta.env.VITE_TIKTOK_BUSINESS_ENABLED === 'true'
  const telegramConnections = connections.filter((connection) => connection.channel === 'telegram')
  const facebookConnections = connections.filter((connection) => connection.channel === 'messenger')
  const [tiktokTab, setTiktokTab] = useState<'business' | 'shop'>(() =>
    tiktokBusinessEnabled ? 'business' : 'shop',
  )
  const [embeddedShops, setEmbeddedShops] = useState(() =>
    mode === 'demo' ? listPublicTikTokShops(loadActiveTikTokShops()) : [],
  )

  const [showBizConfig, setShowBizConfig] = useState(false)
  const [bizPortalMode, setBizPortalMode] = useState<'login_kit' | 'business_api'>('login_kit')
  const [bizClientKey, setBizClientKey] = useState('')
  const [bizClientSecret, setBizClientSecret] = useState('')
  const [bizScope, setBizScope] = useState('user.info.basic')
  const [showShopConfig, setShowShopConfig] = useState(false)
  const [shopAppKey, setShopAppKey] = useState('')
  const [shopAppSecret, setShopAppSecret] = useState('')

  // Step 7 of TikTok Shop (st-ss2): Connect authorized shop to POS & Warehouse
  const [pendingPosShop, setPendingPosShop] = useState<PendingPosShop | null>(null)
  const [selectedWarehouse, setSelectedWarehouse] = useState(WAREHOUSE_OPTIONS[0])
  const [selectedPosCategory, setSelectedPosCategory] = useState('Thời trang')

  // Step 5 of TikTok Business (st-ss1): Cài đặt TikTok Ads
  const [adsTargetShopId, setAdsTargetShopId] = useState<string | null>(null)
  const [adsStep, setAdsStep] = useState<'authorize' | 'confirm_oauth' | 'select_accounts'>(
    'authorize',
  )
  const [adsConsentChecked, setAdsConsentChecked] = useState(true)
  const [adAccountList, setAdAccountList] = useState<TikTokAdAccountOption[]>(DEFAULT_AD_ACCOUNTS)
  const [selectedAdAccountIds, setSelectedAdAccountIds] = useState<string[]>([
    DEFAULT_AD_ACCOUNTS[0].id,
    DEFAULT_AD_ACCOUNTS[1].id,
  ])
  const [adSearchQuery, setAdSearchQuery] = useState('')
  const [showNewAdForm, setShowNewAdForm] = useState(false)
  const [newAdId, setNewAdId] = useState('')
  const [newAdName, setNewAdName] = useState('')
  return {
    mode,
    onClose,
    onOpenIntegrations,
    onSynced,
    onNotify,
    t,
    locale,
    connections,
    setConnections,
    facebookPages,
    setFacebookPages,
    facebookError,
    setFacebookError,
    loading,
    setLoading,
    error,
    setError,
    busy,
    setBusy,
    lock,
    requests,
    facebookOAuthPopup,
    tiktokOAuthPopup,
    isTestEnv,
    tiktokBusinessEnabled,
    telegramConnections,
    facebookConnections,
    tiktokTab,
    setTiktokTab,
    embeddedShops,
    setEmbeddedShops,
    showBizConfig,
    setShowBizConfig,
    bizPortalMode,
    setBizPortalMode,
    bizClientKey,
    setBizClientKey,
    bizClientSecret,
    setBizClientSecret,
    bizScope,
    setBizScope,
    showShopConfig,
    setShowShopConfig,
    shopAppKey,
    setShopAppKey,
    shopAppSecret,
    setShopAppSecret,
    pendingPosShop,
    setPendingPosShop,
    selectedWarehouse,
    setSelectedWarehouse,
    selectedPosCategory,
    setSelectedPosCategory,
    adsTargetShopId,
    setAdsTargetShopId,
    adsStep,
    setAdsStep,
    adsConsentChecked,
    setAdsConsentChecked,
    adAccountList,
    setAdAccountList,
    selectedAdAccountIds,
    setSelectedAdAccountIds,
    adSearchQuery,
    setAdSearchQuery,
    showNewAdForm,
    setShowNewAdForm,
    newAdId,
    setNewAdId,
    newAdName,
    setNewAdName,
  }
}
