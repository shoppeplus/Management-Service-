import { AlertTriangle, CheckCircle2, DollarSign, Package, ShoppingBag, Truck } from 'lucide-react'
import { money } from '../../../lib/operationDomain'
import { Metric } from '../ReportMetric'
import { DASH } from '../../dashboardShellClasses'
import type { SalesReportViewState } from './useSalesReportModel'

export function renderDashboardMetrics(model: SalesReportViewState) {
  const {
    overview,
    t,
    locale,
    count,
    orders,
    validOrders,
    validOrderValue,
    paidValue,
    refundedValue,
    deliveredShipments,
    exceptions,
  } = model
  return (
    <section className={DASH.metrics} aria-label={t('Báo cáo bán hàng', 'Sales report')}>
      <Metric
        title={t('Giá trị đơn hợp lệ', 'Eligible order value')}
        value={money(validOrderValue, locale)}
        detail={t(
          `${validOrders.length} đơn sau loại trừ hủy/hoàn`,
          `${validOrders.length} orders excluding cancellations/returns`,
        )}
        icon={ShoppingBag}
        tone="purple"
      />
      <Metric
        title={t('Đơn tạo trong kỳ', 'Orders created')}
        value={count(overview.summary.orderCount)}
        detail={t(
          `${count(overview.summary.orderCount)} đơn tạo · số lượng hàng chỉ tính đơn hợp lệ`,
          `${count(overview.summary.orderCount)} created · units count eligible orders only`,
        )}
        icon={Package}
        tone="blue"
      />
      <Metric
        title={t('Giá trị đơn trung bình', 'Average order value')}
        value={money(validOrders.length ? validOrderValue / validOrders.length : 0, locale)}
        detail={t('Trên đơn hợp lệ trong kỳ', 'Per eligible order in this period')}
        icon={DollarSign}
        tone="blue"
      />
      <Metric
        title={t('Giá trị được đánh dấu đã thanh toán', 'Order value marked paid')}
        value={money(paidValue, locale)}
        detail={t(
          'Theo trạng thái hiện tại; chưa đối soát ngân hàng',
          'Current status only; not bank-reconciled',
        )}
        icon={CheckCircle2}
        tone="green"
      />
      <Metric
        title={t('Giá trị đơn đã giao', 'Delivered order value')}
        value={money(overview.summary.deliveredValue, locale)}
        detail={t(
          `${deliveredShipments.length} vận đơn tạo trong kỳ`,
          `${deliveredShipments.length} shipments created in period`,
        )}
        icon={ShoppingBag}
        tone="green"
      />
      <Metric
        title={t('Đơn hủy / hoàn', 'Cancelled / returned orders')}
        value={count(
          orders.filter((order) => ['cancelled', 'returned'].includes(order.status)).length,
        )}
        detail={t(
          `${money(refundedValue, locale)} có trạng thái hoàn tiền`,
          `${money(refundedValue, locale)} marked refunded`,
        )}
        icon={AlertTriangle}
        tone="amber"
      />
      <Metric
        title={t('Vận đơn có sự cố', 'Shipment exceptions')}
        value={count(exceptions.length)}
        detail={t('Tồn tại trong trạng thái hiện tại', 'Current shipment snapshot')}
        icon={Truck}
        tone="amber"
      />
    </section>
  )
}
