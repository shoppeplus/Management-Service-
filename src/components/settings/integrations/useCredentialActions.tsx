import {
  integrationSettingsService,
  type IntegrationProvider,
  type ProviderCredentials,
} from '../../../services/integrationSettings'
import { type MarketplaceProvider } from '../MarketplaceCredentialForm'
import { useIntegrationState } from './useIntegrationState'
import type { Props } from './integrationFormTypes'
import { errorMessage } from './errorMessage'
import type { CredentialProvider } from './integrationFormTypes'
import { marketplaceCredentialFields } from './marketplaceCredentialFields'

export function useCredentialActions({ onManageChannels }: Props) {
  const previous = useIntegrationState({ onManageChannels })
  const {
    t,
    setSettingsStatus,
    setTikTokShopAccounts,
    setCredentialBusy,
    setCredentialError,
    setCredentialNotice,
    oauthPopupRef,
    oauthCallbackOriginRef,
    drafts,
    setDrafts,
  } = previous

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
  return {
    ...previous,
    onManageChannels,
    updateMarketplaceDraft,
    marketplaceCredentialsReady,
    testCredentials,
    saveCredentials,
    startOAuth,
    removeCredentials,
    removeTikTokShopAccount,
  }
}
