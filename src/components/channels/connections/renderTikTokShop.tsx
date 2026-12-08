import { ExternalLink, Settings2 } from 'lucide-react'
import { TikTokShopBagIcon } from '../channelConstants'
import type { ChannelConnectionsViewState } from './useChannelConnectionsModel'
import { renderShopAuthorization } from './renderShopAuthorization'
import { renderShopWarehouse } from './renderShopWarehouse'

export function renderTikTokShop(model: ChannelConnectionsViewState) {
  const { t, busy, showShopConfig, setShowShopConfig, pendingPosShop, openRealTikTokOAuthWindow } =
    model
  return (
    <div
      style={{
        textAlign: 'center',
        padding: '32px 16px 12px',
        maxWidth: '580px',
        margin: '0 auto',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '16px',
          marginBottom: '20px',
        }}
      >
        <div
          style={{
            width: '54px',
            height: '54px',
            borderRadius: '50%',
            background: '#fff',
            border: '1px solid #eef0f4',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: '0 4px 14px rgba(0,0,0,0.06)',
          }}
        >
          <div
            style={{
              width: '38px',
              height: '38px',
              borderRadius: '50%',
              background: '#1d6bf3',
              color: '#fff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontWeight: 800,
              fontSize: '18px',
            }}
          >
            ⚡
          </div>
        </div>
        <span style={{ color: '#2563eb', fontSize: '18px', fontWeight: 600 }}>⇄</span>
        <div
          style={{
            width: '54px',
            height: '54px',
            borderRadius: '50%',
            background: '#fff',
            border: '1px solid #eef0f4',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: '0 4px 14px rgba(0,0,0,0.06)',
          }}
        >
          <TikTokShopBagIcon size={38} />
        </div>
      </div>
      <h4
        style={{
          fontSize: '19px',
          fontWeight: 600,
          color: '#374151',
          margin: '0 0 8px',
        }}
      >
        {t('Kết nối SmartSales với TikTok Shop', 'Connect SmartSales with TikTok Shop')}
      </h4>
      <p
        style={{
          fontSize: '13.5px',
          color: '#6b7280',
          margin: '0 auto 18px',
          maxWidth: '400px',
          lineHeight: 1.5,
        }}
      >
        {t(
          'Mở trực tiếp trang ủy quyền thật services.tiktokshop.com/open/authorize để đăng nhập TikTok Shop Seller Center.',
          'Open services.tiktokshop.com/open/authorize directly to sign in with TikTok Shop Seller Center.',
        )}
      </p>

      {!pendingPosShop ? (
        <>
          <div style={{ marginBottom: '14px' }}>
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => void openRealTikTokOAuthWindow('shop')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '10px',
                width: '330px',
                maxWidth: '100%',
                padding: '10px 20px',
                borderRadius: '6px',
                border: '1px solid #d1d5db',
                background: '#fff',
                color: '#374151',
                fontWeight: 600,
                fontSize: '14px',
                cursor: 'pointer',
                boxShadow: '0 1px 2px rgba(0,0,0,0.04)',
              }}
            >
              <TikTokShopBagIcon size={20} />
              <span>
                {busy === 'oauth-shop'
                  ? t('Đang mở TikTok Shop OAuth thật…', 'Opening TikTok Shop OAuth…')
                  : t('Kết nối với tài khoản TikTok', 'Connect with TikTok account')}
              </span>
              <ExternalLink size={14} style={{ color: '#6b7280' }} />
            </button>
          </div>

          <div>
            <button
              type="button"
              onClick={() => setShowShopConfig((v) => !v)}
              style={{
                background: 'none',
                border: 'none',
                color: '#2563eb',
                fontSize: '12.5px',
                fontWeight: 600,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
              }}
            >
              <Settings2 size={14} />
              <span>
                {showShopConfig
                  ? 'Ẩn cấu hình ứng dụng TikTok Shop'
                  : 'Cấu hình ứng dụng TikTok Shop'}
              </span>
            </button>
          </div>

          {showShopConfig && renderShopAuthorization(model)}
        </>
      ) : (
        /* BƯỚC 7: Kết nối với POS (Chọn Cửa hàng & Kho hàng) */
        renderShopWarehouse(model)
      )}
    </div>
  )
}
