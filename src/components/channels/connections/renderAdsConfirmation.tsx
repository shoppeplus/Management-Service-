import type { ChannelConnectionsViewState } from './useChannelConnectionsModel'

export function renderAdsConfirmation(model: ChannelConnectionsViewState) {
  const { setAdsStep } = model
  return (
    <div
      style={{
        border: '1px solid #e5e7eb',
        borderRadius: '8px',
        padding: '14px 16px',
        background: '#f9fafb',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: '10px',
        }}
      >
        <strong style={{ fontSize: '14px' }}>
          TikTok for Business · SmartSales TT is requesting permissions to:
        </strong>
        <span style={{ fontSize: '12px', color: '#2563eb' }}>⇄ Switch account</span>
      </div>
      <div
        style={{
          fontSize: '12.5px',
          color: '#374151',
          lineHeight: 1.7,
          marginBottom: '12px',
        }}
      >
        <div>
          ☑️ <strong>Reach &amp; Frequency</strong> (Create and Update Ad Groups, Inventory and
          Orders, Tools)
        </div>
        <div>
          ☑️ <strong>Ad Account Management</strong> (Ad Account Information)
        </div>
        <div>
          ☑️ <strong>Ads Management</strong> (Ads Preview &amp; Messaging Conversion Events)
        </div>
      </div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
        <button
          type="button"
          className="button button-secondary"
          onClick={() => setAdsStep('authorize')}
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={() => setAdsStep('select_accounts')}
          style={{
            background: '#fe2c55',
            color: '#fff',
            border: 'none',
            padding: '8px 18px',
            borderRadius: '6px',
            fontWeight: 600,
            fontSize: '13px',
            cursor: 'pointer',
          }}
        >
          Confirm
        </button>
      </div>
    </div>
  )
}
