import { useState } from 'react'
import { Modal } from '../../components/shared'
import { ArrowLeft, RefreshCw } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { dateTime } from '../../lib/operationDomain'
import { Panel, Table } from './ui/InventoryPrimitives'
import type { useInventoryDerived } from './useInventoryDerived'
import type { useInventoryPageController } from './useInventoryPageController'
import './inventory-lots.css'

export function InventoryLotsPage({
  controller,
  derived,
}: {
  controller: ReturnType<typeof useInventoryPageController>
  derived: ReturnType<typeof useInventoryDerived>
}) {
  const [params] = useSearchParams()
  const { data, t, locale, loading, busy, error, refresh } = controller
  const balance = data?.balances.find(
    (row) =>
      row.skuId === params.get('sku') &&
      row.warehouseId === params.get('warehouse') &&
      (row.locationId ?? '') === params.get('location'),
  )
  const sku = data?.skus.find((item) => item.id === balance?.skuId)
  // The snapshot already orders remaining lots by warranty expiry, then receipt time.
  const lots = balance?.lots ?? []
  const [lotId, setLotId] = useState<string | null>(null)
  const active = lots.find((lot) => lot.id === lotId)
  const documents = new Map(data?.documents.map((doc) => [doc.id, doc]))
  const source = active?.sourceDocumentId ? documents.get(active.sourceDocumentId) : undefined
  const order = data?.purchaseOrders?.find((item) => item.id === source?.purchaseOrderId)
  const supplier = data?.suppliers.find(
    (item) => item.id === (source?.supplierId ?? order?.supplierId),
  )
  const received = new Intl.DateTimeFormat(locale === 'vi' ? 'vi-VN' : 'en-GB', {
    dateStyle: 'short',
    timeStyle: 'medium',
    hour12: false,
  })
  const stamp = (value: string) => received.format(new Date(value))
  const sources = {
    receipt: t('Nhập kho', 'Receipt'),
    transfer: t('Điều chuyển', 'Transfer'),
    return: t('Hàng hoàn', 'Return'),
    adjustment: t('Điều chỉnh', 'Adjustment'),
    count: t('Kiểm kê', 'Stock count'),
    backfill_estimated: t('Ước tính', 'Estimated'),
  }

  return (
    <main className="ops-page inventory-page">
      <Link className="inv-lots-link" to="/inventory/stock" replace>
        <ArrowLeft size={16} aria-hidden="true" /> {t('Quay lại tồn kho', 'Back to stock')}
      </Link>
      <header className="inv-workspace-header">
        <div className="inv-workspace-heading">
          <h1>{t('Chi tiết lô FEFO', 'FEFO lot details')}</h1>
          {balance && sku && (
            <p className="inv-lots-info">
              <strong>
                {sku.name} · {sku.sku}
              </strong>
              <span>
                {derived.warehouseName(balance.warehouseId)} · {t('Vị trí', 'Location')}{' '}
                {derived.locationName(balance.locationId)}
              </span>
            </p>
          )}
        </div>
        <button
          className="button button-secondary"
          disabled={busy || loading}
          onClick={() => void refresh()}
        >
          <RefreshCw size={15} aria-hidden="true" /> {t('Tải lại', 'Reload')}
        </button>
      </header>
      {error && (
        <div className="inv-error" role="alert">
          {error}
        </div>
      )}
      {!balance || !sku ? (
        <p role="status">
          {t('Không tìm thấy tồn kho tại vị trí này.', 'Stock not found at this location.')}
        </p>
      ) : (
        <>
          <dl className="inv-panel inv-stock-metrics inv-lot-totals">
            <div>
              <dt>
                {t('Tồn thực tế', 'On hand')} · {sku.unit}
              </dt>
              <dd>{balance.onHand}</dd>
            </div>
            <div>
              <dt>{t('Khả dụng', 'Available')}</dt>
              <dd>{balance.available}</dd>
            </div>
            <div>
              <dt>{t('Đang giữ', 'Reserved')}</dt>
              <dd>{balance.reserved}</dd>
            </div>
            <div>
              <dt>{t('Lô còn hàng', 'Open lots')}</dt>
              <dd>{lots.length}</dd>
            </div>
          </dl>
          <Panel title={t('Thứ tự ưu tiên xuất', 'Picking priority')}>
            {lots.length > 0 && (
              <p className="inv-lot-rule">
                {lots.some((lot) => lot.warrantyEndsAt)
                  ? t(
                      'Ưu tiên hạn bảo hành gần nhất, sau đó đến thời điểm nhập. Lô không có hạn xếp cuối.',
                      'Earliest warranty expiry first, then receipt time. Undated lots come last.',
                    )
                  : t(
                      'Các lô đều chưa có hạn bảo hành. Lô nhập trước được ưu tiên xuất trước.',
                      'No warranty expiries recorded. Earlier receipts are picked first.',
                    )}{' '}
                {t('Nếu vẫn trùng, hệ thống xếp theo mã lô.', 'Lot ID breaks any remaining ties.')}
              </p>
            )}
            <Table
              layout="operations"
              columns={[
                t('Ưu tiên', 'Priority'),
                t('Mã lô', 'Lot ID'),
                t('Phiếu nguồn', 'Source document'),
                t('Thời điểm nhập', 'Received'),
                t('Hạn bảo hành', 'Warranty expiry'),
                t('Đã nhập', 'Received qty'),
                t('Đã giảm', 'Net decrease'),
                t('Còn lại', 'Remaining'),
              ]}
              empty={
                lots.length
                  ? undefined
                  : t('Không còn lô nào tại vị trí này.', 'No remaining lots at this location.')
              }
            >
              {lots.map((lot, index) => {
                const doc = lot.sourceDocumentId ? documents.get(lot.sourceDocumentId) : undefined
                return (
                  <tr key={lot.id} className="inv-lot-row">
                    <td>
                      <span className={index === 0 ? 'inv-lot-first' : undefined}>
                        #{index + 1}
                      </span>
                    </td>
                    <td>
                      <button
                        className="inv-lot-open"
                        onClick={() => setLotId(lot.id)}
                        aria-label={t('Xem lô ', 'View lot ') + lot.id}
                      >
                        {lot.id.length > 12 ? lot.id.slice(0, 8) + '…' : lot.id}
                        <span>{t('Xem chi tiết', 'View details')}</span>
                      </button>
                    </td>
                    <td>
                      <strong>{doc?.number ?? '—'}</strong>
                      <small>{sources[lot.provenance]}</small>
                    </td>
                    <td>{stamp(lot.receivedAt)}</td>
                    <td>
                      {lot.warrantyEndsAt
                        ? dateTime(lot.warrantyEndsAt, locale)
                        : t('Không có hạn', 'No expiry')}
                    </td>
                    <td>{lot.quantityReceived}</td>
                    <td>{lot.quantityReceived - lot.quantityRemaining}</td>
                    <td>
                      <strong>
                        {lot.quantityRemaining} {sku.unit}
                      </strong>
                      <progress
                        value={lot.quantityRemaining}
                        max={lot.quantityReceived}
                        aria-label={t('Tỷ lệ còn lại', 'Remaining share')}
                      />
                    </td>
                  </tr>
                )
              })}
            </Table>
          </Panel>
          {active && (
            <Modal
              title={t('Truy xuất lô hàng', 'Lot traceability')}
              onClose={() => setLotId(null)}
            >
              <div className="modal-body">
                <strong>
                  {sku.name} · {sku.sku}
                </strong>
                <dl className="inv-lot-trace">
                  <dt>{t('Mã lô', 'Lot ID')}</dt>
                  <dd>{active.id}</dd>
                  {active.originLotId && (
                    <>
                      <dt>{t('Lô gốc', 'Original lot')}</dt>
                      <dd>{active.originLotId}</dd>
                    </>
                  )}
                  <dt>{t('Nguồn', 'Source')}</dt>
                  <dd>{sources[active.provenance]}</dd>
                  <dt>{t('Phiếu nguồn', 'Source document')}</dt>
                  <dd>
                    {source
                      ? source.number + ' · ' + derived.statusName(source.status)
                      : t('Chưa có thông tin', 'Unavailable')}
                  </dd>
                  {order && (
                    <>
                      <dt>{t('Đơn mua', 'Purchase order')}</dt>
                      <dd>{order.number}</dd>
                    </>
                  )}
                  {source?.reference && source.reference !== order?.number && (
                    <>
                      <dt>{t('Tham chiếu', 'Reference')}</dt>
                      <dd>{source.reference}</dd>
                    </>
                  )}
                  {supplier && (
                    <>
                      <dt>{t('Nhà cung cấp', 'Supplier')}</dt>
                      <dd>{supplier.name}</dd>
                    </>
                  )}
                  <dt>{t('Thời điểm nhập', 'Received')}</dt>
                  <dd>{stamp(active.receivedAt)}</dd>
                  <dt>{t('Hạn bảo hành', 'Warranty expiry')}</dt>
                  <dd>{active.warrantyEndsAt ? dateTime(active.warrantyEndsAt, locale) : '—'}</dd>
                  <dt>{t('Hạn BH nhà cung cấp', 'Supplier warranty expiry')}</dt>
                  <dd>
                    {active.supplierWarrantyEndsAt
                      ? dateTime(active.supplierWarrantyEndsAt, locale)
                      : '—'}
                  </dd>
                  <dt>{t('Còn lại / đã nhập', 'Remaining / received')}</dt>
                  <dd>
                    {active.quantityRemaining} / {active.quantityReceived} {sku.unit}
                  </dd>
                </dl>
                <p className="inv-note">
                  {t(
                    'Đã giảm là chênh lệch giữa số lượng nhập và số còn lại, bao gồm cả điều chuyển hoặc điều chỉnh nếu có.',
                    'Net decrease is received minus remaining quantity, including any transfers or adjustments.',
                  )}
                </p>
              </div>
            </Modal>
          )}
        </>
      )}
    </main>
  )
}
