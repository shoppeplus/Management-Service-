import AdminEmployeeOverview from './AdminEmployeeOverview'
import { useI18n } from '../../../i18n'

export default function AdminEmployeeOverviewPage() {
  const { t } = useI18n()
  return (
    <main className="employee-overview-page" aria-label={t('Tổng quan quản trị', 'Admin overview')}>
      <AdminEmployeeOverview backHref="/admin" />
    </main>
  )
}
