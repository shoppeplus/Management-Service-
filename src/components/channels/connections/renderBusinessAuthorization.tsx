import type { ChannelConnectionsViewState } from './useChannelConnectionsModel'

export function renderBusinessAuthorization(model: ChannelConnectionsViewState) {
  const {
    bizPortalMode,
    setBizPortalMode,
    bizClientKey,
    setBizClientKey,
    bizClientSecret,
    setBizClientSecret,
    bizScope,
    setBizScope,
  } = model
  return (
    <div
      style={{
        marginTop: '14px',
        background: '#f8fafc',
        border: '1px solid #e2e8f0',
        borderRadius: '10px',
        padding: '14px 16px',
        textAlign: 'left',
        fontSize: '12.5px',
      }}
    >
      <div style={{ marginBottom: '10px' }}>
        <label
          style={{
            fontWeight: 700,
            color: '#1e293b',
            display: 'block',
            marginBottom: '4px',
          }}
        >
          Chọn cổng TikTok Developer bạn đã đăng ký ứng dụng Business:
        </label>
        <select
          value={bizPortalMode}
          onChange={(e) => setBizPortalMode(e.target.value as 'login_kit' | 'business_api')}
          style={{
            width: '100%',
            padding: '8px 10px',
            border: '1px solid #cbd5e1',
            borderRadius: '6px',
            background: '#fff',
            fontSize: '12.5px',
          }}
        >
          <option value="login_kit">
            1. developers.tiktok.com (TikTok Login Kit / v2/auth/authorize)
          </option>
          <option value="business_api">
            2. business-api.tiktok.com (TikTok for Business Portal / portal/auth)
          </option>
        </select>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: '10px',
          marginBottom: '10px',
        }}
      >
        <div>
          <label
            style={{
              fontWeight: 600,
              color: '#334155',
              display: 'block',
              marginBottom: '4px',
            }}
          >
            {bizPortalMode === 'business_api'
              ? 'App ID (business-api.tiktok.com)'
              : 'Client Key (developers.tiktok.com)'}
          </label>
          <input
            type="text"
            value={bizClientKey}
            onChange={(e) => setBizClientKey(e.target.value)}
            placeholder="Nhập Client Key / App ID thật"
            style={{
              width: '100%',
              padding: '7px 10px',
              border: '1px solid #cbd5e1',
              borderRadius: '6px',
              background: '#fff',
            }}
          />
        </div>
        <div>
          <label
            style={{
              fontWeight: 600,
              color: '#334155',
              display: 'block',
              marginBottom: '4px',
            }}
          >
            Client Secret / App Secret
          </label>
          <input
            type="password"
            value={bizClientSecret}
            onChange={(e) => setBizClientSecret(e.target.value)}
            placeholder="Nhập Client Secret thật"
            style={{
              width: '100%',
              padding: '7px 10px',
              border: '1px solid #cbd5e1',
              borderRadius: '6px',
              background: '#fff',
            }}
          />
        </div>
      </div>

      {bizPortalMode === 'login_kit' && (
        <div style={{ marginBottom: '10px' }}>
          <label
            style={{
              fontWeight: 600,
              color: '#334155',
              display: 'block',
              marginBottom: '4px',
            }}
          >
            Scopes (Quyền yêu cầu trên developers.tiktok.com)
          </label>
          <input
            type="text"
            value={bizScope}
            onChange={(e) => setBizScope(e.target.value)}
            placeholder="user.info.basic"
            style={{
              width: '100%',
              padding: '7px 10px',
              border: '1px solid #cbd5e1',
              borderRadius: '6px',
              background: '#fff',
            }}
          />
        </div>
      )}
    </div>
  )
}
