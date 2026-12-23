import type { EmployeePanelService } from '../../types/employeeOverview'
import { useEmployeeOverviewPanelModel } from './employee-panel/useEmployeeOverviewPanelModel'
import { renderEmployeeOverviewHeader } from './employee-panel/renderEmployeeOverviewHeader'

export default function EmployeeOverviewPanel({
  service,
  compact = false,
  backHref,
}: {
  service: EmployeePanelService
  compact?: boolean
  backHref?: string
}) {
  const model = useEmployeeOverviewPanelModel({ compact, backHref, service })
  return renderEmployeeOverviewHeader(model)
}
