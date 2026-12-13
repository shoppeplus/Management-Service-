import { dateTime } from '../../lib/operationDomain'
import { money } from '../../lib/operationDomain'
import { Panel, Table } from './ui/InventoryPrimitives'
import type { useInventoryDerived } from './useInventoryDerived'
import type { useInventoryPageController } from './useInventoryPageController'

type Controller = ReturnType<typeof useInventoryPageController>
type Derived = ReturnType<typeof useInventoryDerived>

export function HistoryPanels({
  controller,
  derived,
}: {
  controller: Controller
  derived: Derived
}) {
  const { data, t, locale, panel, busy, loading, ledgerLoading, loadOlderLedger } = controller
  const { ledger, empty, typeName, warehouseName, locationName, skuName } = derived
  if (!data) return null
  return (
    <>
      {panel === 'history' && (
        <>
          <Panel title={t('Sổ biến động tồn kho', 'Stock movement ledger')}>
            {data.pagination?.nextBeforeSequence && (
              <p className="inv-note inv-panel-note">
                {data.ledger.length}{' '}
                {t(
                  'dòng đã tải. Bộ lọc chỉ áp dụng cho các dòng đã tải.',
                  'loaded entries. Filters apply only to loaded entries.',
                )}
              </p>
            )}
            <Table
              layout="ledger"
              columns={[
                '#',
                t('Thời gian', 'Time'),
                t('Nghiệp vụ', 'Operation'),
                t('Hàng hóa / kho', 'Item / warehouse'),
                t('Thay đổi', 'Change'),
                t('Tồn sau', 'Balance after'),
                t('Giá trị thay đổi', 'Value change'),
              ]}
              empty={!ledger.length ? empty : undefined}
            >
              {ledger.map((entry) => (
                <tr key={entry.id}>
                  <td>{entry.sequence}</td>
                  <td>{dateTime(entry.createdAt, locale)}</td>
                  <td>{typeName(entry.kind)}</td>
                  <td>
                    {skuName(entry.skuId)}
                    <small>
                      {warehouseName(entry.warehouseId)} · {locationName(entry.locationId)}
                    </small>
                  </td>
                  <td className={entry.quantity < 0 ? 'inv-warning-text' : ''}>
                    {entry.quantity > 0 ? '+' : ''}
                    {entry.quantity}
                  </td>
                  <td>{entry.onHandAfter}</td>
                  <td>{money(entry.valueChange, locale)}</td>
                </tr>
              ))}
            </Table>
            {data.pagination?.nextBeforeSequence && (
              <div className="inv-pagination">
                <button
                  className="button button-secondary"
                  disabled={busy || loading || ledgerLoading}
                  onClick={() => void loadOlderLedger()}
                >
                  {ledgerLoading
                    ? t('Đang tải biến động…', 'Loading movements…')
                    : t('Tải biến động cũ hơn', 'Load older movements')}
                </button>
              </div>
            )}
          </Panel>
          <Panel
            title={t(
              'Nhật ký thao tác máy chủ · 100 mục gần nhất',
              'Server audit log · latest 100 entries',
            )}
          >
            <Table
              layout="log"
              columns={[
                t('Thời gian', 'Time'),
                t('Thao tác', 'Action'),
                t('Người thực hiện', 'Actor'),
                t('Thực thể', 'Entity'),
              ]}
              empty={!data.auditEvents.length ? empty : undefined}
            >
              {data.auditEvents.slice(0, 100).map((event) => (
                <tr key={event.id}>
                  <td>{dateTime(event.createdAt, locale)}</td>
                  <td>{event.action}</td>
                  <td>
                    <code>{event.actorId}</code>
                  </td>
                  <td>
                    <code>{event.entityId ?? '—'}</code>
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
