import { useState } from 'react'
import { Modal } from '../../components/shared'
import { ArrowLeft, RefreshCw } from 'lucide-react'
import { OPS } from '../../components/operationsClasses'
import { INV, INV_WS } from '../../components/inventoryShellClasses'
import { Link, useSearchParams } from 'react-router-dom'
import { dateTime } from '../../lib/operationDomain'
import { Panel, Table } from './ui/InventoryPrimitives'
import type { useInventoryDerived } from './useInventoryDerived'
import type { useInventoryPageController } from './useInventoryPageController'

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
      (row.locationId ?? '') === (params.get('location') ?? ''),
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
    <main className={`${OPS.page} ${INV.page}`}>
      <Link
        className="flex min-h-[36px] w-fit items-center gap-[5px] text-[13px] font-semibold text-brand-primary hover:underline hover:underline-offset-[3px] max-[740px]:min-h-[44px]"
        to="/inventory/stock"
        replace
      >
        <ArrowLeft size={16} aria-hidden="true" /> {t('Quay lại tồn kho', 'Back to stock')}
      </Link>
      <header className={INV_WS.header}>
        <div className={INV_WS.heading}>
          <h1>{t('Chi tiết lô FEFO', 'FEFO lot details')}</h1>
          {balance && sku && (
            <p className="mt-2 mb-0 flex flex-wrap gap-x-[18px] gap-y-[6px] text-[14px] [overflow-wrap:anywhere]">
              <strong>
                {sku.name} · {sku.sku}
              </strong>
              <span className="text-ink-secondary">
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
        <div className={INV.error} role="alert">
          {error}
        </div>
      )}
      {!balance || !sku ? (
        <p role="status">
          {t('Không tìm thấy tồn kho tại vị trí này.', 'Stock not found at this location.')}
        </p>
      ) : (
        <>
          <dl
            className={`${INV.panel} ${INV_WS.stockMetrics} !mb-4 [&>div:nth-child(2)_dd]:text-brand-primary`}
          >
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
              <p className="bg-[#f7f7fc] px-[18px] py-3 text-[13px] leading-[1.6] text-[#515873]">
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
                  <tr key={lot.id}>
                    <td>
                      <span
                        className={
                          index === 0
                            ? 'inline-block rounded-[6px] bg-brand-primary-light px-[9px] py-[3px] font-[650] text-brand-primary'
                            : undefined
                        }
                      >
                        #{index + 1}
                      </span>
                    </td>
                    <td>
                      <button
                        className="group/lot grid min-h-[44px] gap-[2px] text-left font-semibold"
                        onClick={() => setLotId(lot.id)}
                        aria-label={t('Xem lô ', 'View lot ') + lot.id}
                      >
                        {lot.id.length > 12 ? lot.id.slice(0, 8) + '…' : lot.id}
                        <span className="text-[12px] text-brand-primary group-hover/lot:underline">
                          {t('Xem chi tiết', 'View details')}
                        </span>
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
                        className="mt-1 block h-[7px] w-[76px] max-w-full accent-[#198465]"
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
                <dl className="my-4 grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-x-[14px] gap-y-3 border-y border-surface-border py-4 leading-[1.5] [overflow-wrap:anywhere] [&_dd]:m-0 [&_dd]:font-[550] [&_dt]:text-ink-secondary">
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
                <p className={INV.note}>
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
