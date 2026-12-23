import { createMarketplaceStock } from '../marketplace-stock/service.mjs'

export async function channelSignals({ db, actor, scope, all, emit }) {
  const { userId } = actor
  const channels = await all(
    `SELECT c.id,c.account_name,c.channel,c.status FROM channel_connections c
 WHERE c.tenant_id=? AND c.status IN ('expired','error','disconnected') AND
 (?=1 OR EXISTS(SELECT 1 FROM channel_lead_allocations l WHERE l.tenant_id=c.tenant_id AND l.connection_id=c.id AND l.leader_id=?))`,
    Number(scope.admin),
    userId,
  )
  for (const row of channels)
    await emit(
      'channel_sync_error',
      row.channel + '.connection',
      row.id,
      row.account_name,
      'Kênh bán bị lỗi hoặc mất kết nối. Vui lòng kiểm tra lại.',
      'Channel error or disconnection. Check the connection.',
      '/inbox',
    )
  if (scope.admin) {
    for (const row of await all(`SELECT r.shop_id,r.shop_name FROM tiktokshop_shop_registry r
   WHERE r.tenant_id=? AND NOT EXISTS(SELECT 1 FROM tiktokshop_accounts a WHERE a.tenant_id=r.tenant_id AND a.shop_id=r.shop_id)`)) {
      await emit(
        'channel_sync_error',
        'tiktok.disconnected',
        row.shop_id,
        row.shop_name,
        'TikTok Shop đã ngắt kết nối.',
        'TikTok Shop disconnected.',
        '/inventory/channels',
      )
    }
    for (const row of await all(`SELECT e.account_id AS id,COALESCE(t.account_name,f.account_name) AS account_name,e.channel
   FROM notification_channel_expiries e
   LEFT JOIN tiktokshop_accounts t ON t.tenant_id=e.tenant_id AND t.shop_id=e.account_id AND e.channel='tiktok'
   LEFT JOIN facebook_pages f ON f.tenant_id=e.tenant_id AND f.page_id=e.account_id AND e.channel='messenger'
   WHERE e.tenant_id=? AND (t.shop_id IS NOT NULL OR f.page_id IS NOT NULL) AND datetime(e.expires_at)<=datetime('now','+3 days')`)) {
      await emit(
        'channel_sync_error',
        row.channel + '.expiry',
        row.id,
        row.account_name,
        'Quyền truy cập đã hết hạn hoặc còn dưới 3 ngày.',
        'Access expired or expires within 3 days.',
        '/inbox',
      )
    }
  }
  const shops = new Set(
    (await all('SELECT shop_id FROM tiktokshop_accounts WHERE tenant_id=?')).map(
      (row) => row.shop_id,
    ),
  )
  if (!shops.size) return
  let variants
  try {
    variants = (await createMarketplaceStock(db).reconciliation(actor)).variants
  } catch (error) {
    if (error.code === 'MODULE_DISABLED') return
    throw error
  }
  for (const row of variants) {
    const expected = row.publishableStock
    if (!shops.has(row.shopId) || !['OVERSOLD_RISK', 'UNDER_PUBLISHED'].includes(row.driftStatus))
      continue

    await emit(
      'channel_sync_error',
      'tiktok.stock',
      JSON.stringify([row.shopId, row.externalSkuId]),
      row.sku,
      `Tồn TikTok Shop là ${row.remoteQuantity}, tồn cần đăng là ${expected}.`,
      `TikTok Shop stock is ${row.remoteQuantity}, expected ${expected}.`,
      '/inventory/channels',
    )
  }
}
