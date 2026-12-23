import { teamJobsService, hierarchyTierForRole } from '../../service'
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  LogIn,
  LogOut,
  Plus,
  RefreshCw,
  ShieldCheck,
  Store,
  Users,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import ChannelDistributionPanel from '../../../../components/channels/ChannelDistributionPanel'
import { Modal } from '../../../../components/shared'
import TeamScopeManager from '../../../../components/teams/TeamScopeManager'
import TikTokShopAssignmentManager from '../../../../components/TikTokShopAssignmentManager'
import type { TeamJobsPageViewState } from './useTeamJobsPageModel'
import { TeamJobsSummaryBar } from './TeamJobsSummaryBar'
import { renderTeamJobsPanel } from './renderTeamJobsPanel'
import { renderTeamJobsPanelSection } from './renderTeamJobsPanelSection'
import { TJ, teamAssignmentTableClass } from './classes'

export function renderTeamJobsPage(model: TeamJobsPageViewState) {
  const {
    t,
    access,
    isLive,
    tier,
    allowTeamManage,
    allowTeamRead,
    allowJobAssign,
    scope,
    tenantUsers,
    assignments,
    loading,
    error,
    notice,
    statusFilter,
    activeTab,
    setActiveTab,
    createModalOpen,
    setCreateModalOpen,
    refreshKey,
    handleManualRefresh,
    openJobsWithFilter,
    loadData,
    assignableShopUsers,
    summary,
    handleSignOut,
  } = model

  const showJobs = tier !== 'F0'
  const canAssignJobsHere = allowJobAssign && showJobs
  const hasTeamTab = isLive && (allowTeamManage || (allowTeamRead && assignments.length > 0))
  const hasChannelsTab = isLive && tier === 'F1'
  const tabCount = Number(hasTeamTab) + Number(showJobs) + Number(hasChannelsTab)
  const showTabs = isLive && tabCount > 1
  const resolvedTab =
    activeTab === 'team' && hasTeamTab
      ? 'team'
      : activeTab === 'channels' && hasChannelsTab
        ? 'channels'
        : showJobs
          ? 'jobs'
          : hasTeamTab
            ? 'team'
            : 'jobs'

  return (
    <main className={TJ.page} aria-label={t('Nhóm & Công việc', 'Team & Jobs')}>
      <header className={TJ.header}>
        <div className={TJ.headingCopy}>
          <div className={TJ.titleRow}>
            <h1 className={TJ.title}>
              {showJobs
                ? t('Phân nhóm & Quản lý công việc', 'Team Hierarchy & Work Jobs')
                : t('Phân nhóm & Phạm vi ngành hàng', 'Team Hierarchy & Category Scopes')}
            </h1>
            <span className={TJ.tier}>
              <ShieldCheck size={12} aria-hidden="true" />
              <span>
                {tier} · {access.role}
              </span>
            </span>
          </div>
          <p className={TJ.description}>
            {showJobs
              ? t(
                  'Điều phối phân nhóm, kênh bán và tiến độ thực thi công việc.',
                  'Manage team structure, channels, and work execution.',
                )
              : t(
                  'Điều phối cơ cấu nhân sự F1/F2 và phân quyền phạm vi ngành hàng theo từng tài khoản.',
                  'Manage F1/F2 team structure and product category scopes per account.',
                )}
          </p>
        </div>

        <div className={TJ.actions}>
          {isLive ? (
            <>
              {canAssignJobsHere && (
                <button
                  type="button"
                  onClick={() => setCreateModalOpen(true)}
                  className={TJ.btnPrimary}
                >
                  <Plus size={15} aria-hidden="true" />
                  {t('Giao công việc', 'Assign Job')}
                </button>
              )}
              {allowTeamManage && (
                <Link
                  to="/admin/team"
                  className={canAssignJobsHere ? TJ.btnSecondary : TJ.btnPrimary}
                >
                  <Users size={14} aria-hidden="true" />
                  {t('Quản lý tài khoản', 'Manage Accounts')}
                </Link>
              )}
              <button
                type="button"
                disabled={loading}
                onClick={() => void handleManualRefresh()}
                className={TJ.btnIcon}
                title={t('Làm mới dữ liệu', 'Refresh data')}
                aria-label={t('Làm mới dữ liệu', 'Refresh data')}
              >
                <RefreshCw size={15} className={loading ? 'animate-spin' : ''} aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => void handleSignOut()}
                className={TJ.btnGhost}
                title={t('Đăng xuất / Đổi tài khoản', 'Sign out / Switch account')}
              >
                <LogOut size={14} aria-hidden="true" />
                <span>{t('Đổi tài khoản', 'Switch account')}</span>
              </button>
            </>
          ) : (
            <Link to="/login" className={TJ.btnPrimary}>
              <LogIn size={15} aria-hidden="true" />
              {t('Trang đăng nhập (/login)', 'Go to Login (/login)')}
            </Link>
          )}
        </div>
      </header>

      {!isLive && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          {t(
            'Chức năng phân nhóm và công việc theo RBAC yêu cầu kết nối Live API Mode.',
            'RBAC team hierarchy and work jobs require Live API Mode.',
          )}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-red-300 bg-red-50 p-4 text-sm text-red-800"
        >
          <AlertTriangle size={18} className="shrink-0 mt-0.5" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 p-3 text-sm text-emerald-800"
        >
          <CheckCircle2 size={16} aria-hidden="true" />
          <span>{notice}</span>
        </div>
      )}

      {scope && !scope.isTenantWide && (
        <section className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          <strong className="text-slate-800">
            {t('Danh mục sản phẩm được giao:', 'Assigned product categories:')}
          </strong>{' '}
          <span className="text-slate-600">
            {scope.categories.length > 0
              ? scope.categories.join(', ')
              : t('Chưa có danh mục nào', 'None assigned')}
          </span>
        </section>
      )}

      {showJobs && (
        <TeamJobsSummaryBar
          t={t}
          summary={summary}
          statusFilter={statusFilter}
          isJobsActive={resolvedTab === 'jobs'}
          onSelectStatus={openJobsWithFilter}
        />
      )}

      {showTabs && (
        <nav className={TJ.tabs} role="tablist" aria-label={t('Khu vực quản lý', 'Sections')}>
          {hasTeamTab && (
            <button
              type="button"
              role="tab"
              aria-selected={resolvedTab === 'team'}
              className={resolvedTab === 'team' ? TJ.tabActive : TJ.tab}
              onClick={() => setActiveTab('team')}
            >
              <Users size={15} aria-hidden="true" />
              <span>
                {allowTeamManage
                  ? t('Phân nhóm & Ngành hàng', 'Team & Categories')
                  : t('Phân công nhóm', 'Team Assignments')}
              </span>
              <span className={resolvedTab === 'team' ? TJ.tabCountActive : TJ.tabCount}>
                {assignments.length}
              </span>
            </button>
          )}
          {showJobs && (
            <button
              type="button"
              role="tab"
              aria-selected={resolvedTab === 'jobs'}
              className={resolvedTab === 'jobs' ? TJ.tabActive : TJ.tab}
              onClick={() => setActiveTab('jobs')}
            >
              <ClipboardList size={15} aria-hidden="true" />
              <span>{t('Danh sách công việc', 'Work Jobs')}</span>
              <span className={resolvedTab === 'jobs' ? TJ.tabCountActive : TJ.tabCount}>
                {summary.total}
              </span>
            </button>
          )}
          {hasChannelsTab && (
            <button
              type="button"
              role="tab"
              aria-selected={resolvedTab === 'channels'}
              className={resolvedTab === 'channels' ? TJ.tabActive : TJ.tab}
              onClick={() => setActiveTab('channels')}
            >
              <Store size={15} aria-hidden="true" />
              <span>{t('Kênh & Shop', 'Channels & Shops')}</span>
            </button>
          )}
        </nav>
      )}

      {resolvedTab === 'team' && allowTeamManage && isLive && (
        <TeamScopeManager
          service={teamJobsService}
          hierarchyTierForRole={hierarchyTierForRole}
          users={tenantUsers}
          onChanged={loadData}
          refreshKey={refreshKey}
          embedded
        />
      )}

      {resolvedTab === 'team' && !allowTeamManage && allowTeamRead && assignments.length > 0 && (
        <section className="mx-auto w-[min(100%,1440px)] rounded-[12px] border border-[#e2e5ed] bg-white p-5 shadow-[0_2px_6px_rgb(15_23_42/3%)] max-[640px]:rounded-[10px] max-[640px]:p-[14px]">
          <header className="mb-[15px] flex items-center gap-[10px]">
            <span
              className="grid h-[34px] w-[34px] shrink-0 place-items-center rounded-[9px] bg-[#f1efff] text-[#6157d8]"
              aria-hidden="true"
            >
              <Users size={17} />
            </span>
            <h2 className="m-0 text-[15px] font-bold text-[#25263a]">
              {t('Danh sách phân công nhóm', 'Team Assignments')}
            </h2>
            <span className="ml-auto rounded-full bg-[#f3f4f8] px-[9px] py-[5px] text-[11px] font-[650] whitespace-nowrap text-[#606779]">
              {assignments.length} {t('thành viên', 'members')}
            </span>
          </header>
          <div className="overflow-x-auto rounded-[9px] border border-[#e4e6ed]">
            <table className={teamAssignmentTableClass}>
              <thead>
                <tr className="border-b text-slate-500">
                  <th scope="col">{t('Nhân viên (F2)', 'Member (F2)')}</th>
                  <th scope="col">{t('Vai trò', 'Role')}</th>
                  <th scope="col">{t('Trưởng nhóm (F1)', 'Leader (F1)')}</th>
                </tr>
              </thead>
              <tbody>
                {assignments.map((item) => (
                  <tr key={item.id}>
                    <td className="font-[650] !text-[#252b3a]">{item.userName}</td>
                    <td>
                      <span className="inline-flex rounded-[6px] bg-[#f1f3f7] px-2 py-1 text-[11px] font-semibold text-[#596273]">
                        {item.userRole}
                      </span>
                    </td>
                    <td className="font-semibold !text-[#5146aa]">{item.leaderName}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {resolvedTab === 'channels' && isLive && tier === 'F1' && (
        <section
          className="space-y-3"
          aria-label={t('Phân bổ kênh cho Sale trong nhóm', 'Channel distribution for team sales')}
        >
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              {t('Phân bổ kênh & chia hội thoại cho Sale', 'Assigned channels & sale distribution')}
            </h2>
            <p className="text-sm text-slate-600">
              {t(
                'Các kênh Messenger, TikTok, Shopee, Lazada được Admin giao cho bạn. Chọn Sale trong nhóm để chia hội thoại.',
                'Channels assigned to you by Admin. Choose team sales to distribute conversations.',
              )}
            </p>
          </div>
          <ChannelDistributionPanel mode="live" />
        </section>
      )}

      {resolvedTab === 'channels' && isLive && tier === 'F1' && (
        <TikTokShopAssignmentManager users={assignableShopUsers} />
      )}

      {showJobs && resolvedTab === 'jobs' && renderTeamJobsPanelSection(model)}

      {createModalOpen && canAssignJobsHere && isLive && (
        <Modal
          title={t('Giao công việc mới', 'Assign New Job')}
          wide
          onClose={() => setCreateModalOpen(false)}
        >
          {renderTeamJobsPanel(model)}
        </Modal>
      )}
    </main>
  )
}
