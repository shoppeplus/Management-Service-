import { money } from '../../../lib/operationDomain'
import { operationLabel } from '../../../lib/operationLabels'
import type { SalesReportViewState } from './useSalesReportModel'
import { orderStatuses } from './orderStatuses'

export function renderAdminReportGrid(model: SalesReportViewState) {
  const {
    overview,
    t,
    locale,
    count,
    orders,
    statusCounts,
    shipmentsInPeriod,
    paymentStatuses,
    paymentMethods,
    shipmentStatuses,
    topProducts,
  } = model
  return (
    <div className="admin-report-grid">
      <section className="admin-report-panel">
        <header>
          <h2>{t('Đơn theo trạng thái', 'Orders by status')}</h2>
          <p>{t('Số liệu trong khoảng thời gian đang chọn', 'Selected reporting period')}</p>
        </header>
        <div className="admin-report-table-wrap">
          <table className="admin-report-table">
            <thead>
              <tr>
                <th>{t('Trạng thái', 'Status')}</th>
                <th>{t('Số đơn', 'Orders')}</th>
                <th>{t('Tỷ trọng', 'Share')}</th>
              </tr>
            </thead>
            <tbody>
              {orderStatuses.map((status) => {
                const value = statusCounts.get(status) ?? 0
                const percent = overview.summary.orderCount
                  ? Math.round((value / overview.summary.orderCount) * 100)
                  : 0
                return (
                  <tr key={status}>
                    <th scope="row">{operationLabel(status, locale)}</th>
                    <td>{count(value)}</td>
                    <td>{percent}%</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </section>
      <section className="admin-report-panel">
        <header>
          <h2>{t('Thanh toán theo trạng thái', 'Payment status')}</h2>
          <p>
            {t(
              'Số đơn và tổng giá trị đơn theo trạng thái hiện tại',
              'Order count and value by current payment status',
            )}
          </p>
        </header>
        <div className="admin-report-table-wrap">
          <table className="admin-report-table">
            <thead>
              <tr>
                <th>{t('Trạng thái', 'Status')}</th>
                <th>{t('Số đơn', 'Orders')}</th>
                <th>{t('Giá trị đơn', 'Order value')}</th>
              </tr>
            </thead>
            <tbody>
              {paymentStatuses.map((status) => {
                const matching = orders.filter((order) => order.paymentStatus === status)
                return (
                  <tr key={status}>
                    <th scope="row">{operationLabel(status, locale)}</th>
                    <td>{count(matching.length)}</td>
                    <td>
                      {money(
                        matching.reduce((total, order) => total + order.total, 0),
                        locale,
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </section>
      <section className="admin-report-panel">
        <header>
          <h2>{t('Phương thức thanh toán', 'Payment methods')}</h2>
          <p>
            {t(
              'Phân loại theo phương thức ghi nhận trên đơn',
              'By payment method recorded on each order',
            )}
          </p>
        </header>
        <div className="admin-report-table-wrap">
          <table className="admin-report-table">
            <thead>
              <tr>
                <th>{t('Phương thức', 'Method')}</th>
                <th>{t('Số đơn', 'Orders')}</th>
                <th>{t('Giá trị đơn', 'Order value')}</th>
              </tr>
            </thead>
            <tbody>
              {paymentMethods.map((method) => {
                const matching = orders.filter((order) => order.paymentMethod === method)
                return (
                  <tr key={method}>
                    <th scope="row">{operationLabel(method, locale)}</th>
                    <td>{count(matching.length)}</td>
                    <td>
                      {money(
                        matching.reduce((total, order) => total + order.total, 0),
                        locale,
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </section>
      <section className="admin-report-panel">
        <header>
          <h2>{t('Vận đơn theo trạng thái', 'Shipments by status')}</h2>
          <p>
            {t(
              'Vận đơn tạo trong kỳ, phân theo trạng thái hiện tại',
              'Shipments created in period, grouped by current status',
            )}
          </p>
        </header>
        <div className="admin-report-table-wrap">
          <table className="admin-report-table">
            <thead>
              <tr>
                <th>{t('Trạng thái', 'Status')}</th>
                <th>{t('Vận đơn', 'Shipments')}</th>
                <th>{t('COD ghi nhận', 'Recorded COD')}</th>
              </tr>
            </thead>
            <tbody>
              {shipmentStatuses.map((status) => {
                const matching = shipmentsInPeriod.filter((shipment) => shipment.status === status)
                return (
                  <tr key={status}>
                    <th scope="row">{operationLabel(status, locale)}</th>
                    <td>{count(matching.length)}</td>
                    <td>
                      {money(
                        matching.reduce((total, shipment) => total + shipment.codAmount, 0),
                        locale,
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </section>
      <section className="admin-report-panel">
        <header>
          <h2>{t('Sản phẩm bán chạy', 'Top products')}</h2>
          <p>
            {t('Tổng hợp từ các đơn hợp lệ trong kỳ', 'Based on eligible orders in this period')}
          </p>
        </header>
        <div className="admin-report-table-wrap">
          <table className="admin-report-table">
            <thead>
              <tr>
                <th>{t('Sản phẩm', 'Product')}</th>
                <th>{t('Số lượng', 'Quantity')}</th>
                <th>{t('Giá trị', 'Value')}</th>
              </tr>
            </thead>
            <tbody>
              {topProducts.map((product) => (
                <tr key={product.id}>
                  <th scope="row">
                    {product.name}{' '}
                    <small>
                      {product.sku} · {count(product.orders.size)} {t('đơn', 'orders')}
                    </small>
                  </th>
                  <td>{count(product.quantity)}</td>
                  <td>{money(product.value, locale)}</td>
                </tr>
              ))}
              {!topProducts.length && (
                <tr>
                  <td colSpan={3}>{t('Chưa có dữ liệu sản phẩm.', 'No product data yet.')}</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}
