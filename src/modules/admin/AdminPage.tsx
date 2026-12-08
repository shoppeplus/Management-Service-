import { Navigate } from 'react-router-dom'
import '../../components/shared-panels.css'
import '../../components/panels/inventory.css'
import './admin.css'
import { useAdminPageModel } from './ui/overview/useAdminPageModel'
import { renderDashboardPage } from './ui/overview/renderDashboardPage'

export default function AdminPage() {
  const model = useAdminPageModel()
  const { isLive, validSection, isTeamPage, isChannelsPage } = model
  if (!validSection || ((isTeamPage || isChannelsPage) && !isLive))
    return <Navigate to="/admin" replace />
  return renderDashboardPage(model)
}
