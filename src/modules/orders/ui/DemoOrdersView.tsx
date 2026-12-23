import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { CheckCircle2, ClipboardList, PackageCheck, Plus, ShoppingBag } from 'lucide-react'
import { useI18n } from '../../../i18n'
import { dateTime, money, normalizeSearch } from '../../../lib/operationDomain'
import { operationLabel } from '../../../lib/operationLabels'
import { useOperations } from '../../../lib/operationsContext'
import type { OrderStatus } from '../../operations/types'
import {
  ActivityTimeline,
  DetailDrawer,
  EmptyState,
  Metrics,
  ModulePageHeader,
  RecordLink,
  SearchToolbar,
  StatusBadge,
} from '../../../components/OperationsUI'
import DemoOrderCreateModal from './DemoOrderCreateModal'
import { OPS } from '../../../components/operationsClasses'

const ORDER_STATUSES: OrderStatus[] = [
  'draft',
  'confirmed',
  'packing',
  'shipped',
  'delivered',
  'cancelled',
  'returned',
]

export default function DemoOrdersView() {
  const { locale, t } = useI18n()
  const { inbox, data, service, busy, run } = useOperations()
  const [params, setParams] = useSearchParams()
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<OrderStatus | 'all'>('all')
  const [creating, setCreating] = useState(false)

  const createOpen = creating || params.get('create') === '1'
  const selected = data.orders.find((order) => order.id === params.get('id'))
  const selectedCustomer = inbox.customers.find((item) => item.id === selected?.customerId)
  const query = normalizeSearch(search.trim())

  const filtered = useMemo(
    () =>
      data.orders
        .filter((order) => {
          if (status !== 'all' && order.status !== status) return false
          if (!query) return true
          const customer = inbox.customers.find((item) => item.id === order.customerId)
          return normalizeSearch(
            [
              order.number,
              order.recipientName,
              order.recipientPhone,
              customer?.name,
              customer?.phone,
            ].join(' '),
          ).includes(query)
        })
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [data.orders, inbox.customers, query, status],
  )

  const clear = () => {
    setSearch('')
    setStatus('all')
  }

  const closeCreate = () => {
    setCreating(false)
    setParams(
      (previous) => {
        const next = new URLSearchParams(previous)
        next.delete('create')
        next.delete('customer')
        return next
      },
      { replace: true },
    )
  }

  const transition = async (id: string, nextStatus: OrderStatus) => {
    await run(
      () => service.changeOrderStatus(id, nextStatus),
      t('Đã cập nhật trạng thái đơn hàng.', 'Order status updated.'),
    )
  }

  return (
    <main className={`${OPS.page} orders-page`} aria-label={t('Đơn hàng', 'Orders')}>
      <ModulePageHeader
        eyebrow="SMARTSALES / ORDERS"
        title={t('Đơn hàng', 'Orders')}
        description={t(
          'Quản lý đơn hàng, xác nhận giữ tồn kho, đóng gói và điều phối vận chuyển.',
          'Manage orders, confirm stock reservations, pack shipments and track fulfillment.',
        )}
        action={
          <button className="button button-primary" onClick={() => setCreating(true)}>
            <Plus size={16} />
            {t('Tạo đơn hàng', 'Create order')}
          </button>
        }
      />
      <Metrics
        items={[
          { label: t('Tất cả đơn', 'All orders'), value: data.orders.length, icon: ShoppingBag },
          {
            label: t('Đơn nháp', 'Draft orders'),
            value: data.orders.filter((item) => item.status === 'draft').length,
            icon: ClipboardList,
            color: 'amber',
          },
          {
            label: t('Đang xử lý', 'In fulfillment'),
            value: data.orders.filter((item) => ['confirmed', 'packing'].includes(item.status))
              .length,
            icon: PackageCheck,
            color: 'blue',
          },
          {
            label: t('Đã giao', 'Delivered'),
            value: data.orders.filter((item) => item.status === 'delivered').length,
            icon: CheckCircle2,
            color: 'green',
          },
        ]}
      />
      <div className={selected ? OPS.splitWithDetail : OPS.split}>
        <section className={OPS.card} aria-label={t('Danh sách đơn hàng', 'Order list')}>
          <SearchToolbar
            value={search}
            onChange={setSearch}
            placeholder={t('Tìm mã đơn, khách hàng, SĐT…', 'Search order, customer or phone…')}
          >
            <select
              className={OPS.filterSelect}
              aria-label={t('Lọc trạng thái đơn hàng', 'Filter order status')}
              value={status}
              onChange={(event) => setStatus(event.target.value as OrderStatus | 'all')}
            >
              <option value="all">{t('Mọi trạng thái', 'All statuses')}</option>
              {ORDER_STATUSES.map((item) => (
                <option key={item} value={item}>
                  {operationLabel(item, locale)}
                </option>
              ))}
            </select>
          </SearchToolbar>
          <div className={OPS.recordCount}>
            {t(`${filtered.length} đơn hàng`, `${filtered.length} orders`)}
          </div>
          {filtered.length ? (
            <div className={OPS.tableWrap}>
              <table className={OPS.table}>
                <thead>
                  <tr>
                    <th>{t('Mã đơn', 'Order')}</th>
                    <th>{t('Khách hàng', 'Customer')}</th>
                    <th>{t('Tổng tiền', 'Total')}</th>
                    <th>{t('Trạng thái', 'Status')}</th>
                    <th>{t('Thanh toán', 'Payment')}</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((order) => {
                    const customer = inbox.customers.find((item) => item.id === order.customerId)
                    return (
                      <tr key={order.id} className={selected?.id === order.id ? 'selected' : ''}>
                        <td>
                          <button
                            className={OPS.rowButton}
                            aria-label={order.number}
                            onClick={() => setParams({ id: order.id })}
                          >
                            <strong>{order.number}</strong>
                            <span>{dateTime(order.createdAt, locale)}</span>
                          </button>
                        </td>
                        <td>{customer?.name || order.recipientName}</td>
                        <td>{money(order.total, locale)}</td>
                        <td>
                          <StatusBadge value={order.status} />
                        </td>
                        <td>
                          <StatusBadge value={order.paymentStatus} />
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState
              message={t('Không có đơn hàng phù hợp', 'No matching orders')}
              onClear={clear}
            />
          )}
        </section>
        {selected && (
          <DetailDrawer
            title={selected.number}
            subtitle={selectedCustomer?.name || selected.recipientName}
            onClose={() => setParams({})}
          >
            <section className={OPS.detailSection}>
              <div className={OPS.badges}>
                <StatusBadge value={selected.status} />
                <StatusBadge value={selected.paymentStatus} />
              </div>
              {selectedCustomer && (
                <RecordLink to={`/customers?id=${selectedCustomer.id}`}>
                  {selectedCustomer.name}
                </RecordLink>
              )}
              <dl className={OPS.detailList}>
                <div>
                  <dt>{t('Người nhận', 'Recipient')}</dt>
                  <dd>{selected.recipientName}</dd>
                </div>
                <div>
                  <dt>{t('Số điện thoại', 'Phone')}</dt>
                  <dd>{selected.recipientPhone}</dd>
                </div>
                <div>
                  <dt>{t('Địa chỉ giao', 'Shipping address')}</dt>
                  <dd>{selected.shippingAddress}</dd>
                </div>
                <div>
                  <dt>{t('Tổng thanh toán', 'Total')}</dt>
                  <dd>{money(selected.total, locale)}</dd>
                </div>
              </dl>
              <div className={OPS.recordActions}>
                {selected.status === 'draft' && (
                  <button
                    className="button button-primary"
                    disabled={busy}
                    onClick={() => void transition(selected.id, 'confirmed')}
                  >
                    {t('Xác nhận & giữ hàng', 'Confirm & reserve stock')}
                  </button>
                )}
                {selected.status === 'confirmed' && (
                  <button
                    className="button button-primary"
                    disabled={busy}
                    onClick={() => void transition(selected.id, 'packing')}
                  >
                    {t('Bắt đầu đóng gói', 'Start packing')}
                  </button>
                )}
                {selected.status === 'packing' && (
                  <Link
                    className="button button-primary"
                    to={`/logistics?order=${selected.id}&create=1`}
                  >
                    {t('Tạo vận đơn', 'Create shipment')}
                  </Link>
                )}
                {['draft', 'confirmed', 'packing'].includes(selected.status) && (
                  <button
                    className="button button-secondary"
                    disabled={busy}
                    onClick={() => void transition(selected.id, 'cancelled')}
                  >
                    {t('Hủy đơn', 'Cancel order')}
                  </button>
                )}
                <Link
                  className="button button-secondary"
                  to={`/care?customer=${selected.customerId}&order=${selected.id}&create=1`}
                >
                  {t('Tạo yêu cầu hỗ trợ', 'Create support ticket')}
                </Link>
              </div>
            </section>
            <section className={OPS.detailSection}>
              <h3>{t('Sản phẩm trong đơn', 'Order items')}</h3>
              <ul className={OPS.lineList}>
                {selected.items.map((line) => (
                  <li key={line.productId}>
                    <span>
                      {line.name} × {line.quantity}
                    </span>
                    <strong>{money(line.unitPrice * line.quantity, locale)}</strong>
                  </li>
                ))}
              </ul>
            </section>
            <section className={OPS.detailSection}>
              <h3>{t('Lịch sử xử lý', 'Activity history')}</h3>
              <ActivityTimeline
                events={data.auditEvents.filter(
                  (event) => event.entity === 'order' && event.entityId === selected.id,
                )}
              />
            </section>
          </DetailDrawer>
        )}
      </div>
      {createOpen && (
        <DemoOrderCreateModal
          initialCustomerId={params.get('customer') || undefined}
          onClose={closeCreate}
          onCreated={(id) => {
            setCreating(false)
            setParams((previous) => {
              const next = new URLSearchParams(previous)
              next.delete('create')
              next.delete('customer')
              if (id) next.set('id', id)
              return next
            })
          }}
        />
      )}
    </main>
  )
}
