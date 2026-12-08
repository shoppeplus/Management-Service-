import type { ChannelConnectionsViewState } from './useChannelConnectionsModel'
import { renderAdsConsent } from './renderAdsConsent'
import { renderAdsConfirmation } from './renderAdsConfirmation'
import { renderAdsAccounts } from './renderAdsAccounts'

export function renderAdsSetup(model: ChannelConnectionsViewState) {
  const { t, setAdsTargetShopId, adsStep } = model
  return (
    <div
      style={{
        background: '#fff',
        border: '2px solid #2563eb',
        borderRadius: '12px',
        padding: '18px 22px',
        marginBottom: '16px',
        boxShadow: '0 8px 24px rgba(37,99,235,0.1)',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: '12px',
        }}
      >
        <strong style={{ fontSize: '16px', color: '#111827' }}>
          {t(
            'Cài đặt TikTok Ads (Bước 5 · Kết nối tài khoản quảng cáo TikTok)',
            'TikTok Ads Settings (Step 5 · Link TikTok Ad Accounts)',
          )}
        </strong>
        <button
          type="button"
          onClick={() => setAdsTargetShopId(null)}
          style={{
            background: 'none',
            border: 'none',
            fontSize: '16px',
            cursor: 'pointer',
            color: '#6b7280',
          }}
        >
          ✕
        </button>
      </div>

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '16px',
          marginBottom: '16px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <span
            style={{
              width: '26px',
              height: '26px',
              borderRadius: '6px',
              background: adsStep !== 'select_accounts' ? '#2563eb' : '#16a34a',
              color: '#fff',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '12px',
              fontWeight: 700,
            }}
          >
            {adsStep === 'select_accounts' ? '✓' : '1'}
          </span>
          <span
            style={{
              fontSize: '13px',
              fontWeight: adsStep !== 'select_accounts' ? 700 : 500,
            }}
          >
            {t('Uỷ quyền', 'Authorize')}
          </span>
        </div>
        <div style={{ width: '50px', height: '1px', background: '#d1d5db' }} />
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <span
            style={{
              width: '26px',
              height: '26px',
              borderRadius: '6px',
              background: adsStep === 'select_accounts' ? '#2563eb' : '#e5e7eb',
              color: adsStep === 'select_accounts' ? '#fff' : '#6b7280',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '12px',
              fontWeight: 700,
            }}
          >
            2
          </span>
          <span
            style={{
              fontSize: '13px',
              fontWeight: adsStep === 'select_accounts' ? 700 : 500,
            }}
          >
            {t('Chọn tài khoản QC', 'Select Ad Accounts')}
          </span>
        </div>
      </div>

      {adsStep === 'authorize' && renderAdsConsent(model)}

      {adsStep === 'confirm_oauth' && renderAdsConfirmation(model)}

      {adsStep === 'select_accounts' && renderAdsAccounts(model)}
    </div>
  )
}
