import { useEmployeeManagementModel } from './employee-management/useEmployeeManagementModel'
import { renderInvPanel } from './employee-management/renderInvPanel'

export default function EmployeeManagement({
  currentRole,
  onSessionExpired,
}: {
  currentRole: string
  onSessionExpired: () => void
}) {
  const model = useEmployeeManagementModel({ currentRole, onSessionExpired })
  return renderInvPanel(model)
}
