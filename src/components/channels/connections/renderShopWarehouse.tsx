import { CheckCircle2 } from 'lucide-react'
import { PRODUCT_CATEGORY_TREE } from '../../../lib/productCategories'
import { ChannelIcon } from '../../shared'
import { WAREHOUSE_OPTIONS } from '../channelOptions'
import type { ChannelConnectionsViewState } from './useChannelConnectionsModel'

export function renderShopWarehouse(model: ChannelConnectionsViewState) {
  const {
    t,
    pendingPosShop,
    selectedWarehouse,
    setSelectedWarehouse,
    selectedPosCategory,
    setSelectedPosCategory,
    handleCompletePosConnection,
  } = model
  if (!pendingPosShop) return null
  return (
    <div
      style={{
        maxWidth: '340px',
        margin: '0 auto',
        textAlign: 'left',
        background: '#f8fafc',
        border: '1px solid #dbeafe',
        borderRadius: '10px',
        padding: '14px 16px',
      }}
    >
      <div
        style={{
          fontSize: '12px',
          fontWeight: 700,
          color: '#1d4ed8',
          marginBottom: '10px',
          display: 'flex',
          alignItems: 'center',
          gap: '6px',
        }}
      >
        <CheckCircle2 size={14} />
        <span>
          {t(
            'Bước 7: Chọn cửa hàng TikTok Shop & Kho hàng POS',
            'Step 7: Select TikTok Shop & POS Warehouse',
          )}
        </span>
      </div>

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          padding: '8px 11px',
          border: '1px solid #93c5fd',
          borderRadius: '6px',
          background: '#fff',
          marginBottom: '10px',
          fontSize: '13.5px',
          fontWeight: 600,
          color: '#111827',
        }}
      >
        <ChannelIcon channel="tiktok" size={16} />
        <span style={{ flex: 1 }}>{pendingPosShop.accountName}</span>
        <span style={{ fontSize: '11.5px', color: '#6b7280' }}>▾</span>
      </div>

      <div style={{ marginBottom: '10px' }}>
        <select
          aria-label={t('Chọn kho hàng POS', 'Select POS warehouse')}
          value={selectedWarehouse}
          onChange={(e) => setSelectedWarehouse(e.target.value)}
          style={{
            width: '100%',
            padding: '8px 10px',
            border: '1px solid #d1d5db',
            borderRadius: '6px',
            fontSize: '13px',
            background: '#fff',
            color: '#374151',
          }}
        >
          {WAREHOUSE_OPTIONS.map((w) => (
            <option key={w} value={w}>
              🏬 {w}
            </option>
          ))}
        </select>
      </div>

      <div style={{ marginBottom: '12px' }}>
        <select
          aria-label={t('Danh mục sản phẩm phụ trách', 'Product category')}
          value={selectedPosCategory}
          onChange={(e) => setSelectedPosCategory(e.target.value)}
          style={{
            width: '100%',
            padding: '8px 10px',
            border: '1px solid #d1d5db',
            borderRadius: '6px',
            fontSize: '13px',
            background: '#fff',
            color: '#374151',
          }}
        >
          {PRODUCT_CATEGORY_TREE.map((cat) => (
            <option key={cat.id} value={cat.name}>
              📦 Danh mục: {cat.name}
            </option>
          ))}
        </select>
      </div>

      <button
        type="button"
        onClick={handleCompletePosConnection}
        style={{
          width: '100%',
          padding: '10px 16px',
          borderRadius: '6px',
          border: 'none',
          background: '#2563eb',
          color: '#fff',
          fontWeight: 600,
          fontSize: '14px',
          cursor: 'pointer',
        }}
      >
        {t('Kết nối với POS (Connect to POS)', 'Connect to POS')}
      </button>
    </div>
  )
}
