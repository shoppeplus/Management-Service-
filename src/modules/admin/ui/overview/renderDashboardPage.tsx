import { AlertTriangle, RefreshCw, ShieldCheck } from 'lucide-react'
import { Link } from 'react-router-dom'
import { notifyAuthenticationExpired } from '../../../../services/authSession'
import EmployeeManagement from '../EmployeeManagement'
import { CustomerCareReport, SalesReport, WorkReport } from '../../../../components/AdminReports'
import ChannelDistributionPanel from '../../../../components/channels/ChannelDistributionPanel'
import type { AdminPageViewState } from './useAdminPageModel'
import { renderDashboardFilterBar } from './renderDashboardFilterBar'
import { renderAdminDepartments } from './renderAdminDepartments'
import { renderAdminLowerGrid } from './renderAdminLowerGrid'

export function renderDashboardPage(model: AdminPageViewState) {
  const {
    t,
    access,
    inbox,
    data,
    now,
    refreshing,
    refreshError,
    section,
    isTeamPage,
    isChannelsPage,
    overview,
    pageTitles,
    pageDescriptions,
    refreshData,
    cards,
  } = model
  return (
    <main
      className="dashboard-page admin-page"
      aria-label={t('Trung tâm quản trị', 'Admin overview')}
    >
      <header className="dashboard-heading">
        <div>
          <span className="dashboard-eyebrow">
            <span />
            {t('TRUNG TÂM QUẢN TRỊ', 'ADMIN CONTROL CENTER')}
          </span>
          <h1>
            {t(pageTitles[section].vi, pageTitles[section].en)}
            <span className="dashboard-heading-dot">.</span>
          </h1>
          <p>{t(pageDescriptions[section].vi, pageDescriptions[section].en)}</p>
        </div>
        <div className="dashboard-heading-actions">
          <button
            type="button"
            className="dashboard-refresh"
            disabled={refreshing}
            onClick={() => void refreshData()}
          >
            <RefreshCw size={15} className={refreshing ? 'spin' : ''} />
            {refreshing ? t('Đang cập nhật…', 'Refreshing…') : t('Làm mới', 'Refresh')}
          </button>
        </div>
      </header>
      {!isTeamPage && !isChannelsPage && renderDashboardFilterBar(model)}
      {refreshError && (
        <div className="dashboard-refresh-error" role="alert">
          <AlertTriangle size={18} />
          <div>
            <strong>{t('Chưa cập nhật được số liệu', 'Unable to refresh data')}</strong>
            <p>{refreshError}</p>
          </div>
        </div>
      )}
      {isTeamPage ? (
        <EmployeeManagement
          currentRole={access.role}
          onSessionExpired={notifyAuthenticationExpired}
        />
      ) : isChannelsPage ? (
        <ChannelDistributionPanel mode="live" />
      ) : section === 'sales' ? (
        <SalesReport inbox={inbox} data={data} overview={overview} now={now} />
      ) : section === 'care' ? (
        <CustomerCareReport inbox={inbox} data={data} overview={overview} now={now} />
      ) : section === 'work' ? (
        <WorkReport inbox={inbox} data={data} overview={overview} now={now} />
      ) : (
        <>
          <section className="dashboard-metrics" aria-label={t('Chỉ số chính', 'Key metrics')}>
            {cards.map(
              ({ title, value, detail, icon: Icon, tone, href, comparison: change, spark }) => (
                <Link className="dashboard-metric admin-kpi-card" key={title} to={href}>
                  <div className="dashboard-metric-heading">
                    <span>{title}</span>
                    <span className={`dashboard-icon dashboard-tone-${tone}`}>
                      <Icon size={18} />
                    </span>
                  </div>
                  <strong className="dashboard-metric-value">{value}</strong>
                  <p>{detail}</p>
                  <div className="admin-kpi-footer">
                    <span className="admin-kpi-comparison">{change}</span>
                    {spark}
                  </div>
                </Link>
              ),
            )}
          </section>
          {renderAdminDepartments(model)}
          {renderAdminLowerGrid(model)}
          <p className="admin-readonly-note">
            <ShieldCheck size={14} />
            {t(
              'Bảng điều khiển chỉ tổng hợp dữ liệu đã được cấp quyền. Thay đổi trạng thái và trả lời khách được thực hiện trong từng phân hệ.',
              'This dashboard only summarizes data your account can access. Update statuses and reply to customers in their assigned modules.',
            )}
          </p>
        </>
      )}
    </main>
  )
}
