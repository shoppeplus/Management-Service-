import InventoryInsights from './InventoryInsights'
import { dateTime, money } from '../../lib/operationDomain'
import { Panel, Table } from './ui/InventoryPrimitives'
import type { useInventoryDerived } from './useInventoryDerived'
import type { useInventoryPageController } from './useInventoryPageController'

type Controller = ReturnType<typeof useInventoryPageController>
type Derived = ReturnType<typeof useInventoryDerived>

export function StockAndDocumentsPanels({
  controller,
  derived,
}: {
  controller: Controller
  derived: Derived
}) {
  const {
    data,
    t,
    locale,
    tab,
    busy,
    loading,
    inventoryEnabled,
    warehouseFilter,
    setQualityChange,
    setForm,
    setSelectedDocument,
    execute,
  } = controller
  const {
    balances,
    lowSkus,
    availableBySku,
    warehouseName,
    locationName,
    skuIds,
    canCreateStandaloneReceipt,
    empty,
    documents,
    statusName,
    typeName,
  } = derived
  const can = (action: string) => Boolean(data?.permissions.includes(action))
  if (!data) return null
  const actionButton = (kind: Parameters<typeof setForm>[0], action: string, label: string) =>
    can(action) && (
      <button
        className="button button-secondary"
        disabled={busy || loading || !inventoryEnabled}
        onClick={() => setForm(kind)}
      >
        {label}
      </button>
    )
  return (
    <>
      {tab === 'stock' && (
        <>
          <Panel
            title={t('Tồn theo SKU · kho · vị trí', 'Stock by SKU · warehouse · location')}
            action={
              <div className="inv-actions">
                {canCreateStandaloneReceipt &&
                  actionButton('document', 'document.create', t('Nhập thêm hàng', 'Receive stock'))}
                {actionButton('document', 'document.create', t('Tạo chứng từ', 'Create document'))}
              </div>
            }
          >
            <p className="inv-note inv-panel-note">
              {canCreateStandaloneReceipt
                ? t(
                    'Mua hàng bổ sung phải theo đơn mua đã được kế toán duyệt; phiếu nhập độc lập dành cho nghiệp vụ do chủ/quản trị viên xử lý. Nhận hàng khách trả theo đơn tại trang Đơn hàng.',
                    'Replenishment purchases must use a purchase order approved by accounting; standalone receipts are for owner/administrator-managed operations. Process customer returns from the Orders page.',
                  )
                : t(
                    'Mua hàng bổ sung: nhân viên bán gửi yêu cầu, quản lý lập đơn mua, kế toán duyệt rồi kho nhận theo đơn. Không tạo phiếu nhập độc lập; nhận hàng khách trả theo đơn tại trang Đơn hàng.',
                    'For replenishment, sales submits a request, the manager creates a purchase order, accounting approves it, then the warehouse receives against that order. Standalone receipts are unavailable; process customer returns from the Orders page.',
                  )}
            </p>
            <Table
              columns={[
                t('Hàng hóa', 'Item'),
                t('Kho / vị trí', 'Warehouse / location'),
                t('Thực tế', 'On hand'),
                t('Giữ chỗ', 'Reserved'),
                t('Lỗi / bảo hành', 'Damaged / warranty'),
                t('Khả dụng', 'Available'),
                t('Giá trị', 'Value'),
                t('Cảnh báo / phân loại', 'Alert / classification'),
              ]}
              empty={!balances.length ? empty : undefined}
            >
              {balances.map((balance) => {
                const sku = data.skus.find((item) => item.id === balance.skuId)
                const low = balance.available <= (sku?.reorderPoint ?? 0)
                return (
                  <tr key={`${balance.warehouseId}-${balance.locationId}-${balance.skuId}`}>
                    <td>
                      <strong>{sku?.name}</strong>
                      <small>
                        {sku?.sku} · {sku?.unit}
                      </small>
                    </td>
                    <td>
                      {warehouseName(balance.warehouseId)}
                      <small>{locationName(balance.locationId)}</small>
                    </td>
                    <td>{balance.onHand}</td>
                    <td>{balance.reserved}</td>
                    <td>
                      {balance.damaged ?? 0} / {balance.warranty ?? 0}
                    </td>
                    <td>
                      <strong className={low ? 'inv-warning-text' : ''}>{balance.available}</strong>
                    </td>
                    <td>{money(balance.inventoryValue, locale)}</td>
                    <td>
                      {balance.available <= 0 ? (
                        <span className="inv-tag inv-tag-warning">
                          {t('Hết khả dụng', 'Unavailable')}
                        </span>
                      ) : low ? (
                        <span className="inv-tag inv-tag-warning">
                          {t('Dưới / chạm mức tối thiểu', 'At / below minimum')}
                        </span>
                      ) : (
                        <span className="inv-tag">{t('Trong định mức', 'Within threshold')}</span>
                      )}
                      {can('quality.reclassify') && (
                        <button
                          className="inv-text-button"
                          disabled={busy || loading || !inventoryEnabled}
                          onClick={() => setQualityChange(balance)}
                        >
                          {t('Phân loại hàng', 'Classify stock')}
                        </button>
                      )}
                    </td>
                  </tr>
                )
              })}
            </Table>
          </Panel>
          {!!lowSkus.length && (
            <Panel title={t('Đề xuất bổ sung theo định mức', 'Replenishment by threshold')}>
              <p className="inv-note inv-panel-note">
                {t(
                  'Gợi ý quy tắc: mức tối đa − tồn khả dụng, chưa trừ đơn mua đang chờ. Cần kiểm tra nhu cầu trước khi đặt hàng.',
                  'Rule: maximum stock minus available stock, before pending purchases. Review demand before ordering.',
                )}
              </p>
              <div className="inv-reorder-list">
                {lowSkus.map((sku) => (
                  <div key={sku.id}>
                    <div>
                      <strong>{sku.name}</strong>
                      <small>
                        {sku.sku} · {t('Tối thiểu', 'Minimum')} {sku.reorderPoint} /{' '}
                        {t('Tối đa', 'Maximum')} {sku.maxStock}
                      </small>
                    </div>
                    <span>
                      {Math.max(0, sku.maxStock - (availableBySku.get(sku.id) ?? 0))} {sku.unit}
                    </span>
                  </div>
                ))}
              </div>
            </Panel>
          )}
          <InventoryInsights data={data} warehouseId={warehouseFilter} skuIds={skuIds} />
        </>
      )}

      {tab === 'documents' && (
        <Panel
          title={t(
            'Phiếu nhập · xuất · điều chuyển · điều chỉnh',
            'Receipts · issues · transfers · adjustments',
          )}
          action={actionButton('document', 'document.create', t('Tạo chứng từ', 'Create document'))}
        >
          <Table
            columns={[
              t('Chứng từ', 'Document'),
              t('Kho', 'Warehouse'),
              t('Trạng thái', 'Status'),
              t('Số dòng', 'Lines'),
              t('Ngày tạo', 'Created'),
              t('Thao tác', 'Actions'),
            ]}
            empty={!documents.length ? empty : undefined}
          >
            {documents.map((document) => (
              <tr key={document.id}>
                <td>
                  <button className="inv-text-button" onClick={() => setSelectedDocument(document)}>
                    {document.number}
                  </button>
                  <small>
                    {typeName(document.type)} · {document.reference || '—'}
                  </small>
                </td>
                <td>
                  {warehouseName(document.warehouseId)}
                  {document.targetWarehouseId && (
                    <small>→ {warehouseName(document.targetWarehouseId)}</small>
                  )}
                </td>
                <td>
                  <span className={`inv-tag inv-tag-${document.status}`}>
                    {statusName(document.status)}
                  </span>
                </td>
                <td>{document.lines.length}</td>
                <td>{dateTime(document.createdAt, locale)}</td>
                <td>
                  <div className="inv-actions">
                    {document.status === 'draft' && can('document.approve') && (
                      <button
                        className="button button-secondary"
                        disabled={busy || loading || !inventoryEnabled}
                        onClick={() => execute('document.approve', document.id)}
                      >
                        {t('Duyệt', 'Approve')}
                      </button>
                    )}
                    {document.status === 'approved' && can('document.post') && (
                      <button
                        className="button button-primary"
                        disabled={busy || loading || !inventoryEnabled}
                        onClick={() => execute('document.post', document.id)}
                      >
                        {t('Ghi sổ', 'Post')}
                      </button>
                    )}
                    {document.status === 'in_transit' && can('document.transfer_receive') && (
                      <button
                        className="button button-primary"
                        disabled={busy || loading || !inventoryEnabled}
                        onClick={() => execute('document.transfer_receive', document.id)}
                      >
                        {t('Nhận hàng', 'Receive')}
                      </button>
                    )}
                    {['draft', 'approved'].includes(document.status) && can('document.cancel') && (
                      <button
                        className="button button-secondary"
                        disabled={busy || loading || !inventoryEnabled}
                        onClick={() => execute('document.cancel', document.id)}
                      >
                        {t('Hủy phiếu', 'Cancel')}
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </Table>
        </Panel>
      )}
    </>
  )
}
