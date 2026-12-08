import type { ChannelConnectionsViewState } from './useChannelConnectionsModel'

export function renderAdsConsent(model: ChannelConnectionsViewState) {
  const { t, setAdsStep, adsConsentChecked, setAdsConsentChecked } = model
  return (
    <div>
      <div
        style={{
          background: '#111319',
          color: '#fff',
          borderRadius: '8px',
          padding: '12px 16px',
          marginBottom: '12px',
          fontSize: '12.5px',
        }}
      >
        <div style={{ fontWeight: 700, marginBottom: '6px' }}>
          ♪ TikTok for Business · SmartSales TT is requesting permissions to:
        </div>
        <div style={{ color: '#cbd5e1', lineHeight: 1.6 }}>
          ✓ View Your Public Info (Read Public User Information - Required)
          <br />✓ Access Your Ad Account For: Reach &amp; Frequency, Ad Account Management, Ads
          Management, Reporting
        </div>
      </div>

      <label
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          gap: '8px',
          fontSize: '13px',
          color: '#374151',
          marginBottom: '14px',
          cursor: 'pointer',
        }}
      >
        <input
          type="checkbox"
          checked={adsConsentChecked}
          onChange={(e) => setAdsConsentChecked(e.target.checked)}
          style={{ marginTop: '3px' }}
        />
        <span>
          {t(
            'Sử dụng tính năng này đồng nghĩa với việc bạn đồng ý gửi sự kiện và thông tin đã được mã hoá về TikTok để tối ưu quảng cáo',
            'Using this feature means you agree to send encrypted events and conversion signals to TikTok for ad optimization',
          )}
        </span>
      </label>

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <span style={{ fontSize: '12px', color: '#6b7280' }}>
          {t(
            'ⓘ Bấm nút "Uỷ quyền", sau đó xác nhận "Confirm" để cấp quyền tài khoản quảng cáo.',
            'ⓘ Click "Authorize", then confirm permissions for your TikTok For Business account.',
          )}
        </span>
        <button
          type="button"
          className="button button-primary"
          disabled={!adsConsentChecked}
          onClick={() => setAdsStep('confirm_oauth')}
        >
          {t('Uỷ quyền', 'Authorize')}
        </button>
      </div>
    </div>
  )
}
