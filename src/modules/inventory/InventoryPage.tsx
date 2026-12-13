import { useInventoryPageController } from './useInventoryPageController'
import { InventoryWorkspace } from './InventoryWorkspace'

export default function InventoryPage() {
  const controller = useInventoryPageController()
  return <InventoryWorkspace controller={controller} />
}
