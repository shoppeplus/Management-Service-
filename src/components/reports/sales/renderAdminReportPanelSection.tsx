import { ShoppingBag } from 'lucide-react'
import { money } from '../../../lib/operationDomain'

import type { SalesReportViewState } from './useSalesReportModel'
import { renderDashboardMetrics } from './renderDashboardMetrics'
import { renderAdminReportPanel } from './renderAdminReportPanel'
import { renderAdminReportGrid } from './renderAdminReportGrid'
import { ADM } from '../../adminReportClasses'

export function renderAdminReportPanelSection(model: SalesReportViewState) {
  const { overview, t, locale, count, totalUnits, previousUnits, maxDailyValue, changeLabel } =
    model
  return (
    <>
      {renderDashboardMetrics(model)}

      <section className={`${ADM.reportPanel} ${ADM.reportFull}`}>
        <header>
          <h2>{t('So sánh kỳ báo cáo', 'Period comparison')}</h2>
          <p>
            {t(
              'So sánh cùng số ngày liền trước; trạng thái đơn là trạng thái hiện tại của dữ liệu.',
              'Compared with the immediately preceding equal-length period; order statuses are current snapshot values.',
            )}
          </p>
        </header>
        <div className={ADM.tableWrap}>
          <table className={ADM.reportTable}>
            <thead>
              <tr>
                <th>{t('Chỉ số', 'Metric')}</th>
                <th>{t('Kỳ này', 'This period')}</th>
                <th>{t('Kỳ trước', 'Previous period')}</th>
                <th>{t('Thay đổi', 'Change')}</th>
              </tr>
            </thead>
            <tbody>
              {[
                {
                  label: t('Đơn tạo', 'Orders created'),
                  current: overview.summary.orderCount,
                  previous: overview.previous.orderCount,
                  format: count,
                },
                {
                  label: t('Giá trị đơn hợp lệ', 'Eligible order value'),
                  current: overview.summary.orderValue,
                  previous: overview.previous.orderValue,
                  format: (value: number) => money(value, locale),
                },
                {
                  label: t('Giá trị đơn đã giao', 'Delivered order value'),
                  current: overview.summary.deliveredValue,
                  previous: overview.previous.deliveredValue,
                  format: (value: number) => money(value, locale),
                },
                {
                  label: t('Sản phẩm đã bán', 'Units sold'),
                  current: totalUnits,
                  previous: previousUnits,
                  format: count,
                },
              ].map(({ label, current, previous, format }) => (
                <tr key={label}>
                  <th scope="row">{label}</th>
                  <td>{format(current)}</td>
                  <td>{format(previous)}</td>
                  <td>{changeLabel(current, previous)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className={`${ADM.reportPanel} ${ADM.reportFull}`}>
        <header>
          <h2>{t('Xu hướng đơn hàng theo ngày', 'Daily order trend')}</h2>
          <p>
            {t(
              'Giá trị đơn hợp lệ và số đơn tạo trong từng ngày của kỳ đang chọn.',
              'Eligible order value and created orders for each day in the selected period.',
            )}
          </p>
        </header>
        <div className={ADM.trendScroll}>
          <div className={ADM.salesTrend}>
            {overview.trend.map((day) => {
              const height = Math.max(3, (day.orderValue / maxDailyValue) * 100)
              return (
                <div
                  className={ADM.salesTrendDay}
                  key={day.date}
                  title={`${day.date} · ${money(day.orderValue, locale)} · ${count(day.orderCount)} ${t('đơn', 'orders')}`}
                >
                  <span className={ADM.salesTrendValue}>
                    {day.orderValue ? count(day.orderCount) : ''}
                  </span>
                  <span className={ADM.salesTrendBar} style={{ height: `${height}%` }} />
                  <time>{day.date.slice(5)}</time>
                </div>
              )
            })}
          </div>
        </div>
        <div className={`${ADM.tableWrap} ${ADM.tableScroll}`}>
          <table className={ADM.reportTable}>
            <thead>
              <tr>
                <th>{t('Ngày', 'Date')}</th>
                <th>{t('Số đơn', 'Orders')}</th>
                <th>{t('Giá trị đơn hợp lệ', 'Eligible order value')}</th>
                <th>{t('Tin nhắn đến', 'Incoming messages')}</th>
              </tr>
            </thead>
            <tbody>
              {overview.trend.map((day) => (
                <tr key={day.date}>
                  <th scope="row">{day.date}</th>
                  <td>{count(day.orderCount)}</td>
                  <td>{money(day.orderValue, locale)}</td>
                  <td>{count(day.incomingMessages)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {renderAdminReportPanel(model)}

      {renderAdminReportGrid(model)}
      <p className={ADM.readonlyNote}>
        <ShoppingBag size={14} />
        {t(
          'Báo cáo chỉ đọc. Kỳ lọc theo ngày tạo đơn/vận đơn; trạng thái là trạng thái hiện tại. Giá trị không phải doanh thu thuần, chưa trừ chi phí và chưa đối soát tiền thực nhận.',
          'Read-only report. Period filters by order/shipment creation date; statuses are current. Values are not net revenue, do not deduct costs and are not reconciled to received funds.',
        )}
      </p>
    </>
  )
}
