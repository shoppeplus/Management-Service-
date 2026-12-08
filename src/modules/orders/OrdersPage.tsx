import './orders.css'
import '../../components/panels/inventory.css'
import { useLiveOrdersWorkspaceModel } from './ui/workspace/useLiveOrdersWorkspaceModel'
import { renderOpsPage } from './ui/workspace/renderOpsPage'

function LiveOrdersWorkspace() {
  const model = useLiveOrdersWorkspaceModel()
  return renderOpsPage(model)
}

import { APP_MODE } from '../../services/inboxService'
import DemoOrdersView from './ui/DemoOrdersView'

export default function OrdersPage() {
  if (APP_MODE === 'demo') return <DemoOrdersView />
  return <LiveOrdersWorkspace />
}
