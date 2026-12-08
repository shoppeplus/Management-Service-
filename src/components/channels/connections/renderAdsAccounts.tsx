import { Plus, Search } from 'lucide-react'
import type { ChannelConnectionsViewState } from './useChannelConnectionsModel'

export function renderAdsAccounts(model: ChannelConnectionsViewState) {
  const {
    t,
    selectedAdAccountIds,
    setSelectedAdAccountIds,
    adSearchQuery,
    setAdSearchQuery,
    showNewAdForm,
    setShowNewAdForm,
    newAdId,
    setNewAdId,
    newAdName,
    setNewAdName,
    handleCreateCustomAdAccount,
    handleSaveTikTokAdsConnection,
    filteredAdAccounts,
  } = model
  return (
    <div>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '10px',
          marginBottom: '10px',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            flex: 1,
            border: '1px solid #d1d5db',
            borderRadius: '6px',
            padding: '6px 10px',
            background: '#f9fafb',
          }}
        >
          <Search size={14} />
          <input
            type="text"
            value={adSearchQuery}
            onChange={(e) => setAdSearchQuery(e.target.value)}
            placeholder={t('Tìm kiếm tài khoản quảng cáo', 'Search ad accounts')}
            style={{
              border: 'none',
              background: 'transparent',
              outline: 'none',
              width: '100%',
              fontSize: '13px',
            }}
          />
        </div>
        <button
          type="button"
          className="button button-secondary"
          onClick={() => setShowNewAdForm((v) => !v)}
        >
          <Plus size={13} />
          {t('Tạo mới', 'Create new')}
        </button>
      </div>

      {showNewAdForm && (
        <div
          style={{
            display: 'flex',
            gap: '8px',
            marginBottom: '10px',
            background: '#f8fafc',
            padding: '8px',
            borderRadius: '6px',
            border: '1px solid #e2e8f0',
          }}
        >
          <input
            type="text"
            value={newAdId}
            onChange={(e) => setNewAdId(e.target.value)}
            placeholder="ID Tài khoản QC (VD: 7388123456789)"
            style={{
              flex: 1,
              padding: '6px 8px',
              border: '1px solid #d1d5db',
              borderRadius: '5px',
              fontSize: '12.5px',
            }}
          />
          <input
            type="text"
            value={newAdName}
            onChange={(e) => setNewAdName(e.target.value)}
            placeholder="Tên tài khoản QC"
            style={{
              flex: 1,
              padding: '6px 8px',
              border: '1px solid #d1d5db',
              borderRadius: '5px',
              fontSize: '12.5px',
            }}
          />
          <button
            type="button"
            className="button button-primary"
            onClick={handleCreateCustomAdAccount}
          >
            {t('Thêm', 'Add')}
          </button>
        </div>
      )}

      <div
        style={{
          border: '1px solid #e5e7eb',
          borderRadius: '8px',
          overflow: 'hidden',
          marginBottom: '12px',
        }}
      >
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '36px 1fr 1fr',
            padding: '8px 12px',
            background: '#f9fafb',
            fontWeight: 700,
            fontSize: '12.5px',
            borderBottom: '1px solid #e5e7eb',
          }}
        >
          <span />
          <span>{t('ID Tài khoản quảng cáo', 'Ad Account ID')}</span>
          <span>{t('Tên tài khoản QC', 'Ad Account Name')}</span>
        </div>
        {filteredAdAccounts.map((ad) => {
          const checked = selectedAdAccountIds.includes(ad.id)
          return (
            <label
              key={ad.id}
              style={{
                display: 'grid',
                gridTemplateColumns: '36px 1fr 1fr',
                padding: '9px 12px',
                fontSize: '13px',
                borderBottom: '1px solid #f3f4f6',
                background: checked ? '#eff6ff' : '#fff',
                cursor: 'pointer',
                alignItems: 'center',
              }}
            >
              <input
                type="checkbox"
                checked={checked}
                onChange={(e) => {
                  if (e.target.checked) {
                    setSelectedAdAccountIds((prev) => [...prev, ad.id])
                  } else {
                    setSelectedAdAccountIds((prev) => prev.filter((id) => id !== ad.id))
                  }
                }}
              />
              <code>{ad.id}</code>
              <span>{ad.name}</span>
            </label>
          )
        })}
      </div>

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <span style={{ fontSize: '12px', color: '#6b7280' }}>
          {t(
            'ⓘ Chọn Tài khoản quảng cáo mà bạn sẽ sử dụng để chạy quảng cáo.',
            'ⓘ Select the Ad Accounts you will use to run TikTok Messaging Ads.',
          )}
        </span>
        <button
          type="button"
          className="button button-primary"
          onClick={handleSaveTikTokAdsConnection}
        >
          {t('Tiếp tục', 'Continue')}
        </button>
      </div>
    </div>
  )
}
