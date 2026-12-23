import { useCallback, useState } from 'react'
import { Modal } from '../../../components/shared'
import { CatalogCategorySelect } from '../../../components/CatalogCategorySelect'
import { useI18n } from '../../../i18n'
import { productsService } from '../service'
import { modeLabels } from '../domain'
import type {
  CategoryBranch,
  CatalogProduct,
  FulfillmentMode,
  BundleComponent,
  ProductInput,
} from '../types'
import { useProductResource } from './useProductResource'
import { PC } from './classes'
interface Props {
  product: CatalogProduct | null
  products: CatalogProduct[]
  categories: CategoryBranch[]
  canImport: boolean
  canBundle: boolean
  close: () => void
}
export function ProductEditorModal({
  product: p,
  products,
  categories,
  canImport,
  canBundle,
  close,
}: Props) {
  const { t } = useI18n()
  const [category, setCategory] = useState(p?.category ?? ''),
    [subCategory, setSub] = useState(p?.subCategory ?? '')
  const [mode, setMode] = useState<FulfillmentMode>(p?.fulfillmentMode ?? 'stocked'),
    [components, setComponents] = useState<BundleComponent[]>(p?.components ?? [])
  const [busy, setBusy] = useState(false),
    [error, setError] = useState('')
  const load = useCallback(
    () => (!p && canImport ? productsService.stock('') : Promise.resolve([])),
    [p, canImport],
  )
  const stock = useProductResource(load)
  async function save(form: HTMLFormElement) {
    if (busy) return
    const fd = new FormData(form),
      value = (key: string) => String(fd.get(key) ?? '').trim()
    setError('')
    setBusy(true)
    try {
      const specifications = value('specifications')
        .split('\n')
        .filter((s) => s.trim())
        .map((s) => {
          const i = s.indexOf(':')
          if (i <= 0 || !s.slice(i + 1).trim())
            throw new Error(
              t('Thông số cần có dạng Tên: Giá trị.', 'Use Label: Value for specifications.'),
            )
          return { label: s.slice(0, i).trim(), value: s.slice(i + 1).trim() }
        })
      if (
        mode === 'bundle' &&
        (!components.length ||
          components.some(
            (c) => !c.componentSkuId || !Number.isSafeInteger(c.quantity) || c.quantity < 1,
          ) ||
          new Set(components.map((c) => c.componentSkuId)).size !== components.length)
      )
        throw new Error(
          t(
            'Chọn các SKU khác nhau và định mức nguyên dương.',
            'Choose distinct SKUs and positive whole quantities.',
          ),
        )
      const input: ProductInput = {
        sku: value('sku'),
        name: value('name'),
        unit: value('unit'),
        productId: value('productId') || null,
        category: value('category'),
        subCategory: value('subCategory'),
        fulfillmentMode: mode,
        price: value('price') === '' ? null : Number(value('price')),
        warrantyMonths: value('warranty') === '' ? null : Number(value('warranty')),
        imageUrl: value('image'),
        description: value('description'),
        specifications,
        reorderPoint: Number(value('threshold')),
        ...(mode === 'bundle'
          ? { components }
          : p?.fulfillmentMode === 'bundle'
            ? { components: [] }
            : {}),
      }
      const quantity = Number(value('opening'))
      if (
        quantity > 0 &&
        (!value('warehouse') ||
          value('openingCost') === '' ||
          !Number.isSafeInteger(Number(value('openingCost'))))
      )
        throw new Error(
          t(
            'Chọn kho và nhập giá vốn cho tồn đầu kỳ.',
            'Select a warehouse and enter an opening unit cost.',
          ),
        )
      await productsService.saveProduct(
        p?.id ?? null,
        input,
        quantity > 0
          ? { warehouseId: value('warehouse'), quantity, cost: Number(value('openingCost')) }
          : undefined,
      )
      close()
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <Modal
      title={p ? t('Sửa sản phẩm', 'Edit product') : t('Thêm sản phẩm', 'Add product')}
      wide
      className={PC.productModal}
      onClose={() => {
        if (!busy) close()
      }}
    >
      <form
        className={`${PC.formBase} ${PC.productFormExtra}`}
        onSubmit={(e) => {
          e.preventDefault()
          void save(e.currentTarget)
        }}
      >
        <fieldset disabled={busy}>
          <div className={PC.fields}>
            <label>
              {t('Tên sản phẩm', 'Product name')}
              <input name="name" required maxLength={200} defaultValue={p?.name} />
            </label>
            <label>
              SKU
              <input name="sku" required maxLength={50} defaultValue={p?.sku} />
            </label>
            <CatalogCategorySelect
              required
              categories={categories}
              category={category}
              subCategory={subCategory}
              onChange={(c, s) => {
                setCategory(c)
                setSub(s)
              }}
            />
            <label>
              {t('Loại hình SKU', 'Fulfillment mode')}
              <select value={mode} onChange={(e) => setMode(e.target.value as FulfillmentMode)}>
                {Object.entries(modeLabels).map(([m, label]) => (
                  <option key={m} value={m} disabled={m === 'bundle' && !canBundle}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {t('Mã nhóm biến thể', 'Variant group ID')}
              <input name="productId" maxLength={200} defaultValue={p?.productId ?? ''} />
            </label>
            <label>
              {t('Đơn vị', 'Unit')}
              <input required name="unit" defaultValue={p?.unit ?? 'cái'} />
            </label>
            <label>
              {t('Giá bán (VNĐ)', 'Price (VND)')}
              <input name="price" type="number" min="0" step="1" defaultValue={p?.price ?? ''} />
            </label>
            <label>
              {t('Ngưỡng nhập hàng', 'Reorder point')}
              <input
                name="threshold"
                type="number"
                min="0"
                step="1"
                required
                defaultValue={p?.reorderPoint ?? 5}
              />
            </label>
            <label>
              {t('Bảo hành (tháng)', 'Warranty (months)')}
              <input
                name="warranty"
                type="number"
                min="0"
                max="1200"
                defaultValue={p?.warrantyMonths ?? ''}
              />
            </label>
          </div>
          {mode === 'bundle' && (
            <section>
              <h3>{t('Định mức combo', 'Bundle recipe')}</h3>
              {components.map((c, i) => (
                <div className={PC.recipe} key={i}>
                  <label>
                    SKU {i + 1}
                    <select
                      required
                      value={c.componentSkuId}
                      onChange={(e) =>
                        setComponents((prev) =>
                          prev.map((r, j) =>
                            i === j ? { ...r, componentSkuId: e.target.value } : r,
                          ),
                        )
                      }
                    >
                      <option value="">{t('Chọn SKU', 'Select SKU')}</option>
                      {products
                        .filter((row) => row.id !== p?.id && row.fulfillmentMode !== 'bundle')
                        .map((row) => (
                          <option key={row.id} value={row.id}>
                            {row.sku} · {row.name}
                          </option>
                        ))}
                    </select>
                  </label>
                  <label>
                    {t('Định mức', 'Quantity')}
                    <input
                      type="number"
                      min="1"
                      required
                      step="1"
                      value={c.quantity || ''}
                      onChange={(e) =>
                        setComponents((prev) =>
                          prev.map((r, j) =>
                            i === j ? { ...r, quantity: Number(e.target.value) } : r,
                          ),
                        )
                      }
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => setComponents((prev) => prev.filter((_, j) => j !== i))}
                  >
                    {t('Gỡ', 'Remove')}
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={() =>
                  setComponents((prev) => [...prev, { componentSkuId: '', quantity: 1 }])
                }
              >
                {t('Thêm thành phần', 'Add component')}
              </button>
            </section>
          )}
          <details>
            <summary>{t('Thông tin tư vấn', 'Sales information')}</summary>
            <label>
              {t('Đường dẫn ảnh', 'Image URL')}
              <input name="image" defaultValue={p?.imageUrl} />
            </label>
            <label>
              {t('Mô tả', 'Description')}
              <textarea name="description" maxLength={2000} defaultValue={p?.description} />
            </label>
            <label>
              {t('Thông số · mỗi dòng Tên: Giá trị', 'Specifications · one Label: Value per line')}
              <textarea
                name="specifications"
                defaultValue={p?.specifications?.map((s) => s.label + ': ' + s.value).join('\n')}
              />
            </label>
          </details>
          {!p && canImport && (
            <details>
              <summary>{t('Tồn đầu kỳ', 'Opening stock')}</summary>
              {stock.error && (
                <p role="alert">
                  {stock.error}{' '}
                  <button type="button" onClick={stock.retry}>
                    {t('Thử lại', 'Retry')}
                  </button>
                </p>
              )}
              <label>
                {t('Kho nhập', 'Warehouse')}
                <select name="warehouse">
                  <option value="">{t('Chọn kho', 'Choose warehouse')}</option>
                  {stock.data?.map((w) => (
                    <option key={w.warehouseId} value={w.warehouseId}>
                      {w.name}
                    </option>
                  ))}
                </select>
              </label>
              <div className={PC.fields}>
                <label>
                  {t('Số lượng đầu kỳ', 'Opening quantity')}
                  <input name="opening" type="number" min={0} step={1} />
                </label>
                <label>
                  {t('Giá vốn đầu kỳ', 'Opening unit cost')}
                  <input name="openingCost" type="number" min={0} step={1} />
                </label>
              </div>
            </details>
          )}
        </fieldset>
        {error && <p role="alert">{error}</p>}
        <footer>
          <button type="button" disabled={busy} onClick={close}>
            {t('Hủy', 'Cancel')}
          </button>
          <button disabled={busy} className={`pc-btn-p min-w-[132px] ${PC.primary}`}>
            {error ? t('Thử lại', 'Retry') : t('Lưu sản phẩm', 'Save product')}
          </button>
        </footer>
      </form>
    </Modal>
  )
}
