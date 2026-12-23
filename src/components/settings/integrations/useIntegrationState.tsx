import { useCallback, useEffect, useRef, useState } from 'react'
import type { ChannelConnection } from '../../../types/inbox'
import { APP_MODE, inboxService } from '../../../services/inboxService'
import { canAccessModule, useAppAccess } from '../../../lib/access'
import { useI18n } from '../../../i18n'
import {
  integrationSettingsService,
  type IntegrationSettingsStatus,
  type TikTokShopAccount,
} from '../../../services/integrationSettings'
import type {
  Props,
  CredentialAction,
  CredentialDrafts,
  IntegrationTarget,
} from './integrationFormTypes'
import { errorMessage } from './errorMessage'
import { isRecord } from './isRecord'

export function useIntegrationState({ onManageChannels }: Props) {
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
  const [credentialBusy, setCredentialBusy] = useState<CredentialAction | null>(null)
  const [credentialError, setCredentialError] = useState('')
  const [credentialNotice, setCredentialNotice] = useState('')
  const oauthPopupRef = useRef<Window | null>(null)
  const oauthCallbackOriginRef = useRef<string | null>(null)
  const savedModel = useRef('gemini-3.8-flash')
  const [drafts, setDrafts] = useState<CredentialDrafts>({
    geminiKey: '',
    geminiModel: 'gemini-3.8-flash',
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

  useEffect(() => {
    if (credentialBusy !== 'authorize') return
    const timer = window.setInterval(() => {
      if (!oauthPopupRef.current?.closed) return
      oauthPopupRef.current = null
      oauthCallbackOriginRef.current = null
      setCredentialBusy(null)
      setCredentialError(
        t(
          'Đã đóng cửa sổ ủy quyền. Hãy làm mới để kiểm tra kết nối.',
          'Authorization window closed. Refresh to check the connection.',
        ),
      )
    }, 1000)
    return () => window.clearInterval(timer)
  }, [credentialBusy, t])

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
      if (currentStatus?.providers.gemini.model) {
        const previousModel = savedModel.current
        const model = currentStatus.providers.gemini.model
        savedModel.current = model
        setDrafts((current) =>
          current.geminiModel === previousModel ? { ...current, geminiModel: model } : current,
        )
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
      setCredentialBusy('authorize')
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
  return {
    onManageChannels,
    t,
    locale,
    access,
    canManageIntegrations,
    selectedIntegration,
    setSelectedIntegration,
    settingsStatus,
    setSettingsStatus,
    connections,
    setConnections,
    tiktokShopAccounts,
    setTikTokShopAccounts,
    providerError,
    connectionError,
    setConnectionError,
    connectionNotice,
    setConnectionNotice,
    loading,
    credentialBusy,
    setCredentialBusy,
    credentialError,
    setCredentialError,
    credentialNotice,
    setCredentialNotice,
    oauthPopupRef,
    oauthCallbackOriginRef,
    drafts,
    setDrafts,
    savedModel,
    load,
  }
}
