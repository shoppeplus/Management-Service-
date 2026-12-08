import { ExternalLink, Settings2 } from 'lucide-react'
import { ChannelIcon } from '../../shared'
import type { ChannelConnectionsViewState } from './useChannelConnectionsModel'
import { renderBusinessConfiguration } from './renderBusinessConfiguration'
import { renderBusinessAuthorization } from './renderBusinessAuthorization'

export function renderTikTokBusiness(model: ChannelConnectionsViewState) {
  const { t, busy, showBizConfig, setShowBizConfig, openRealTikTokOAuthWindow } = model
  return (
    <div
      style={{
        textAlign: 'center',
        padding: '32px 16px 12px',
        maxWidth: '580px',
        margin: '0 auto',
      }}
    >
      {renderBusinessConfiguration()}
      <h4
        style={{
          fontSize: '19px',
          fontWeight: 600,
          color: '#374151',
          margin: '0 0 8px',
        }}
      >
        {t('Kết nối SmartSales với TikTok Business', 'Connect SmartSales with TikTok Business')}
      </h4>
      <p
        style={{
          fontSize: '13.5px',
          color: '#6b7280',
          margin: '0 auto 18px',
          maxWidth: '420px',
          lineHeight: 1.5,
        }}
      >
        {t(
          'Mở trực tiếp cổng OAuth thật của TikTok để đăng nhập bằng tài khoản TikTok Business của bạn.',
          'Open TikTok real OAuth portal to sign in with your TikTok Business account.',
        )}
      </p>

      <div style={{ marginBottom: '14px' }}>
        <button
          type="button"
          disabled={busy !== null}
          onClick={() => void openRealTikTokOAuthWindow('business')}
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
          <ChannelIcon channel="tiktok" size={18} />
          <span>
            {busy === 'oauth-business'
              ? t('Đang mở TikTok OAuth thật…', 'Opening real TikTok OAuth…')
              : t('Kết nối với Tài khoản TikTok', 'Connect with TikTok Account')}
          </span>
          <ExternalLink size={14} style={{ color: '#6b7280' }} />
        </button>
      </div>

      <div>
        <button
          type="button"
          onClick={() => setShowBizConfig((v) => !v)}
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
            {showBizConfig
              ? 'Ẩn cấu hình ứng dụng TikTok Business'
              : 'Cấu hình ứng dụng TikTok Business'}
          </span>
        </button>
      </div>

      {showBizConfig && renderBusinessAuthorization(model)}
    </div>
  )
}
