import { Navigate } from 'react-router-dom'
import { useAdminPageModel } from './ui/overview/useAdminPageModel'
import { renderDashboardPage } from './ui/overview/renderDashboardPage'

export default function AdminPage() {
  const model = useAdminPageModel()
  const { isLive, validSection, isTeamPage, isChannelsPage } = model
  if (!validSection || ((isTeamPage || isChannelsPage) && !isLive))
    return <Navigate to="/admin" replace />
  return renderDashboardPage(model)
}
