import { ClipboardList } from 'lucide-react'
import { dateTime } from '../../lib/operationDomain'
import { Panel, Table } from './ui/InventoryPrimitives'
import type { useInventoryDerived } from './useInventoryDerived'
import type { useInventoryPageController } from './useInventoryPageController'
import { INV } from '../../components/inventoryShellClasses'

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
    panel,
    busy,
    loading,
    inventoryEnabled,
    setForm,
    execute,
    run,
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
      {panel === 'reservations' && (
        <Panel
          title={t('Giữ chỗ tồn kho khả dụng', 'Available stock reservations')}
          action={
            <div className={INV.actions}>
              {actionButton('reservation', 'reservation.create', t('Tạo giữ chỗ', 'Reserve stock'))}
              {can('reservation.expireStale') &&
                (data.workspace?.expired ?? derived.expiredReservationCount) > 0 && (
                  <button
                    className="button button-secondary"
                    disabled={busy || loading || !inventoryEnabled}
                    onClick={() => void run('reservation.expireStale', {}).catch(() => {})}
                  >
                    {t(
                      'Giải phóng giữ chỗ quá hạn ở tất cả kho',
                      'Release expired reservations across all warehouses',
                    )}
                  </button>
                )}
            </div>
          }
        >
          <Table
            layout="operations"
            columns={[
              t('Tham chiếu', 'Reference'),
              t('Hàng hóa', 'Item'),
              t('Kho', 'Warehouse'),
              t('Số lượng', 'Quantity'),
              t('Hết hạn lúc', 'Expires at'),
              t('Trạng thái', 'Status'),
              t('Thao tác', 'Actions'),
            ]}
            empty={!data.reservations.length ? empty : undefined}
          >
            {data.reservations.map((reservation) => (
              <tr key={reservation.id}>
                <td>{reservation.reference}</td>
                <td>{skuName(reservation.skuId)}</td>
                <td>{warehouseName(reservation.warehouseId)}</td>
                <td>{reservation.quantity}</td>
                <td>{reservation.expiresAt ? dateTime(reservation.expiresAt, locale) : '—'}</td>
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

      {panel === 'counts' && (
        <Panel
          title={t('Kiểm kê và đối soát', 'Physical counts and reconciliation')}
          action={actionButton('count', 'count.create', t('Tạo đợt kiểm kê', 'Create stock count'))}
        >
          <p className={INV.panelNote}>
            {t(
              'Ghi số đếm thực tế rồi duyệt chênh lệch. Máy chủ kiểm tra biến động sau thời điểm mở kiểm kê trước khi điều chỉnh.',
              'Record physical quantities, then approve variances. The server checks stock changes since the count opened before adjusting.',
            )}
          </p>
          <Table
            layout="operations"
            columns={[
              t('Đợt kiểm kê', 'Count'),
              t('Kho', 'Warehouse'),
              t('Trạng thái', 'Status'),
              t('Ngày tạo', 'Created'),
              t('Thao tác', 'Actions'),
            ]}
            empty={!data.counts.length ? empty : undefined}
          >
            {data.counts.map((count) => (
              <tr key={count.id}>
                <td>{count.name}</td>
                <td>{warehouseName(count.warehouseId)}</td>
                <td>{statusName(count.status)}</td>
                <td>{dateTime(count.createdAt, locale)}</td>
                <td>
                  <div className={INV.actions}>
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

      {panel === 'serials' && (
        <>
          <Panel title={t('Truy xuất thiết bị theo Serial', 'Serial traceability')}>
            <Table
              layout="operations"
              columns={[
                t('Số sê-ri', 'Serial number'),
                t('Hàng hóa', 'Item'),
                t('Kho', 'Warehouse'),
                t('Trạng thái', 'Status'),
                t('Nhóm chất lượng', 'Quality bucket'),
                t('Bảo hành từ ngày xuất', 'Warranty from issue date'),
              ]}
              empty={!data.serials.length ? empty : undefined}
            >
              {data.serials
                .filter((serial) => skuIds.has(serial.skuId))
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
              layout="operations"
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
                      data.salesOrders
                        .flatMap((order) =>
                          order.lines.map((line) => ({
                            line,
                            orderNumber: order.number,
                          })),
                        )
                        .find(({ line }) => line.id === warranty.salesOrderLineId)?.orderNumber ??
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
                    {warranty.reconciliationStatus === 'pending_reconciliation' && (
                      <small>
                        {t('Chờ đối soát chứng từ', 'Awaiting document reconciliation')}
                      </small>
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
