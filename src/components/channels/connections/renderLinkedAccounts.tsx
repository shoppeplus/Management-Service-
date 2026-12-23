import { Megaphone, ShieldCheck, Trash2, Warehouse } from 'lucide-react'
import type { ChannelConnectionsViewState } from './useChannelConnectionsModel'
import { CONN, connectionStateClass } from '../../inboxSalesClasses'

export function renderLinkedAccounts(model: ChannelConnectionsViewState) {
  const { t, embeddedShops, openTikTokAdsModal, handleRemoveTikTokShop } = model
  return (
    <section className={CONN.group}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: '10px',
        }}
      >
        <h3 style={{ margin: 0 }}>
          <ShieldCheck size={16} />
          {t(
            `Bảng điều khiển · Tài khoản TikTok đã kết nối (${embeddedShops.length})`,
            `Dashboard · Connected TikTok accounts (${embeddedShops.length})`,
          )}
        </h3>
      </div>
      <div className={CONN.platform}>
        {embeddedShops.map((s) => (
          <div className={CONN.account} key={s.shopId}>
            <div>
              <strong>{s.accountName}</strong>
              <span className={connectionStateClass('connected')}>
                {s.accountType === 'business'
                  ? t('TikTok Business · Đã kết nối', 'TikTok Business · Connected')
                  : t('TikTok Shop · Đã kết nối', 'TikTok Shop · Connected')}
              </span>
              <small>
                <code>{s.shopId}</code>
                {s.loginEmail ? ` · ${s.loginEmail}` : ''}
                {s.categoryName ? ` · ${t('Danh mục', 'Category')}: ${s.categoryName}` : ''}
                {s.warehouseName ? (
                  <span>
                    {' · '}
                    <Warehouse size={11} style={{ verticalAlign: 'middle' }} /> {s.warehouseName}
                  </span>
                ) : null}
              </small>
              {s.accountType === 'business' && s.linkedAdAccounts.length > 0 && (
                <small style={{ color: '#2563eb', display: 'block', marginTop: '2px' }}>
                  🎯 TikTok Ads: {s.linkedAdAccounts.join(', ')}
                </small>
              )}
            </div>
            <div
              className={CONN.actions}
              style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
            >
              {s.accountType === 'business' && (
                <button
                  type="button"
                  className="button button-secondary"
                  onClick={() => openTikTokAdsModal(s.shopId)}
                  title={t(
                    'Bước 5: Kết nối với tài khoản quảng cáo TikTok Ads',
                    'Step 5: Link TikTok Ads account',
                  )}
                >
                  <Megaphone size={13} />
                  <span>
                    {s.linkedAdAccounts.length > 0
                      ? t('Cài đặt TikTok Ads', 'TikTok Ads Settings')
                      : t('Kết nối TikTok Ads', 'Connect TikTok Ads')}
                  </span>
                </button>
              )}
              <button
                type="button"
                className="icon-button"
                title={t('Gỡ kết nối tài khoản', 'Disconnect account')}
                onClick={() => handleRemoveTikTokShop(s.shopId)}
              >
                <Trash2 size={14} />
              </button>
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}
