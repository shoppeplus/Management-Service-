import { ClipboardList } from 'lucide-react'
import { dateTime } from '../../lib/operationDomain'
import { Panel, Table } from './ui/InventoryPrimitives'
import type { useInventoryDerived } from './useInventoryDerived'
import type { useInventoryPageController } from './useInventoryPageController'

type Controller = ReturnType<typeof useInventoryPageController>
type Derived = ReturnType<typeof useInventoryDerived>

export function OperationalPanels({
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
    setForm,
    execute,
    setRecordCount,
    setWarrantyChange,
  } = controller
  const { skuIds, empty, warehouseName, skuName, statusName } = derived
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
      {tab === 'reservations' && (
        <Panel
          title={t('Giữ chỗ tồn kho khả dụng', 'Available stock reservations')}
          action={actionButton('reservation', 'reservation.create', t('Giữ chỗ', 'Reserve stock'))}
        >
          <Table
            columns={[
              t('Tham chiếu', 'Reference'),
              t('Hàng hóa', 'Item'),
              t('Kho', 'Warehouse'),
              t('Số lượng', 'Quantity'),
              t('Trạng thái', 'Status'),
              t('Thao tác', 'Actions'),
            ]}
            empty={!data.reservations.length ? empty : undefined}
          >
            {data.reservations
              .filter(
                (reservation) => !warehouseFilter || reservation.warehouseId === warehouseFilter,
              )
              .map((reservation) => (
                <tr key={reservation.id}>
                  <td>{reservation.reference}</td>
                  <td>{skuName(reservation.skuId)}</td>
                  <td>{warehouseName(reservation.warehouseId)}</td>
                  <td>{reservation.quantity}</td>
                  <td>{statusName(reservation.status)}</td>
                  <td>
                    {reservation.status === 'active' && can('reservation.release') && (
                      <button
                        className="button button-secondary"
                        disabled={busy || loading || !inventoryEnabled}
                        onClick={() => execute('reservation.release', reservation.id)}
                      >
                        {t('Giải phóng', 'Release')}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
          </Table>
        </Panel>
      )}

      {tab === 'counts' && (
        <Panel
          title={t('Kiểm kê và đối soát', 'Physical counts and reconciliation')}
          action={actionButton('count', 'count.create', t('Tạo đợt kiểm kê', 'Create stock count'))}
        >
          <p className="inv-note inv-panel-note">
            {t(
              'Ghi số đếm thực tế rồi duyệt chênh lệch. Máy chủ kiểm tra biến động sau thời điểm mở kiểm kê trước khi điều chỉnh.',
              'Record physical quantities, then approve variances. The server checks stock changes since the count opened before adjusting.',
            )}
          </p>
          <Table
            columns={[
              t('Đợt kiểm kê', 'Count'),
              t('Kho', 'Warehouse'),
              t('Trạng thái', 'Status'),
              t('Ngày tạo', 'Created'),
              t('Thao tác', 'Actions'),
            ]}
            empty={!data.counts.length ? empty : undefined}
          >
            {data.counts
              .filter((count) => !warehouseFilter || count.warehouseId === warehouseFilter)
              .map((count) => (
                <tr key={count.id}>
                  <td>{count.name}</td>
                  <td>{warehouseName(count.warehouseId)}</td>
                  <td>{statusName(count.status)}</td>
                  <td>{dateTime(count.createdAt, locale)}</td>
                  <td>
                    <div className="inv-actions">
                      {!['approved', 'completed', 'cancelled'].includes(count.status) &&
                        can('count.record') && (
                          <button
                            className="button button-secondary"
                            disabled={busy || loading || !inventoryEnabled}
                            onClick={() => setRecordCount(count)}
                          >
                            <ClipboardList size={14} />
                            {t('Ghi số đếm', 'Record count')}
                          </button>
                        )}
                      {!['approved', 'completed', 'cancelled'].includes(count.status) &&
                        can('count.approve') && (
                          <button
                            className="button button-primary"
                            disabled={busy || loading || !inventoryEnabled}
                            onClick={() => execute('count.approve', count.id)}
                          >
                            {t('Duyệt chênh lệch', 'Approve variances')}
                          </button>
                        )}
                    </div>
                  </td>
                </tr>
              ))}
          </Table>
        </Panel>
      )}

      {tab === 'serials' && (
        <>
          <Panel title={t('Truy xuất thiết bị theo Serial', 'Serial traceability')}>
            <Table
              columns={[
                'Serial Number',
                t('Hàng hóa', 'Item'),
                t('Kho', 'Warehouse'),
                t('Trạng thái', 'Status'),
                t('Nhóm chất lượng', 'Quality bucket'),
                t('Bảo hành từ ngày xuất', 'Warranty from issue date'),
              ]}
              empty={!data.serials.length ? empty : undefined}
            >
              {data.serials
                .filter(
                  (serial) =>
                    skuIds.has(serial.skuId) &&
                    (!warehouseFilter || serial.warehouseId === warehouseFilter),
                )
                .map((serial) => (
                  <tr key={serial.id}>
                    <td>
                      <strong>{serial.serialNumber}</strong>
                    </td>
                    <td>{skuName(serial.skuId)}</td>
                    <td>{warehouseName(serial.warehouseId)}</td>
                    <td>{statusName(serial.status)}</td>
                    <td>{serial.qualityStatus ? statusName(serial.qualityStatus) : '—'}</td>
                    <td>
                      {serial.warrantyEndAt
                        ? dateTime(serial.warrantyEndAt, locale)
                        : serial.warrantyMonths === 0
                          ? t('Không bảo hành', 'No warranty')
                          : t('Chưa xác định thời hạn', 'Coverage not recorded')}
                      {serial.warrantyStartAt && (
                        <small>
                          {t('Từ', 'From')} {dateTime(serial.warrantyStartAt, locale)}
                        </small>
                      )}
                    </td>
                  </tr>
                ))}
            </Table>
          </Panel>
          <Panel
            title={t('Hồ sơ bảo hành', 'Warranty cases')}
            action={actionButton(
              'warranty',
              'warranty.create',
              t('Tiếp nhận bảo hành', 'Open warranty case'),
            )}
          >
            <Table
              columns={[
                'Serial Number',
                t('Khách hàng / lỗi', 'Customer / issue'),
                t('Bảo hành khi tiếp nhận', 'Coverage at intake'),
                t('Trạng thái', 'Status'),
                t('Thao tác', 'Actions'),
              ]}
              empty={!data.warranties.length ? empty : undefined}
            >
              {data.warranties.map((warranty) => (
                <tr key={warranty.id}>
                  <td>
                    {data.serials.find((serial) => serial.id === warranty.serialId)?.serialNumber ??
                      '—'}
                  </td>
                  <td>
                    {warranty.customerName}
                    <small>{warranty.issue}</small>
                  </td>
                  <td>
                    {warranty.warrantyValidAtIntake
                      ? t('Còn hạn khi tiếp nhận', 'Covered at intake')
                      : warranty.warrantyEndsAt
                        ? t('Hết hạn khi tiếp nhận', 'Expired at intake')
                        : t('Chưa xác định / không bảo hành', 'Unknown coverage / no warranty')}
                    {warranty.warrantyEndsAt && (
                      <small>{dateTime(warranty.warrantyEndsAt, locale)}</small>
                    )}
                  </td>
                  <td>{statusName(warranty.status)}</td>
                  <td>
                    {can('warranty.transition') && warranty.status !== 'returned' && (
                      <button
                        className="button button-secondary"
                        disabled={busy || loading || !inventoryEnabled}
                        onClick={() => setWarrantyChange(warranty.id)}
                      >
                        {t('Cập nhật trạng thái', 'Update status')}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </Table>
          </Panel>
        </>
      )}
    </>
  )
}
