import { ChannelIcon } from '../../shared'

export function renderBusinessConfiguration() {
  return (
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
        <div
          style={{
            width: '38px',
            height: '38px',
            borderRadius: '10px',
            background: '#111111',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <ChannelIcon channel="tiktok" size={22} />
        </div>
      </div>
    </div>
  )
}
