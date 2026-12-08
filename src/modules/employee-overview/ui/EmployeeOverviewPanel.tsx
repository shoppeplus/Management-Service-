import '../employee-overview.css'
import { useEmployeeOverviewPanelModel } from './employee-panel/useEmployeeOverviewPanelModel'
import { renderEmployeeOverviewHeader } from './employee-panel/renderEmployeeOverviewHeader'

export default function EmployeeOverviewPanel({
  compact = false,
  backHref,
}: {
  compact?: boolean
  backHref?: string
}) {
  const model = useEmployeeOverviewPanelModel({ compact, backHref })
  return renderEmployeeOverviewHeader(model)
}
