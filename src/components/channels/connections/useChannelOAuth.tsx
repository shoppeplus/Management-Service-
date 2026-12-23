import { useEffect, useState } from 'react'
import { integrationSettingsService } from '../../../services/integrationSettings'
import { facebookMessengerService } from '../../../services/facebookMessenger'
import { inboxService } from '../../../services/inboxService'
import { useConnectionEvents } from './useConnectionEvents'
import { notifyInboxUpdated } from '../../notifications/inboxEvents'
import type { Props } from './Props'

export function useChannelOAuth({ mode, onClose, onOpenIntegrations, onSynced, onNotify }: Props) {
  const [disconnectTarget, setDisconnectTarget] = useState<string | null>(null)
  const previous = useConnectionEvents({
    mode,
    onClose,
    onOpenIntegrations,
    onSynced,
    onNotify,
  })
  const {
    t,
    setConnections,
    setFacebookPages,
    setFacebookError,
    setError,
    setBusy,
    lock,
    facebookOAuthPopup,
    tiktokOAuthPopup,
    bizPortalMode,
    bizClientKey,
    bizClientSecret,
    bizScope,
    shopAppKey,
    shopAppSecret,
    load,
  } = previous

  useEffect(() => {
    const onFacebookPopupMessage = (event: MessageEvent) => {
      const pending = facebookOAuthPopup.current
      const payload: unknown = event.data
      if (
        !pending ||
        event.source !== pending.popup ||
        event.origin !== pending.callbackOrigin ||
        typeof payload !== 'object' ||
        payload === null ||
        Array.isArray(payload) ||
        !('type' in payload) ||
        payload.type !== 'SMARTSALES_FACEBOOK_OAUTH_CALLBACK' ||
        !('provider' in payload) ||
        payload.provider !== 'facebook'
      )
        return

      pending.popup.close()
      facebookOAuthPopup.current = null
      if (!('ok' in payload) || payload.ok !== true) {
        const message =
          'error' in payload && typeof payload.error === 'string'
            ? payload.error
            : t('Kết nối Facebook thất bại.', 'Facebook connection failed.')
        setFacebookError(message)
        onNotify(message, 'error')
        return
      }
      onNotify(t('Đã kết nối Facebook Page.', 'Facebook Page connected.'))
      void load()
    }
    window.addEventListener('message', onFacebookPopupMessage)
    return () => window.removeEventListener('message', onFacebookPopupMessage)
  }, [onNotify, t]) // eslint-disable-line react-hooks/exhaustive-deps

  /**
   * Opens REAL TikTok OAuth popup window pointing directly to TikTok's real servers:
   * - Tab 1 ('business'): https://www.tiktok.com/v2/auth/authorize/ OR https://business-api.tiktok.com/portal/auth
   * - Tab 2 ('shop'): https://services.tiktokshop.com/open/authorize?service_id=...
   */
  const openRealTikTokOAuthWindow = async (accountType: 'business' | 'shop') => {
    setBusy(`oauth-${accountType}`)
    setError('')
    let popup: Window | null = null
    try {
      popup = window.open(
        'about:blank',
        `smartsales-tiktok-${accountType}-oauth`,
        'popup,width=920,height=720,resizable=yes,scrollbars=yes',
      )
      if (!popup)
        throw new Error(
          t('Cho phép cửa sổ bật lên để kết nối TikTok.', 'Allow pop-ups to connect TikTok.'),
        )
      const provider = accountType === 'business' ? 'tiktok' : 'tiktokshop'
      const credentials: Record<string, string> =
        accountType === 'business'
          ? {
              clientKey: bizClientKey.trim(),
              clientSecret: bizClientSecret.trim(),
              portalMode: bizPortalMode,
              scope: bizScope.trim(),
            }
          : { appKey: shopAppKey.trim(), appSecret: shopAppSecret.trim() }
      const authorization = await integrationSettingsService.authorize(provider, credentials)
      tiktokOAuthPopup.current = { popup, callbackOrigin: authorization.callbackOrigin }
      popup.location.href = authorization.authorizationUrl
    } catch (cause) {
      popup?.close()
      tiktokOAuthPopup.current = null
      const message =
        cause instanceof Error
          ? cause.message
          : t('Không thể bắt đầu kết nối TikTok.', 'Unable to start TikTok connection.')
      setError(message)
      onNotify(message, 'error')
    } finally {
      setBusy(null)
    }
  }

  const connectFacebook = async () => {
    if (mode !== 'live' || lock.current) return
    lock.current = true
    setBusy('messenger')
    setError('')
    setFacebookError('')
    let popup: Window | null = null
    try {
      popup = window.open('about:blank', 'smartsales-facebook-oauth', 'popup,width=600,height=720')
      if (!popup)
        throw new Error(
          t(
            'Trình duyệt đã chặn cửa sổ đăng nhập Facebook. Hãy cho phép popup rồi thử lại.',
            'The browser blocked the Facebook login popup. Allow popups and try again.',
          ),
        )
      const authorization = await facebookMessengerService.beginOAuth()
      facebookOAuthPopup.current = {
        popup,
        callbackOrigin: authorization.callbackOrigin,
      }
      popup.location.href = authorization.authorizationUrl
    } catch (cause) {
      popup?.close()
      facebookOAuthPopup.current = null
      const message =
        cause instanceof Error
          ? cause.message
          : t('Không thể bắt đầu kết nối Facebook.', 'Unable to start Facebook connection.')
      setFacebookError(message)
      onNotify(message, 'error')
    } finally {
      lock.current = false
      setBusy(null)
    }
  }

  const syncFacebookPage = async (pageId: string) => {
    if (lock.current) return
    lock.current = true
    setBusy(pageId)
    setFacebookError('')
    try {
      const importedMessages = await facebookMessengerService.syncPage(pageId)
      notifyInboxUpdated()
      const [nextConnections, nextInbox, nextPages] = await Promise.all([
        inboxService.listConnections(),
        inboxService.load(),
        facebookMessengerService.listPages(),
      ])
      setConnections(nextConnections)
      setFacebookPages(nextPages)
      onSynced(nextInbox)
      onNotify(
        t(
          `Đã đồng bộ ${importedMessages} tin nhắn từ Facebook.`,
          `Synced ${importedMessages} Facebook messages.`,
        ),
      )
    } catch (cause) {
      const message =
        cause instanceof Error
          ? cause.message
          : t('Đồng bộ Facebook thất bại.', 'Facebook sync failed.')
      setFacebookError(message)
      onNotify(message, 'error')
    } finally {
      lock.current = false
      setBusy(null)
    }
  }

  const disconnectFacebookPage = async (pageId: string) => {
    if (lock.current || disconnectTarget !== pageId) return
    lock.current = true
    setBusy('disconnect')
    setFacebookError('')
    try {
      const nextPages = await facebookMessengerService.disconnectPage(pageId)
      setFacebookPages(nextPages)
      setDisconnectTarget(null)
      onNotify(t('Đã ngắt kết nối Facebook Page.', 'Facebook Page disconnected.'))
      try {
        setConnections(await inboxService.listConnections())
      } catch {
        setConnections([])
        setFacebookError(
          t(
            'Đã ngắt kết nối nhưng chưa tải lại được danh sách kênh.',
            'Page disconnected, but the channel list could not be refreshed.',
          ),
        )
      }
    } catch (cause) {
      setDisconnectTarget(null)
      const message =
        cause instanceof Error
          ? cause.message
          : t('Không thể ngắt kết nối Facebook Page.', 'Unable to disconnect Facebook Page.')
      setFacebookError(message)
      onNotify(message, 'error')
    } finally {
      lock.current = false
      setBusy(null)
    }
  }
  return {
    ...previous,
    mode,
    onClose,
    onOpenIntegrations,
    onSynced,
    onNotify,
    openRealTikTokOAuthWindow,
    connectFacebook,
    syncFacebookPage,
    disconnectTarget,
    setDisconnectTarget,
    disconnectFacebookPage,
  }
}
