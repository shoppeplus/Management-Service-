import { useEffect } from 'react'
import { connectTikTokShopAccount, listPublicTikTokShops } from '../../../lib/tiktokShops'
import { PRODUCT_CATEGORY_TREE } from '../../../lib/productCategories'
import { facebookMessengerService } from '../../../services/facebookMessenger'
import { inboxService } from '../../../services/inboxService'
import type { InboxData } from '../../../types/inbox'
import { useConnectionState } from './useConnectionState'
import type { Props } from './Props'

export function useConnectionEvents({
  mode,
  onClose,
  onOpenIntegrations,
  onSynced,
  onNotify,
}: Props) {
  const previous = useConnectionState({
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
    setLoading,
    setError,
    tiktokOAuthPopup,
    tiktokBusinessEnabled,
    setTiktokTab,
    setEmbeddedShops,
    setPendingPosShop,
  } = previous

  const load = async () => {
    setLoading(true)
    setError('')
    try {
      const nextConnections = await inboxService.listConnections()
      setConnections(nextConnections)
      if (
        mode === 'live' &&
        nextConnections.some((connection) => connection.channel === 'messenger')
      ) {
        try {
          setFacebookPages(await facebookMessengerService.listPages())
          setFacebookError('')
        } catch (cause) {
          setFacebookPages([])
          setFacebookError(
            cause instanceof Error
              ? cause.message
              : t('Không tải được danh sách Facebook Page.', 'Unable to load Facebook Pages.'),
          )
        }
      } else {
        setFacebookPages([])
        setFacebookError('')
      }
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : t('Không tải được kết nối.', 'Unable to load connections.'),
      )
    } finally {
      setLoading(false)
    }
  }
  useEffect(() => {
    void load()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const finalizeAccountAndSyncInbox = (acc: {
    shopId: string
    accountName: string
    categoryName: string
    accountType: 'business' | 'shop'
    loginEmail: string
    warehouseName?: string
    linkedAdAccounts?: string[]
  }) => {
    if (mode !== 'demo') return
    const { shops, added } = connectTikTokShopAccount({
      shopId: acc.shopId,
      accountName: acc.accountName,
      categoryName: acc.categoryName,
      accountType: acc.accountType,
      loginEmail: acc.loginEmail,
      warehouseName: acc.warehouseName,
      linkedAdAccounts: acc.linkedAdAccounts,
    })
    setEmbeddedShops(listPublicTikTokShops(shops))

    void inboxService.load().then((currentInbox) => {
      const convId = `conv-tt-${added.shopId}`
      if (currentInbox.conversations.some((c) => c.id === convId)) return
      const catNode =
        PRODUCT_CATEGORY_TREE.find((c) => c.name === added.categoryName) ?? PRODUCT_CATEGORY_TREE[0]
      const sampleProd = catNode.products[0]
      const nowIso = new Date().toISOString()
      const isBiz = added.accountType === 'business'
      const typeLabel = isBiz ? 'TikTok Business' : 'TikTok Shop'
      const newConv: InboxData['conversations'][number] = {
        id: convId,
        customerId: currentInbox.customers[0]?.id ?? 'CUS-001',
        channel: 'tiktok',
        shopId: added.shopId,
        category: added.categoryName ?? catNode.name,
        status: 'open',
        priority: 'high',
        assigneeId: 'agent-linh',
        teamId: 'team-sales',
        subject: `[${typeLabel} · ${added.accountName}] Khách hỏi mua ${sampleProd?.name ?? 'sản phẩm'}`,
        unread: 1,
        lastMessageAt: nowIso,
        dueAt: nowIso,
        sourceUrl: isBiz ? 'https://www.tiktok.com/business-suite/messages' : null,
        tags: [
          added.categoryName ?? catNode.name,
          added.shopId,
          typeLabel,
          ...(added.warehouseName ? [added.warehouseName] : []),
        ],
        mentioned: false,
        bot: false,
        messages: [
          {
            id: `${convId}-m1`,
            type: 'incoming',
            text: isBiz
              ? `[TikTok Direct Message] Chào trang ${added.accountName}! Mình xem video trên kênh và muốn tư vấn 2 ${sampleProd?.name ?? 'sản phẩm'}, SĐT 0912345678.`
              : `[TikTok Shop · ${added.warehouseName ?? 'Kho mặc định'}] Chào shop ${added.accountName}! Mình muốn đặt 2 ${sampleProd?.name ?? 'sản phẩm'} giao về Quận 1 TP.HCM, SĐT 0912345678 nhé.`,
            sentAt: nowIso,
            delivery: 'delivered',
            attachments: [],
          },
        ],
      }
      const updatedInbox: InboxData = {
        ...currentInbox,
        conversations: [newConv, ...currentInbox.conversations],
      }
      try {
        window.localStorage.setItem('smartsales.inbox.demo.tiktok.v4', JSON.stringify(updatedInbox))
      } catch {
        // ignore
      }
      onSynced(updatedInbox)
    })
  }

  // Accept OAuth completion only from the popup and callback origin returned by the server.
  useEffect(() => {
    const onPopupMessage = (event: MessageEvent) => {
      const pending = tiktokOAuthPopup.current
      const payload: unknown = event.data
      if (
        !pending ||
        event.source !== pending.popup ||
        event.origin !== pending.callbackOrigin ||
        typeof payload !== 'object' ||
        payload === null ||
        Array.isArray(payload) ||
        !('type' in payload) ||
        payload.type !== 'SMARTSALES_REAL_TIKTOK_OAUTH_CALLBACK' ||
        !('provider' in payload) ||
        (payload.provider !== 'tiktok' && payload.provider !== 'tiktokshop')
      )
        return

      pending.popup.close()
      tiktokOAuthPopup.current = null
      if (payload.provider === 'tiktok' && !tiktokBusinessEnabled) {
        onNotify(
          t('Tích hợp TikTok Business đang tạm ngưng.', 'TikTok Business is currently disabled.'),
          'error',
        )
        return
      }

      if (!('ok' in payload) || payload.ok !== true) {
        const message =
          'error' in payload && typeof payload.error === 'string'
            ? payload.error
            : t('Kết nối OAuth thất bại.', 'OAuth connection failed.')
        onNotify(message, 'error')
        return
      }

      if (payload.provider === 'tiktok') {
        const openId =
          'openId' in payload && typeof payload.openId === 'string' ? payload.openId : ''
        if (!openId) {
          onNotify(
            t('TikTok không trả về mã tài khoản.', 'TikTok did not return an account ID.'),
            'error',
          )
          return
        }
        const shopId = `tt_${openId.slice(-10)}`
        const accountName =
          'accountName' in payload && typeof payload.accountName === 'string'
            ? payload.accountName
            : 'TikTok Business'
        finalizeAccountAndSyncInbox({
          shopId,
          accountName,
          categoryName: 'Thời trang',
          accountType: 'business',
          loginEmail: openId,
        })
        onNotify(
          t(
            `Đã xác thực OAuth thật với TikTok Business: ${accountName}!`,
            `Completed real OAuth with TikTok Business: ${accountName}!`,
          ),
        )
      } else if (payload.provider === 'tiktokshop') {
        const shopCipher =
          'shopCipher' in payload && typeof payload.shopCipher === 'string'
            ? payload.shopCipher
            : ''
        if (!shopCipher) {
          onNotify(
            t('TikTok Shop không trả về mã cửa hàng.', 'TikTok Shop did not return a shop ID.'),
            'error',
          )
          return
        }
        const shopId = `tts_${shopCipher}`
        const accountName =
          'accountName' in payload && typeof payload.accountName === 'string'
            ? payload.accountName
            : 'TikTok Shop'
        setTiktokTab('shop')
        setPendingPosShop({
          shopId,
          accountName,
          categoryName: 'Thời trang',
          loginEmail: shopCipher,
        })
        onNotify(
          t(
            `Đã ủy quyền OAuth thật cho TikTok Shop "${accountName}". Hãy chọn Kho hàng và bấm "Kết nối với POS" (Bước 7)!`,
            `Authorized real TikTok Shop "${accountName}". Select warehouse and click "Connect to POS"!`,
          ),
        )
      }
    }
    window.addEventListener('message', onPopupMessage)
    return () => window.removeEventListener('message', onPopupMessage)
  }, [onNotify, onSynced, t]) // eslint-disable-line react-hooks/exhaustive-deps
  return {
    ...previous,
    mode,
    onClose,
    onOpenIntegrations,
    onSynced,
    onNotify,
    load,
    finalizeAccountAndSyncInbox,
  }
}
