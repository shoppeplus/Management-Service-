import type { AdminReportProps } from './reportUtils'
import { useWorkReportModel } from './work/useWorkReportModel'
import { renderAdminReportPanel } from './work/renderAdminReportPanel'

export function WorkReport({ inbox, data, overview, now }: AdminReportProps) {
  const model = useWorkReportModel({ inbox, data, overview, now })
  return renderAdminReportPanel(model)
}
