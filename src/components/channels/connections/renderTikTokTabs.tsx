import type { ChannelConnectionsViewState } from './useChannelConnectionsModel'
import { renderTikTokBusiness } from './renderTikTokBusiness'
import { renderTikTokShop } from './renderTikTokShop'

export function renderTikTokTabs(model: ChannelConnectionsViewState) {
  const { t, tiktokBusinessEnabled, tiktokTab, setTiktokTab } = model
  return (
    <div
      style={{
        background: '#fff',
        border: '1px solid var(--border-subtle, #e6e4f0)',
        borderRadius: '12px',
        padding: '20px 24px 28px',
        marginBottom: '16px',
      }}
    >
      <strong
        style={{
          fontSize: '15px',
          color: '#374151',
          display: 'block',
          marginBottom: '14px',
        }}
      >
        {t('Thêm tài khoản TikTok', 'Add TikTok account')}
      </strong>
      <div
        role="tablist"
        aria-label={t('Chế độ kết nối TikTok', 'TikTok connection modes')}
        style={{
          display: 'flex',
          gap: '28px',
          borderBottom: '1px solid #e5e7eb',
        }}
      >
        {[
          ...(tiktokBusinessEnabled
            ? [{ id: 'business' as const, label: model.businessTabLabel }]
            : []),
          { id: 'shop' as const, label: model.shopTabLabel, badge: 'New' },
        ].map((tabItem) => {
          const active = tiktokTab === tabItem.id
          return (
            <button
              key={tabItem.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTiktokTab(tabItem.id as 'business' | 'shop')}
              style={{
                background: 'none',
                border: 'none',
                borderBottom: active ? '2px solid #2563eb' : '2px solid transparent',
                padding: '8px 4px 11px',
                fontWeight: active ? 600 : 500,
                color: active ? '#2563eb' : '#374151',
                cursor: 'pointer',
                fontSize: '14px',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                marginBottom: '-1px',
              }}
            >
              <span>{tabItem.label}</span>
              {tabItem.badge && (
                <span
                  style={{
                    color: '#ef4444',
                    fontSize: '11.5px',
                    fontStyle: 'italic',
                    fontWeight: 700,
                  }}
                >
                  {tabItem.badge}
                </span>
              )}
            </button>
          )
        })}
      </div>

      {/* TAB 1: TIKTOK BUSINESS MESSAGING — REAL OAUTH (tiktok.com/v2/auth/authorize or business-api.tiktok.com/portal/auth) */}
      {tiktokBusinessEnabled && tiktokTab === 'business' && renderTikTokBusiness(model)}

      {/* TAB 2: TIKTOK SHOP NEW — REAL OAUTH (services.tiktokshop.com/open/authorize) */}
      {tiktokTab === 'shop' && renderTikTokShop(model)}
    </div>
  )
}
