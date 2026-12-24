import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowDownUp,
  FileSpreadsheet,
  Plus,
  Search,
  Package,
  PackageCheck,
  PackageX,
  TriangleAlert,
  SlidersHorizontal,
  RotateCcw,
  LoaderCircle,
  ChevronDown,
} from 'lucide-react'
import { CatalogImportWizard } from '../../../components/catalog-import/CatalogImportWizard'
import { useI18n } from '../../../i18n'
import { useAppAccess, isAdministrator } from '../../../lib/access'
import { useCatalogCategoryTree } from '../../../lib/useCatalogCategoryTree'
import { APP_MODE } from '../../../services/inboxService'
import { inventoryService } from '../../../services/inventory'
import { loadMarketplaceReconciliation } from '../../../services/marketplaceInventory'
import {
  UNCATEGORIZED_CATEGORY_ID,
  filterProducts,
  stockLevel,
  modeLabels,
  englishModeLabels,
} from '../domain'
import type { Category } from '../types'
import { CategoryTreeSidebar } from './CategoryTreeSidebar'
import { CategoryEditor } from './CategoryEditor'
import { ProductEditorModal } from './ProductEditorModal'
import { ProductDetailDrawer } from './ProductDetailDrawer'
import { ProductCatalogTable } from './ProductCatalogTable'
import { PC } from './classes'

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
  const importTrigger = useRef<HTMLButtonElement>(null)
  const wasImportOpen = useRef(false)
  useEffect(() => {
    // Loading disables the trigger before the modal can remember it.
    if (wasImportOpen.current && !importOpen) importTrigger.current?.focus()
    wasImportOpen.current = importOpen
  }, [importOpen])
  const [importLoading, setImportLoading] = useState(false)
  const [importError, setImportError] = useState('')
  const [marketplaceStocks, setMarketplaceStocks] = useState<Record<string, string[]>>({})
  const [marketplaceError, setMarketplaceError] = useState('')
  const allowed = (permission: string) => access.permissions.includes(permission)
  const current = products.find((p) => p.id === detail)
  const editing = products.find((p) => p.id === editor)
  const isUncategorized = selected === UNCATEGORIZED_CATEGORY_ID
  const branch = isUncategorized
    ? undefined
    : categories
        .flatMap((parent) => [parent, ...parent.children])
        .find((node) => node.id === selected)
  const selectedCategoryKey = isUncategorized ? UNCATEGORIZED_CATEGORY_ID : (branch?.id ?? '')
  const [stock, setStock] = useState('all')
  const [sort, setSort] = useState('default')
  const [mode, setMode] = useState('')
  const modes = locale === 'vi' ? modeLabels : englishModeLabels
  const matches = useMemo(() => {
    const found = filterProducts(products, categories, selectedCategoryKey, query)
    return mode ? found.filter((p) => p.fulfillmentMode === mode) : found
  }, [products, categories, selectedCategoryKey, query, mode])
  const filters = [
    {
      id: 'all',
      label: t('Tất cả', 'All'),
      icon: Package,
      items: matches,
      tone: 'bg-violet-100 text-(--primary)',
    },
    {
      id: 'ready',
      label: t('Đủ hàng', 'In stock'),
      icon: PackageCheck,
      tone: 'bg-emerald-50 text-emerald-700',
      items: matches.filter((p) => stockLevel(p) === 'ready'),
    },
    {
      id: 'low',
      label: t('Sắp hết', 'Low stock'),
      icon: TriangleAlert,
      tone: 'bg-amber-50 text-amber-700',
      items: matches.filter((p) => stockLevel(p) === 'low'),
    },
    {
      id: 'out',
      label: t('Hết hàng', 'Out of stock'),
      icon: PackageX,
      tone: 'bg-rose-50 text-rose-700',
      items: matches.filter((p) => stockLevel(p) === 'out'),
    },
  ]
  const filtered = Boolean(branch || isUncategorized || query || mode || stock !== 'all')
  const rows = filters.find((filter) => filter.id === stock)?.items.slice() ?? []
  if (sort === 'name') rows.sort((a, b) => a.name.localeCompare(b.name, locale, { numeric: true }))
  if (sort === 'stock') rows.sort((a, b) => a.available - b.available)
  if (sort === 'price') rows.sort((a, b) => (a.price ?? Infinity) - (b.price ?? Infinity))
  if (sort === 'stock-desc') rows.sort((a, b) => b.available - a.available)
  if (sort === 'price-desc') rows.sort((a, b) => (b.price ?? -1) - (a.price ?? -1))
  const reset = () => {
    setMode('')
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
    <main className={PC.page}>
      <header className={PC.heading}>
        <h1>{t('Sản phẩm', 'Products')}</h1>
        <div className={PC.headingActions}>
          {(allowed('sku.import') || allowed('document.create')) && (
            <button
              ref={importTrigger}
              className={PC.secondary}
              disabled={importLoading || loading || !!error}
              onClick={() => void openImport()}
            >
              <FileSpreadsheet className="text-emerald-700" size={16} />
              {importLoading
                ? t('Đang tải kho…', 'Loading warehouses…')
                : t('Nhập từ Excel', 'Import from Excel')}
            </button>
          )}
          {allowed('sku.create') && (
            <button
              className={`${PC.primary} shadow-sm enabled:hover:brightness-95`}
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
        <div role="alert" className={PC.notice}>
          {importError}{' '}
          <button type="button" disabled={importLoading} onClick={() => void openImport()}>
            {t('Thử lại', 'Retry')}
          </button>
        </div>
      )}
      {marketplaceError && (
        <div role="alert" className={PC.notice}>
          {t('Không tải được tồn TikTok Shop: ', 'Unable to load TikTok Shop stock: ')}
          {marketplaceError}
        </div>
      )}
      {error ? (
        <div role="alert" className={PC.notice}>
          {error} <button onClick={retry}>{t('Thử lại', 'Retry')}</button>
        </div>
      ) : (
        <>
          {loading && (
            <p role="status" className="mb-3 flex items-center gap-2 text-(--muted)">
              <LoaderCircle size={16} className="motion-safe:animate-spin" />
              {t('Đang tải danh mục sản phẩm…', 'Loading catalog…')}
            </p>
          )}
          <div className={PC.layout}>
            <CategoryTreeSidebar
              categories={categories}
              products={products}
              branch={branch}
              selectedId={selectedCategoryKey}
              select={select}
              onEdit={admin ? editCategory : undefined}
            />
            <section
              className={PC.work}
              aria-busy={loading}
              aria-label={t('Danh sách sản phẩm', 'Product catalog')}
            >
              <div className={PC.stockTabs} role="group" aria-label={t('Tồn kho', 'Stock')}>
                {filters.map(({ id, label, icon: Icon, items, tone }) => (
                  <button
                    key={id}
                    className="flex items-center text-left leading-snug font-medium text-(--secondary-text)"
                    aria-pressed={stock === id}
                    onClick={() => setStock(id)}
                  >
                    <span
                      className={`grid size-12 shrink-0 place-items-center rounded-xl @min-[620px]:size-[40px] ${tone}`}
                    >
                      <Icon size={20} aria-hidden="true" />
                    </span>
                    <span>
                      {label}{' '}
                      <strong className="block text-[22px] font-bold text-(--text) tabular-nums">
                        {loading ? '—' : items.length.toLocaleString(locale)}{' '}
                        {id === 'all' && <span className="text-[11px] font-medium">SKU</span>}
                      </strong>
                    </span>
                  </button>
                ))}
              </div>
              <header>
                <label className={PC.search}>
                  <Search size={16} />
                  <input
                    type="search"
                    aria-label={t('Tìm sản phẩm', 'Search products')}
                    value={query}
                    onChange={(e) => search(e.target.value)}
                    placeholder={t('Tìm tên, SKU hoặc mã nhóm', 'Search name, SKU or group')}
                  />
                </label>
                <div className={PC.tools}>
                  <label className={PC.sort}>
                    <SlidersHorizontal size={15} aria-hidden="true" />
                    <select
                      aria-label={t('Lọc loại hình', 'Filter by type')}
                      value={mode}
                      onChange={(e) => setMode(e.target.value)}
                    >
                      <option value="">{t('Loại hình', 'All types')}</option>
                      {Object.entries(modes).map(([id, label]) => (
                        <option key={id} value={id}>
                          {label}
                        </option>
                      ))}
                    </select>
                    <ChevronDown size={14} aria-hidden="true" />
                  </label>
                  <label className={PC.sort}>
                    <ArrowDownUp size={15} aria-hidden="true" />
                    <select
                      aria-label={t('Sắp xếp', 'Sort')}
                      value={sort}
                      onChange={(e) => setSort(e.target.value)}
                    >
                      <option value="default">{t('Mặc định', 'Default')}</option>
                      <option value="name">{t('Tên A–Z', 'Name A–Z')}</option>
                      <option value="stock">{t('Tồn thấp trước', 'Lowest stock')}</option>
                      <option value="stock-desc">{t('Tồn cao trước', 'Highest stock')}</option>
                      <option value="price">{t('Giá thấp trước', 'Lowest price')}</option>
                      <option value="price-desc">{t('Giá cao trước', 'Highest price')}</option>
                    </select>
                    <ChevronDown size={14} aria-hidden="true" />
                  </label>
                </div>
              </header>
              {filtered && !loading && rows.length > 0 && (
                <div className="flex items-center justify-between gap-2 px-[18px] pb-3 text-(--secondary-text) wrap-anywhere">
                  <span role="status">
                    {branch && <strong>{branch.name} · </strong>}
                    {isUncategorized && <strong>{t('Chưa phân loại', 'Uncategorized')} · </strong>}
                    {rows.length} / {products.length} SKU
                  </span>
                  <button
                    className="flex min-h-9 shrink-0 items-center gap-2 font-semibold text-(--primary)"
                    onClick={reset}
                  >
                    <RotateCcw size={14} />
                    {t('Xóa bộ lọc', 'Clear filters')}
                  </button>
                </div>
              )}
              {!loading && (
                <ProductCatalogTable
                  onReset={filtered ? reset : undefined}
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
    </main>
  )
}
