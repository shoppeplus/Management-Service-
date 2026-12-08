import { Plus, RefreshCw } from 'lucide-react'
import { Link } from 'react-router-dom'
import { canAccessModule } from '../../../../lib/access'
import type { DashboardPageViewState } from './useDashboardPageModel'
export function DashboardHeading({ model }: { model: DashboardPageViewState }) {
  const { busy, t, access, refreshing, reload } = model
  return (
    <header className="dashboard-heading">
      <div>
        <span className="dashboard-eyebrow">
          <span />
          {t('KHÔNG GIAN KINH DOANH', 'BUSINESS WORKSPACE')}
        </span>
        <h1>
          {t('Tổng quan', 'Overview')}
          <span className="dashboard-heading-dot">.</span>
        </h1>
        <p>
          {t(
            'Một góc nhìn rõ ràng để bắt đầu ngày làm việc.',
            'A clear view of your business, ready for the day ahead.',
          )}
        </p>
      </div>
      <div className="dashboard-heading-actions">
        <button
          type="button"
          className="dashboard-refresh"
          disabled={refreshing || busy}
          onClick={() => void reload()}
        >
          <RefreshCw size={15} className={refreshing ? 'spin' : ''} />
          {refreshing ? t('Đang cập nhật', 'Refreshing') : t('Làm mới', 'Refresh')}
        </button>
        {canAccessModule('Orders', access) && (
          <Link to="/orders?create=1" className="button button-primary">
            <Plus size={16} />
            {t('Tạo đơn hàng', 'Create order')}
          </Link>
        )}
      </div>
    </header>
  )
}
