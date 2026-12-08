import EmployeeOverviewPanel from './EmployeeOverviewPanel'

export default function EmployeeOverviewPage() {
  return (
    <main className="employee-overview-page">
      <EmployeeOverviewPanel backHref="/dashboard" />
    </main>
  )
}
