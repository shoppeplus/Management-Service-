import { connectTikTokShopAccount, listPublicTikTokShops } from '../../../lib/tiktokShops'
import { inboxService } from '../../../services/inboxService'
import type { InboxData } from '../../../types/inbox'
import { DEFAULT_AD_ACCOUNTS } from '../channelOptions'
import { useChannelOAuth } from './useChannelOAuth'
import type { Props } from './Props'

export function useShopAdvertising({
  mode,
  onClose,
  onOpenIntegrations,
  onSynced,
  onNotify,
}: Props) {
  const previous = useChannelOAuth({
    mode,
    onClose,
    onOpenIntegrations,
    onSynced,
    onNotify,
  })
  const {
    t,
    embeddedShops,
    setEmbeddedShops,
    pendingPosShop,
    setPendingPosShop,
    selectedWarehouse,
    selectedPosCategory,
    adsTargetShopId,
    setAdsTargetShopId,
    setAdsStep,
    setAdsConsentChecked,
    adAccountList,
    setAdAccountList,
    selectedAdAccountIds,
    setSelectedAdAccountIds,
    setShowNewAdForm,
    newAdId,
    setNewAdId,
    newAdName,
    setNewAdName,
    finalizeAccountAndSyncInbox,
  } = previous

  const handleCompletePosConnection = () => {
    if (mode !== 'demo' || !pendingPosShop) return
    const normalizedId = pendingPosShop.shopId.startsWith('tts_')
      ? pendingPosShop.shopId
      : `tts_${pendingPosShop.shopId.replace(/^tiktok-shop-/, '')}`
    finalizeAccountAndSyncInbox({
      shopId: normalizedId,
      accountName: pendingPosShop.accountName,
      categoryName: selectedPosCategory,
      accountType: 'shop',
      loginEmail: pendingPosShop.loginEmail,
      warehouseName: selectedWarehouse,
    })
    onNotify(
      t(
        `Đã kết nối TikTok Shop "${pendingPosShop.accountName}" với POS (${selectedWarehouse}) thành công!`,
        `Connected TikTok Shop "${pendingPosShop.accountName}" to POS (${selectedWarehouse})!`,
      ),
    )
    setPendingPosShop(null)
  }

  const openTikTokAdsModal = (shopId: string) => {
    if (mode !== 'demo') return
    const target = embeddedShops.find((s) => s.shopId === shopId)
    setAdsTargetShopId(shopId)
    setAdsStep('authorize')
    setAdsConsentChecked(true)
    if (target && target.linkedAdAccounts.length > 0) {
      const existingIds = target.linkedAdAccounts.map((item) => item.split(' ')[0])
      setSelectedAdAccountIds(existingIds)
    } else {
      setSelectedAdAccountIds([DEFAULT_AD_ACCOUNTS[0].id, DEFAULT_AD_ACCOUNTS[1].id])
    }
  }

  const handleCreateCustomAdAccount = () => {
    const cleanId = newAdId.trim()
    const cleanName = newAdName.trim()
    if (!cleanId || !cleanName) return
    if (!adAccountList.some((a) => a.id === cleanId)) {
      setAdAccountList((prev) => [{ id: cleanId, name: cleanName }, ...prev])
    }
    setSelectedAdAccountIds((prev) => (prev.includes(cleanId) ? prev : [cleanId, ...prev]))
    setNewAdId('')
    setNewAdName('')
    setShowNewAdForm(false)
  }

  const handleSaveTikTokAdsConnection = () => {
    if (mode !== 'demo' || !adsTargetShopId) return
    const targetShop = embeddedShops.find((s) => s.shopId === adsTargetShopId)
    if (!targetShop) return
    const chosenLabels = adAccountList
      .filter((a) => selectedAdAccountIds.includes(a.id))
      .map((a) => `${a.id} (${a.name})`)
    const { shops } = connectTikTokShopAccount({
      shopId: targetShop.shopId,
      accountName: targetShop.accountName,
      categoryName: targetShop.categoryName ?? 'Thời trang',
      accountType: 'business',
      loginEmail: targetShop.loginEmail ?? undefined,
      linkedAdAccounts: chosenLabels,
    })
    setEmbeddedShops(listPublicTikTokShops(shops))

    if (chosenLabels.length > 0) {
      void inboxService.load().then((currentInbox) => {
        const firstAd = adAccountList.find((a) => selectedAdAccountIds.includes(a.id))
        const adId = firstAd?.id ?? '7238896493485375490'
        const convId = `conv-tt-ads-${targetShop.shopId}-${adId.slice(-4)}`
        if (currentInbox.conversations.some((c) => c.id === convId)) return
        const nowIso = new Date().toISOString()
        const newConv: InboxData['conversations'][number] = {
          id: convId,
          customerId: currentInbox.customers[1]?.id ?? 'CUS-002',
          channel: 'tiktok',
          shopId: targetShop.shopId,
          category: targetShop.categoryName ?? 'Thời trang',
          status: 'open',
          priority: 'high',
          assigneeId: 'agent-linh',
          teamId: 'team-sales',
          subject: `[TikTok Messaging Ads · ID QC: ${adId}] Khách nhấp từ Quảng cáo TikTok (${firstAd?.name ?? 'TikTok Ads'})`,
          unread: 1,
          lastMessageAt: nowIso,
          dueAt: nowIso,
          sourceUrl: `https://ads.tiktok.com/i18n/perf?aadvid=${adId}`,
          tags: [
            targetShop.categoryName ?? 'Thời trang',
            targetShop.shopId,
            'Nguồn QC TikTok',
            `Ad ID: ${adId}`,
          ],
          mentioned: false,
          bot: false,
          messages: [
            {
              id: `${convId}-m1`,
              type: 'incoming',
              text: `[Ads Preview · Nguồn quảng cáo TikTok ID ${adId} - ${firstAd?.name ?? 'Camp 01'}] Shop ơi mình thấy video quảng cáo sản phẩm này trên TikTok, tư vấn giúp mình giá và ưu đãi nhé!`,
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
          window.localStorage.setItem(
            'smartsales.inbox.demo.tiktok.v4',
            JSON.stringify(updatedInbox),
          )
        } catch {
          // ignore
        }
        onSynced(updatedInbox)
      })
    }

    onNotify(
      t(
        `Đã liên kết ${chosenLabels.length} tài khoản quảng cáo TikTok Ads với "${targetShop.accountName}"!`,
        `Linked ${chosenLabels.length} TikTok Ad accounts to "${targetShop.accountName}"!`,
      ),
    )
    setAdsTargetShopId(null)
  }
  return {
    ...previous,
    mode,
    onClose,
    onOpenIntegrations,
    onSynced,
    onNotify,
    handleCompletePosConnection,
    openTikTokAdsModal,
    handleCreateCustomAdAccount,
    handleSaveTikTokAdsConnection,
  }
}
