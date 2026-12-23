import { Plus, RefreshCw } from 'lucide-react'
import { Link } from 'react-router-dom'
import { canAccessModule } from '../../../../lib/access'
import { DB } from '../classes'
import type { DashboardPageViewState } from './useDashboardPageModel'
export function DashboardHeading({ model }: { model: DashboardPageViewState }) {
  const { busy, t, access, refreshing, reload } = model
  return (
    <header className={DB.heading}>
      <div className={DB.headingCopy}>
        <h1>{t('Tổng quan', 'Overview')}</h1>
        <p>
          {t(
            'Theo dõi doanh số, tình trạng đơn hàng và đầu việc vận hành cần xử lý.',
            'Track order performance, deliveries, and active operational queues.',
          )}
        </p>
      </div>
      <div className={DB.headingActions}>
        <button
          type="button"
          className={DB.refresh}
          disabled={refreshing || busy}
          onClick={() => void reload()}
        >
          <RefreshCw size={15} className={refreshing ? 'spin' : ''} aria-hidden="true" />
          {refreshing ? t('Đang cập nhật', 'Refreshing') : t('Làm mới', 'Refresh')}
        </button>
        {canAccessModule('Orders', access) && (
          <Link to="/orders?create=1" className="button button-primary">
            <Plus size={16} aria-hidden="true" />
            {t('Tạo đơn hàng', 'Create order')}
          </Link>
        )}
      </div>
    </header>
  )
}
