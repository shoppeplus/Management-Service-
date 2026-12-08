import type { ChannelConnectionsViewState } from './useChannelConnectionsModel'

export function renderShopAuthorization(model: ChannelConnectionsViewState) {
  const { shopAppKey, setShopAppKey, shopAppSecret, setShopAppSecret } = model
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
            App Key (Khóa ứng dụng)
          </label>
          <input
            type="text"
            value={shopAppKey}
            onChange={(e) => setShopAppKey(e.target.value)}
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
            App Secret (Khóa bí mật)
          </label>
          <input
            type="password"
            value={shopAppSecret}
            onChange={(e) => setShopAppSecret(e.target.value)}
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
    </div>
  )
}
