import type { AdminReportProps } from './reportUtils'
import { useSalesReportModel } from './sales/useSalesReportModel'
import { renderAdminReportPanelSection } from './sales/renderAdminReportPanelSection'

export function SalesReport({ inbox, data, overview, now }: AdminReportProps) {
  const model = useSalesReportModel({ inbox, data, overview, now })
  return renderAdminReportPanelSection(model)
}
