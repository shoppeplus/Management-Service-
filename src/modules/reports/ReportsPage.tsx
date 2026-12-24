import { AlertTriangle, ArrowUpRight, Clock3, RefreshCw } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useI18n } from '../../i18n'
import { canAccessModule, useAppAccess } from '../../lib/access'
import { ACCOUNTING_ENABLED } from '../../lib/featureFlags'
import { buildDashboard } from '../../lib/dashboardMetrics'
import type { DashboardPeriod } from '../../lib/dashboardMetrics'
import { useOperations } from '../../lib/operationsContext'
import { operationsErrorMessage } from '../operations/service'
import { SalesReport } from '../../components/AdminReports'
import AccountingLedger from './AccountingLedger'
import { DASH } from '../../components/dashboardShellClasses'
import { RPT } from './classes'
import { OPS } from '../../components/operationsClasses'

export default function ReportsPage() {
  const { inbox, data, refresh, busy } = useOperations()
  const { t, locale } = useI18n()
  const access = useAppAccess()
  const canReadAccounting = ACCOUNTING_ENABLED && access.permissions.includes('accounting.read')
  const canOpenAccountingWorkspace = ACCOUNTING_ENABLED && canAccessModule('Accounting', access)
  const [days, setDays] = useState<DashboardPeriod>(30)
  const [now, setNow] = useState(() => new Date())
  const [updatedAt, setUpdatedAt] = useState(() => new Date())
  const [refreshing, setRefreshing] = useState(false)
  const [refreshError, setRefreshError] = useState('')
  const [section, setSection] = useState<'sales' | 'accounting'>('sales')
  const refreshLock = useRef(false)
  const mounted = useRef(true)
  const overview = useMemo(() => buildDashboard(inbox, data, days, now), [inbox, data, days, now])
  const displayDate = (value: string) =>
    new Date(`${value}T12:00:00`).toLocaleDateString(locale === 'vi' ? 'vi-VN' : 'en-GB', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    })

  useEffect(() => {
    mounted.current = true
    const timer = setInterval(() => {
      if (!document.hidden) setNow(new Date())
    }, 60_000)
    return () => {
      mounted.current = false
      clearInterval(timer)
    }
  }, [])

  const reload = async () => {
    if (refreshLock.current || busy) return
    refreshLock.current = true
    setRefreshing(true)
    setRefreshError('')
    try {
      await refresh()
      if (mounted.current) {
        const current = new Date()
        setNow(current)
        setUpdatedAt(current)
      }
    } catch (cause) {
      if (mounted.current) setRefreshError(operationsErrorMessage(cause, locale))
    } finally {
      refreshLock.current = false
      if (mounted.current) setRefreshing(false)
    }
  }

  return (
    <main
      className={RPT.page}
      aria-label={t(
        section === 'sales' ? 'Báo cáo doanh thu' : 'Sổ kế toán',
        section === 'sales' ? 'Revenue reports' : 'Accounting ledger',
      )}
    >
      {section === 'sales' && (
        <>
          <header className={DASH.heading}>
            <div>
              <span className={DASH.eyebrow}>
                <span />
                {t('BÁO CÁO BÁN HÀNG', 'SALES REPORTING')}
              </span>
              <h1>{t('Báo cáo doanh thu', 'Revenue reports')}</h1>
              <p>
                {t(
                  'Phân tích giá trị đơn hàng, thanh toán, vận chuyển và sản phẩm bán chạy theo từng kỳ.',
                  'Analyze order value, payments, shipping and top-selling products over time.',
                )}
              </p>
            </div>
            <div className={DASH.headingActions}>
              <button
                type="button"
                className={DASH.refresh}
                disabled={refreshing || busy}
                onClick={() => void reload()}
              >
                <RefreshCw size={15} className={refreshing ? 'spin' : ''} />
                {refreshing
                  ? t('Đang cập nhật…', 'Refreshing…')
                  : t('Làm mới số liệu', 'Refresh data')}
              </button>
            </div>
          </header>

          <div className={RPT.filterBar}>
            <div
              className={DASH.periodFilter}
              role="group"
              aria-label={t('Khoảng thời gian báo cáo', 'Report period')}
            >
              {([7, 30, 90] as const).map((period) => (
                <button
                  type="button"
                  key={period}
                  aria-pressed={period === days}
                  onClick={() => setDays(period)}
                >
                  {period} {t('ngày', 'days')}
                </button>
              ))}
            </div>
            <span className={RPT.dateRange}>
              {displayDate(overview.period.start)} – {displayDate(overview.period.end)}
            </span>
            <span className={`${DASH.updated} max-[700px]:!ml-0`}>
              <Clock3 size={13} />
              <span>{t('Cập nhật', 'Updated')}</span>
              <time dateTime={updatedAt.toISOString()}>
                {updatedAt.toLocaleTimeString(locale === 'vi' ? 'vi-VN' : 'en-GB', {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </time>
            </span>
          </div>

          {refreshError && (
            <div className={DASH.refreshError} role="alert">
              <AlertTriangle size={18} />
              <div>
                <strong>{t('Chưa cập nhật được số liệu', 'Unable to refresh data')}</strong>
                <p>{refreshError}</p>
              </div>
            </div>
          )}
        </>
      )}

      {canReadAccounting && (
        <div
          className={RPT.sectionSwitch}
          role="tablist"
          aria-label={t('Loại báo cáo', 'Report type')}
        >
          <button
            type="button"
            role="tab"
            aria-selected={section === 'sales'}
            onClick={() => setSection('sales')}
          >
            {t('Báo cáo bán hàng', 'Sales reports')}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={section === 'accounting'}
            onClick={() => setSection('accounting')}
          >
            {t('Sổ kế toán', 'Accounting ledger')}
          </button>
        </div>
      )}

      <div className={RPT.content}>
        {section === 'sales' || !canReadAccounting ? (
          <SalesReport inbox={inbox} data={data} overview={overview} now={now} />
        ) : (
          <>
            {canOpenAccountingWorkspace && (
              <div className={OPS.inlineNotice} style={{ marginBottom: '12px' }}>
                <span>
                  {t(
                    'Để duyệt đơn mua hàng (PO) và làm việc đầy đủ với sổ sách kế toán, hãy mở không gian Kế toán chuyên biệt.',
                    'For purchase order approvals and full bookkeeping workflows, open the dedicated Accounting workspace.',
                  )}
                </span>{' '}
                <Link
                  to="/accounting"
                  className="inline-flex items-center gap-1 font-medium underline"
                >
                  {t('Mở Không gian Kế toán', 'Open Accounting workspace')}
                  <ArrowUpRight size={14} />
                </Link>
              </div>
            )}
            <AccountingLedger />
          </>
        )}
      </div>
    </main>
  )
}
