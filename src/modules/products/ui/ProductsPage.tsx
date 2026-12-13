import { useEffect, useState } from 'react'
import { ArrowDownUp, FileSpreadsheet, Plus, Search } from 'lucide-react'
import { CatalogImportWizard } from '../../../components/catalog-import/CatalogImportWizard'
import { useI18n } from '../../../i18n'
import { useAppAccess, isAdministrator } from '../../../lib/access'
import { useCatalogCategoryTree } from '../../../lib/useCatalogCategoryTree'
import { APP_MODE } from '../../../services/inboxService'
import { inventoryService } from '../../../services/inventory'
import { loadMarketplaceReconciliation } from '../../../services/marketplaceInventory'
import { filterProducts } from '../domain'
import type { Category } from '../types'
import { CategoryTreeSidebar } from './CategoryTreeSidebar'
import { CategoryEditor } from './CategoryEditor'
import { ProductEditorModal } from './ProductEditorModal'
import { ProductDetailDrawer } from './ProductDetailDrawer'
import { ProductCatalogTable } from './ProductCatalogTable'
import '../products.css'

export default function ProductsPage() {
  const { t, locale } = useI18n(),
    access = useAppAccess(),
    admin = isAdministrator(access)
  const { categories, products, loading, error, retry } = useCatalogCategoryTree()
  const [selected, select] = useState(''),
    [query, search] = useState('')
  const [editingCategory, editCategory] = useState<Category | null | undefined>()
  const [editor, setEditor] = useState<string | null | undefined>(),
    [detail, setDetail] = useState('')
  const [importWarehouses, setImportWarehouses] = useState<
    { id: string; code: string; name: string; active: boolean | number }[]
  >([])
  const [importOpen, setImportOpen] = useState(false)
  const [importLoading, setImportLoading] = useState(false)
  const [importError, setImportError] = useState('')
  const [marketplaceStocks, setMarketplaceStocks] = useState<Record<string, string[]>>({})
  const [marketplaceError, setMarketplaceError] = useState('')
  const allowed = (permission: string) => access.permissions.includes(permission)
  const current = products.find((p) => p.id === detail)
  const editing = products.find((p) => p.id === editor)
  const branch = categories
    .flatMap((parent) => [parent, ...parent.children])
    .find((node) => node.id === selected)
  const [stock, setStock] = useState('all')
  const [sort, setSort] = useState('default')
  const matches = filterProducts(products, categories, branch?.id ?? '', query)
  const low = matches.filter((p) => p.available > 0 && p.available <= p.reorderPoint)
  const out = matches.filter((p) => p.available <= 0)
  const filters = [
    { id: 'all', label: t('Tất cả', 'All'), items: matches },
    { id: 'low', label: t('Sắp hết', 'Low stock'), items: low },
    { id: 'out', label: t('Hết hàng', 'Out of stock'), items: out },
  ]
  const rows = filters.find((filter) => filter.id === stock)?.items.slice() ?? []
  if (sort === 'name') rows.sort((a, b) => a.name.localeCompare(b.name, locale, { numeric: true }))
  if (sort === 'stock') rows.sort((a, b) => a.available - b.available)
  if (sort === 'price') rows.sort((a, b) => (a.price ?? Infinity) - (b.price ?? Infinity))
  const reset = () => {
    select('')
    search('')
    setStock('all')
  }
  useEffect(() => {
    if (APP_MODE === 'demo' || loading || error) return
    let active = true
    void loadMarketplaceReconciliation()
      .then((report) => {
        if (!active) return
        const shopNames = new Map(report.shops.map((shop) => [shop.shopId, shop.shopName]))
        const stocks: Record<string, string[]> = {}
        for (const variant of report.variants) {
          if (variant.remoteQuantity === null) continue
          const label = `${shopNames.get(variant.shopId) ?? variant.shopId}: ${variant.remoteQuantity}`
          stocks[variant.skuId] = [...(stocks[variant.skuId] ?? []), label]
        }
        setMarketplaceStocks(stocks)
        setMarketplaceError('')
      })
      .catch((cause: unknown) => {
        if (active)
          setMarketplaceError(cause instanceof Error ? cause.message : 'Không tải được tồn sàn.')
      })
    return () => {
      active = false
    }
  }, [loading, error])
  const openImport = async () => {
    setImportLoading(true)
    setImportError('')
    try {
      if (APP_MODE === 'demo') {
        setImportWarehouses([
          { id: 'demo-warehouse', code: 'DEMO', name: 'Kho Demo', active: true },
        ])
      } else {
        const snapshot = await inventoryService.load()
        setImportWarehouses(snapshot.warehouses)
      }
      setImportOpen(true)
    } catch (cause) {
      setImportError(
        cause instanceof Error
          ? cause.message
          : t('Không tải được danh sách kho.', 'Unable to load warehouses.'),
      )
    } finally {
      setImportLoading(false)
    }
  }
  return (
    <section className="pc-page">
      <header className="pc-heading">
        <h1>{t('Sản phẩm', 'Products')}</h1>
        <div className="pc-heading-actions">
          {(allowed('sku.import') || allowed('document.create')) && (
            <button
              className="pc-secondary"
              disabled={importLoading || loading || !!error}
              onClick={() => void openImport()}
            >
              <FileSpreadsheet size={16} />
              {importLoading
                ? t('Đang tải kho…', 'Loading warehouses…')
                : t('Nhập từ Excel', 'Import from Excel')}
            </button>
          )}
          {allowed('sku.create') && (
            <button
              className="pc-primary"
              disabled={!!error || loading}
              onClick={() => setEditor(null)}
            >
              <Plus size={16} />
              {t('Thêm sản phẩm', 'Add product')}
            </button>
          )}
        </div>
      </header>
      {importError && (
        <div role="alert" className="pc-notice">
          {importError}{' '}
          <button type="button" disabled={importLoading} onClick={() => void openImport()}>
            {t('Thử lại', 'Retry')}
          </button>
        </div>
      )}
      {marketplaceError && (
        <div role="alert" className="pc-notice">
          {t('Không tải được tồn TikTok Shop: ', 'Unable to load TikTok Shop stock: ')}
          {marketplaceError}
        </div>
      )}
      {error ? (
        <div role="alert" className="pc-notice">
          {error} <button onClick={retry}>{t('Thử lại', 'Retry')}</button>
        </div>
      ) : (
        <>
          {loading && <p role="status">{t('Đang tải danh mục sản phẩm…', 'Loading catalog…')}</p>}
          <div className="pc-layout">
            <CategoryTreeSidebar
              categories={categories}
              products={products}
              selected={branch?.id ?? ''}
              select={select}
              onEdit={admin ? editCategory : undefined}
            />
            <section className="pc-work">
              <header>
                <div className="pc-result-title">
                  <h2>{branch?.name ?? t('Tất cả sản phẩm', 'All products')}</h2>
                  <small role="status">{rows.length} SKU</small>
                </div>
                <label className="pc-search">
                  <Search size={16} />
                  <input
                    type="search"
                    aria-label={t('Tìm sản phẩm', 'Search products')}
                    value={query}
                    onChange={(e) => search(e.target.value)}
                    placeholder={t('Tìm tên, SKU hoặc mã nhóm', 'Search name, SKU or group')}
                  />
                </label>
              </header>
              <div className="pc-tools">
                <div className="pc-stock-tabs" role="group" aria-label={t('Tồn kho', 'Stock')}>
                  {filters.map(({ id, label, items }) => (
                    <button key={id} aria-pressed={stock === id} onClick={() => setStock(id)}>
                      {label} <span>{items.length}</span>
                    </button>
                  ))}
                </div>
                <label className="pc-sort">
                  <ArrowDownUp size={15} aria-hidden="true" />
                  <select
                    aria-label={t('Sắp xếp', 'Sort')}
                    value={sort}
                    onChange={(e) => setSort(e.target.value)}
                  >
                    <option value="default">{t('Mặc định', 'Default')}</option>
                    <option value="name">{t('Tên A–Z', 'Name A–Z')}</option>
                    <option value="stock">{t('Tồn thấp trước', 'Lowest stock')}</option>
                    <option value="price">{t('Giá thấp trước', 'Lowest price')}</option>
                  </select>
                </label>
              </div>
              {!loading && (
                <ProductCatalogTable
                  onReset={
                    products.length && (branch || query || stock !== 'all') ? reset : undefined
                  }
                  products={rows}
                  showCost={products.some((p) => p.cost !== undefined)}
                  marketplaceStocks={marketplaceStocks}
                  onOpen={(p) => setDetail(p.id)}
                  onEdit={allowed('sku.update') ? (p) => setEditor(p.id) : undefined}
                />
              )}
            </section>
          </div>
          {admin && editingCategory !== undefined && (
            <CategoryEditor
              category={editingCategory}
              categories={categories}
              close={() => editCategory(undefined)}
            />
          )}
          {editor !== undefined && (editing || editor === null) && (
            <ProductEditorModal
              product={editing ?? null}
              products={products}
              categories={categories}
              canImport={allowed('sku.import')}
              canBundle={allowed('sku.update')}
              close={() => setEditor(undefined)}
            />
          )}
          {current && (
            <ProductDetailDrawer
              key={current.id}
              p={current}
              categories={categories}
              admin={admin}
              canRequest={allowed('purchaseRequest.create')}
              close={() => setDetail('')}
            />
          )}
          {importOpen && (
            <CatalogImportWizard
              warehouses={importWarehouses}
              categories={categories}
              existingSkus={products.map((product) => ({
                sku: product.sku,
                cost: product.cost,
                onHand: product.onHand,
              }))}
              onClose={() => setImportOpen(false)}
            />
          )}
        </>
      )}
    </section>
  )
}
