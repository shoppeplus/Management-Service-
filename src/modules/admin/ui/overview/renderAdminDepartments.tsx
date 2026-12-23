import { BriefcaseBusiness, Headphones, ShoppingBag, Truck, Users } from 'lucide-react'
import { Link } from 'react-router-dom'
import { money } from '../../../../lib/operationDomain'
import { ADM } from '../../../../components/adminReportClasses'
import { DASH, DASH_TONES } from '../../../../components/dashboardShellClasses'
import type { AdminPageViewState } from './useAdminPageModel'

export function renderAdminDepartments(model: AdminPageViewState) {
  const {
    t,
    locale,
    employeeOverview,
    overview,
    openTickets,
    activeOrders,
    count,
    translatedStatus,
    departmentState,
    overdueJobs,
    careCompletionRate,
    employeeCompletionRate,
  } = model
  return (
    <section className={ADM.departments} aria-label={t('Tình hình bộ phận', 'Department status')}>
      <Link className={ADM.departmentCard} to="/orders">
        <header>
          <span className={`${DASH.icon} ${DASH_TONES.blue}`}>
            <ShoppingBag size={18} />
          </span>
          <div>
            <h2>{t('Bán hàng', 'Sales')}</h2>
            <p>{t('Đơn trong kỳ và trạng thái đang làm', 'Period orders and active work')}</p>
          </div>
          {departmentState(activeOrders.length >= 20)}
        </header>
        <dl>
          <div>
            <dt>{t('Đơn đang xử lý', 'Orders in progress')}</dt>
            <dd>{count(activeOrders.length)}</dd>
          </div>
          <div>
            <dt>{t('Giá trị đơn trong kỳ', 'Eligible order value')}</dt>
            <dd>{money(overview.summary.orderValue, locale)}</dd>
          </div>
          <div>
            <dt>{t('Đơn đã giao trong kỳ', 'Delivered in period')}</dt>
            <dd>
              {count(
                overview.orderStatuses.find((item) => item.status === 'delivered')?.count ?? 0,
              )}
            </dd>
          </div>
        </dl>
        <div className={ADM.statusList} aria-label={t('Đơn theo trạng thái', 'Orders by status')}>
          {overview.orderStatuses
            .filter((item) => item.count > 0)
            .map((item) => (
              <span key={item.status}>
                {translatedStatus(item.status)} <strong>{count(item.count)}</strong>
              </span>
            ))}
        </div>
      </Link>
      <Link className={ADM.departmentCard} to="/care">
        <header>
          <span className={`${DASH.icon} ${DASH_TONES.amber}`}>
            <Headphones size={18} />
          </span>
          <div>
            <h2>{t('Chăm sóc khách hàng', 'Customer care')}</h2>
            <p>{t('Yêu cầu mở và mức độ quá hạn', 'Open requests and overdue SLA')}</p>
          </div>
          {departmentState(overview.workload.overdueTickets > 0 || openTickets.length >= 20)}
        </header>
        <dl>
          <div>
            <dt>{t('Yêu cầu chăm sóc mở', 'Open care requests')}</dt>
            <dd>{count(openTickets.length)}</dd>
          </div>
          <div>
            <dt>{t('Yêu cầu quá hạn', 'Overdue requests')}</dt>
            <dd>{count(overview.workload.overdueTickets)}</dd>
          </div>
          <div>
            <dt>{t('Tỷ lệ hoàn thành', 'Completion rate')}</dt>
            <dd>{careCompletionRate}%</dd>
          </div>
        </dl>
      </Link>
      <Link className={ADM.departmentCard} to="/logistics">
        <header>
          <span className={`${DASH.icon} ${DASH_TONES.red}`}>
            <Truck size={18} />
          </span>
          <div>
            <h2>{t('Kho vận', 'Logistics')}</h2>
            <p>{t('Vận chuyển và sự cố giao hàng', 'Shipping and delivery exceptions')}</p>
          </div>
          {departmentState(overview.workload.shipmentExceptions > 0)}
        </header>
        <dl>
          <div>
            <dt>{t('Đơn đang xử lý', 'Orders in progress')}</dt>
            <dd>{count(overview.workload.ordersToProcess)}</dd>
          </div>
          <div>
            <dt>{t('Sự cố giao hàng', 'Delivery exceptions')}</dt>
            <dd>{count(overview.workload.shipmentExceptions)}</dd>
          </div>
          <div>
            <dt>{t('Sản phẩm tồn thấp', 'Low-stock products')}</dt>
            <dd>{count(overview.workload.lowStockProducts.length)}</dd>
          </div>
        </dl>
      </Link>
      <Link className={ADM.departmentCard} to="/team-jobs">
        <header>
          <span className={`${DASH.icon} ${DASH_TONES.purple}`}>
            <BriefcaseBusiness size={18} />
          </span>
          <div>
            <h2>{t('Quản lý công việc', 'Work management')}</h2>
            <p>{t('Công việc theo tuần hiện tại', 'Current week assignments')}</p>
          </div>
          {departmentState(overdueJobs > 0)}
        </header>
        <dl>
          <div>
            <dt>{t('Tổng công việc', 'Total jobs')}</dt>
            <dd>{count(employeeOverview?.taskSummary.total ?? 0)}</dd>
          </div>
          <div>
            <dt>{t('Hoàn thành', 'Completed')}</dt>
            <dd>{count(employeeOverview?.taskSummary.completed ?? 0)}</dd>
          </div>
          <div>
            <dt>{t('Quá hạn', 'Overdue')}</dt>
            <dd>{count(overdueJobs)}</dd>
          </div>
        </dl>
      </Link>
      <Link className={ADM.departmentCard} to="/admin/employees">
        <header>
          <span className={`${DASH.icon} ${DASH_TONES.blue}`}>
            <Users size={18} />
          </span>
          <div>
            <h2>{t('Nhân sự', 'People')}</h2>
            <p>{t('Nhân viên đang có quyền làm việc', 'Employees with active access')}</p>
          </div>
          {departmentState(false)}
        </header>
        <dl>
          <div>
            <dt>{t('Nhân viên', 'Employees')}</dt>
            <dd>
              {count(employeeOverview?.groups.flatMap((group) => group.employees).length ?? 0)}
            </dd>
          </div>
          <div>
            <dt>{t('Công việc hoàn thành', 'Jobs completed')}</dt>
            <dd>{count(employeeOverview?.taskSummary.completed ?? 0)}</dd>
          </div>
          <div>
            <dt>{t('Tỷ lệ hoàn thành', 'Completion rate')}</dt>
            <dd>{employeeCompletionRate}%</dd>
          </div>
        </dl>
      </Link>
    </section>
  )
}
