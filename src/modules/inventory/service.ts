export * from '../../services/inventory'
export {
  createProductXlsxTemplate,
  parseProductCsv,
  parseProductXlsx,
  type ProductImportRow,
} from './productImport'

import { inventoryService as shared } from '../../services/inventory'
import { workspaceRequest, type WorkspaceRequest, type WorkspaceData } from './workspaceApi'
export type { WorkspaceData } from './workspaceApi'

export const workspaceService = {
  load(filters?: Parameters<typeof shared.load>[0] | WorkspaceRequest): Promise<WorkspaceData> {
    return filters && 'query' in filters ? workspaceRequest(filters) : shared.load(filters)
  },
  command(
    action: string,
    input: Record<string, unknown>,
    view?: WorkspaceRequest,
  ): Promise<WorkspaceData> {
    return view ? workspaceRequest(view, { action, input }) : shared.command(action, input)
  },
}
