import { CatalogImportWizard } from '../../components/catalog-import/CatalogImportWizard'
import type { CategoryBranch } from '../../types/productCatalog'
import type { InventorySnapshot } from './types'

export default function ProductImportForm({
  data,
  categories,
  onClose,
}: {
  data: InventorySnapshot
  categories: CategoryBranch[]
  onClose: () => void
}) {
  return (
    <CatalogImportWizard
      warehouses={data.warehouses}
      categories={categories}
      existingSkus={data.skus.map((sku) => ({ sku: sku.sku }))}
      onClose={onClose}
    />
  )
}
