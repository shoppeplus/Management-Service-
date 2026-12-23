import { AlertTriangle, CheckCircle2, PackageCheck, Plus, Truck } from 'lucide-react'
import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useI18n } from '../../i18n'
import { APP_MODE } from '../../services/inboxService'
import { useOperations } from '../../lib/operationsContext'
import { dateTime, money, normalizeSearch, SHIPMENT_TRANSITIONS } from '../../lib/operationDomain'
import { operationLabel } from '../../lib/operationLabels'
import type { CarrierId, ShipmentStatus } from '../operations/types'
import {
  EmptyState,
  Metrics,
  ModulePageHeader,
  SearchToolbar,
  StatusBadge,
} from '../../components/OperationsUI'
import { carrierNames } from './carrierNames'
import CreateShipmentForm from './CreateShipmentForm'
import ShipmentDrawer from './ShipmentDrawer'
import { OPS } from '../../components/operationsClasses'

export default function LogisticsPage() {
  const { locale, t } = useI18n()
  const { inbox, data } = useOperations()
  const [params, setParams] = useSearchParams()
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<ShipmentStatus | 'all'>('all')
  const [carrier, setCarrier] = useState<CarrierId | 'all'>('all')
  const [creating, setCreating] = useState(false)
  const orderFilter = params.get('order')
  const selected = params.get('id')
    ? data.shipments.find((shipment) => shipment.id === params.get('id'))
    : orderFilter
      ? data.shipments
          .filter((shipment) => shipment.orderId === orderFilter)
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0]
      : undefined
  const order = data.orders.find((record) => record.id === selected?.orderId)
  const query = normalizeSearch(search.trim())
  const shipments = data.shipments
    .filter((shipment) => {
      const relatedOrder = data.orders.find((record) => record.id === shipment.orderId)
      const relatedCustomer = inbox.customers.find(
        (record) => record.id === relatedOrder?.customerId,
      )
      return (
        (!orderFilter || shipment.orderId === orderFilter) &&
        (status === 'all' || shipment.status === status) &&
        (carrier === 'all' || shipment.carrierId === carrier) &&
        (!query ||
          normalizeSearch(
            `${shipment.trackingNumber} ${relatedOrder?.number || ''} ${relatedCustomer?.name || ''} ${relatedOrder?.recipientPhone || ''}`,
          ).includes(query))
      )
    })
    .sort(
      (a, b) =>
        b.createdAt.localeCompare(a.createdAt) || b.trackingNumber.localeCompare(a.trackingNumber),
    )
  const openCreate = creating || params.get('create') === '1'
  const closeCreate = () => {
    setCreating(false)
    setParams((previous) => {
      const next = new URLSearchParams(previous)
      next.delete('create')
      return next
    })
  }
  const select = (id: string) => {
    setParams((previous) => {
      const next = new URLSearchParams(previous)
      next.set('id', id)
      return next
    })
  }
  const clearFilters = () => {
    setSearch('')
    setStatus('all')
    setCarrier('all')
    setParams((previous) => {
      const next = new URLSearchParams(previous)
      next.delete('order')
      return next
    })
  }
  return (
    <div className={OPS.page}>
      <ModulePageHeader
        eyebrow={t('VẬN HÀNH GIAO NHẬN', 'FULFILMENT OPERATIONS')}
        title={t('Vận chuyển', 'Logistics')}
        description={t(
          'Theo dõi giao nhận, sự cố và hoàn hàng trong một quy trình thống nhất.',
          'Track deliveries, exceptions and returns in a connected workflow.',
        )}
        action={
          <button className="button button-primary" onClick={() => setCreating(true)}>
            <Plus size={16} />
            {t('Tạo vận đơn', 'Create shipment')}
          </button>
        }
      />
      <div className={OPS.demoBanner}>
        <Truck size={19} />
        <div>
          <strong>
            {APP_MODE === 'demo'
              ? t('Vận chuyển mô phỏng', 'Simulated logistics')
              : t('Theo dõi vận chuyển nội bộ', 'Internal fulfillment tracking')}
          </strong>
          <p>
            {APP_MODE === 'demo'
              ? t(
                  'Các hãng Demo không kết nối đơn vị vận chuyển thực. Mọi thao tác chỉ cập nhật dữ liệu Demo.',
                  'Demo carriers have no real carrier connection. Actions update Demo records only.',
                )
              : t(
                  'Trạng thái do nhân viên ghi nhận, không phải dữ liệu hãng vận chuyển. Hàng hoàn cần được xử lý riêng bằng nghiệp vụ kho.',
                  'Staff record these statuses; they are not carrier updates. Returned goods must be processed separately through inventory.',
                )}
          </p>
        </div>
      </div>
      <Metrics
        items={[
          {
            label: t('Chờ lấy hàng', 'Awaiting pickup'),
            value: data.shipments.filter((shipment) => shipment.status === 'ready').length,
            icon: PackageCheck,
            hint: t('Đã tạo vận đơn', 'Shipment created'),
          },
          {
            label: t('Đang vận chuyển', 'In transit'),
            value: data.shipments.filter((shipment) => shipment.status === 'in_transit').length,
            icon: Truck,
            color: 'blue',
            hint: t('Đang trên đường giao', 'Out for delivery'),
          },
          {
            label: t('Giao thành công', 'Delivered'),
            value: data.shipments.filter((shipment) => shipment.status === 'delivered').length,
            icon: CheckCircle2,
            color: 'green',
            hint: t('Đã hoàn tất giao hàng', 'Delivery completed'),
          },
          {
            label: t('Cần xử lý', 'Exceptions'),
            value: data.shipments.filter((shipment) => shipment.status === 'exception').length,
            icon: AlertTriangle,
            color: 'amber',
            hint: t('Có sự cố cần theo dõi', 'Delivery issues to resolve'),
          },
        ]}
      />
      <div className={selected ? OPS.splitWithDetail : OPS.split}>
        <section className={OPS.card} aria-label={t('Danh sách vận đơn', 'Shipment list')}>
          <div className={OPS.cardHeading}>
            <div>
              <h2>{t('Tất cả vận đơn', 'All shipments')}</h2>
              <span className={OPS.muted}>
                {t(`${shipments.length} vận đơn`, `${shipments.length} shipments`)}
              </span>
            </div>
            {orderFilter && (
              <button className="button button-secondary" onClick={clearFilters}>
                {t('Bỏ lọc đơn hàng', 'Clear order filter')}
              </button>
            )}
          </div>
          <SearchToolbar
            value={search}
            onChange={setSearch}
            placeholder={t(
              'Tìm vận đơn, mã đơn, khách hàng…',
              'Search tracking, order or customer…',
            )}
          >
            <select
              className={OPS.filterSelect}
              aria-label={t('Lọc trạng thái vận đơn', 'Filter shipment status')}
              value={status}
              onChange={(event) => setStatus(event.target.value as ShipmentStatus | 'all')}
            >
              <option value="all">{t('Mọi trạng thái', 'All statuses')}</option>
              {(Object.keys(SHIPMENT_TRANSITIONS) as ShipmentStatus[]).map((value) => (
                <option key={value} value={value}>
                  {operationLabel(value, locale)}
                </option>
              ))}
            </select>
            <select
              className={OPS.filterSelect}
              aria-label={t('Lọc đơn vị vận chuyển', 'Filter carrier')}
              value={carrier}
              onChange={(event) => setCarrier(event.target.value as CarrierId | 'all')}
            >
              <option value="all">{t('Mọi đơn vị', 'All carriers')}</option>
              {Object.entries(carrierNames).map(([id, name]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          </SearchToolbar>
          {shipments.length ? (
            <div className={OPS.tableWrap}>
              <table className={OPS.table}>
                <thead>
                  <tr>
                    <th>{t('Vận đơn', 'Shipment')}</th>
                    <th>{t('Đơn hàng / khách hàng', 'Order / customer')}</th>
                    <th>{t('Trạng thái', 'Status')}</th>
                    <th>{t('Thu hộ', 'COD')}</th>
                    <th>{t('Dự kiến giao', 'Estimated delivery')}</th>
                  </tr>
                </thead>
                <tbody>
                  {shipments.map((shipment) => {
                    const relatedOrder = data.orders.find(
                      (record) => record.id === shipment.orderId,
                    )
                    const relatedCustomer = inbox.customers.find(
                      (record) => record.id === relatedOrder?.customerId,
                    )
                    return (
                      <tr
                        key={shipment.id}
                        className={selected?.id === shipment.id ? 'selected' : ''}
                      >
                        <td>
                          <button className={OPS.rowButton} onClick={() => select(shipment.id)}>
                            {shipment.trackingNumber}
                          </button>
                          <small>{carrierNames[shipment.carrierId]}</small>
                        </td>
                        <td>
                          {relatedOrder?.number || shipment.orderId}
                          <small>{relatedCustomer?.name || relatedOrder?.recipientName}</small>
                        </td>
                        <td>
                          <StatusBadge value={shipment.status} />
                        </td>
                        <td className="whitespace-nowrap">{money(shipment.codAmount, locale)}</td>
                        <td className="whitespace-nowrap">
                          {dateTime(shipment.estimatedDeliveryAt, locale)}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState
              message={t('Không có vận đơn phù hợp', 'No matching shipments')}
              onClear={clearFilters}
            />
          )}
        </section>
        {selected && order && (
          <ShipmentDrawer key={selected.id} selected={selected} order={order} />
        )}
      </div>
      {openCreate && (
        <CreateShipmentForm
          initialOrderId={params.get('order') || undefined}
          onClose={closeCreate}
          onCreated={(id) => {
            setCreating(false)
            setParams((previous) => {
              const next = new URLSearchParams(previous)
              next.delete('create')
              if (id) next.set('id', id)
              return next
            })
          }}
        />
      )}
    </div>
  )
}
