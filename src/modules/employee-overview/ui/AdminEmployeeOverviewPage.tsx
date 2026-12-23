import AdminEmployeeOverview from './AdminEmployeeOverview'
import { useI18n } from '../../../i18n'
import { EO } from '../../../components/employee-overview/classes'

export default function AdminEmployeeOverviewPage() {
  const { t } = useI18n()
  return (
    <main className={EO.page} aria-label={t('Tổng quan quản trị', 'Admin overview')}>
      <AdminEmployeeOverview backHref="/admin" />
    </main>
  )
}
