import { dateTime, money } from '../../../lib/operationDomain'
import { operationLabel } from '../../../lib/operationLabels'
import type { SalesReportViewState } from './useSalesReportModel'

export function renderAdminReportPanel(model: SalesReportViewState) {
  const { t, locale, count, orders, customers, shipments } = model
  return (
    <section
      className="admin-report-panel admin-report-full"
      aria-label={t('Đơn hàng chi tiết', 'Order details')}
    >
      <header>
        <h2>{t('Danh sách đơn hàng', 'Orders')}</h2>
        <p>
          {t(
            'Theo ngày tạo và trạng thái hiện tại; số tiền là giá trị đơn, không phải tiền đã thu.',
            'By creation date and current status; amounts are order value, not cash collected.',
          )}
        </p>
      </header>
      <div className="admin-report-table-wrap admin-table-scroll">
        <table className="admin-report-table">
          <thead>
            <tr>
              <th>{t('Mã đơn', 'Order')}</th>
              <th>{t('Khách hàng', 'Customer')}</th>
              <th>{t('Ngày tạo', 'Created')}</th>
              <th>{t('Trạng thái', 'Status')}</th>
              <th>{t('Thanh toán', 'Payment')}</th>
              <th>{t('Vận chuyển', 'Shipping')}</th>
              <th>{t('Sản phẩm / SKU', 'Products / SKU')}</th>
              <th>{t('Tạm tính', 'Subtotal')}</th>
              <th>{t('Giảm giá', 'Discount')}</th>
              <th>{t('Phí giao hàng', 'Shipping fee')}</th>
              <th>{t('Tổng đơn', 'Order total')}</th>
            </tr>
          </thead>
          <tbody>
            {orders.map((order) => {
              const shipment = shipments.get(order.id)
              return (
                <tr key={order.id}>
                  <th scope="row">{order.number}</th>
                  <td>{customers.get(order.customerId) ?? order.recipientName}</td>
                  <td>{dateTime(order.createdAt, locale)}</td>
                  <td>{operationLabel(order.status, locale)}</td>
                  <td>{operationLabel(order.paymentStatus, locale)}</td>
                  <td>
                    {shipment
                      ? operationLabel(shipment.status, locale)
                      : t('Chưa tạo', 'Not created')}
                  </td>
                  <td>
                    {order.items.map((item) => (
                      <span
                        className="admin-report-line-item"
                        key={`${order.id}-${item.productId}`}
                      >
                        {item.name} × {count(item.quantity)} <small>{item.sku}</small>
                      </span>
                    ))}
                  </td>
                  <td>{money(order.subtotal, locale)}</td>
                  <td>{money(order.discount, locale)}</td>
                  <td>{money(order.shippingFee, locale)}</td>
                  <td>{money(order.total, locale)}</td>
                </tr>
              )
            })}
            {!orders.length && (
              <tr>
                <td colSpan={11}>
                  {t('Không có đơn hàng trong kỳ.', 'No orders in this period.')}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  )
}
