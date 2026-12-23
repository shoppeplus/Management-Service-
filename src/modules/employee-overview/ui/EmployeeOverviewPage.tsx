import { employeeOverviewService } from '../service'
import EmployeeOverviewPanel from '../../../components/employee-overview/EmployeeOverviewPanel'
import { EO } from '../../../components/employee-overview/classes'

export default function EmployeeOverviewPage() {
  return (
    <main className={EO.page}>
      <EmployeeOverviewPanel service={employeeOverviewService} backHref="/dashboard" />
    </main>
  )
}
