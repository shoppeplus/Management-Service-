import { useMemo, useState } from 'react'
import { Modal } from '../../components/shared'
import { INV } from '../../components/inventoryShellClasses'
import { useI18n } from '../../i18n'
import type { CategoryBranch } from '../../types/productCatalog'
import type { Warehouse } from '../../types/inventory'
import {
  previewMarketplaceBootstrap,
  stageMarketplaceBootstrap,
  type MarketplaceBootstrapPreview,
  type MarketplaceBootstrapProduct,
} from '../../services/marketplaceInventory'

type Props = {
  shops: { shopId: string; shopName: string }[]
  warehouses: Warehouse[]
  categories: CategoryBranch[]
  close: () => void
  onStaged: (id: string) => void
}

type DraftProduct = MarketplaceBootstrapProduct & {
  reorderPoint: number
  maxStock: number
}

const integerValue = (value: number | null, label: string) => {
  if (value !== null && (!Number.isSafeInteger(value) || value < 0))
    throw new Error(`${label}: cần là số nguyên không âm.`)
  return value
}

export function MarketplaceBootstrapWizard({
  shops,
  warehouses,
  categories,
  close,
  onStaged,
}: Props) {
  const { t } = useI18n()
  const activeWarehouses = useMemo(
    () => warehouses.filter((warehouse) => Boolean(warehouse.active)),
    [warehouses],
  )
  const [mergeRule, setMergeRule] = useState<'primary_shop' | 'max' | 'sum'>('max')
  const [primaryShopId, setPrimaryShopId] = useState(shops[0]?.shopId ?? '')
  const [warehouseId, setWarehouseId] = useState(activeWarehouses[0]?.id ?? '')
  const [preview, setPreview] = useState<MarketplaceBootstrapPreview | null>(null)
  const [drafts, setDrafts] = useState<DraftProduct[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const loadPreview = async () => {
    setBusy(true)
    setError('')
    try {
      const result = await previewMarketplaceBootstrap({
        mergeRule,
        ...(mergeRule === 'primary_shop' ? { primaryShopId } : {}),
      })
      setPreview(result)
      setDrafts(
        result.products.map((product) => ({
          sku: product.sku,
          name: product.suggestedName,
          category: categories[0]?.name ?? '',
          subCategory: categories[0]?.children[0]?.name ?? '',
          cost: null,
          price: product.remotePriceVnd,
          reorderPoint: 0,
          maxStock: 1000000000,
        })),
      )
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : t('Không tải được sản phẩm TikTok Shop.', 'Unable to load TikTok Shop products.'),
      )
    } finally {
      setBusy(false)
    }
  }
  const editDraft = (index: number, patch: Partial<DraftProduct>) =>
    setDrafts((current) =>
      current.map((item, row) => (row === index ? { ...item, ...patch } : item)),
    )
  const stage = async () => {
    if (!preview || !warehouseId) return
    setBusy(true)
    setError('')
    try {
      const products = drafts.map((product) => ({
        ...product,
        cost: integerValue(product.cost, 'Giá vốn'),
        price: integerValue(product.price, 'Giá bán'),
      }))
      const staged = await stageMarketplaceBootstrap({
        warehouseId,
        mergeRule,
        ...(mergeRule === 'primary_shop' ? { primaryShopId } : {}),
        products,
      })
      onStaged(staged.id)
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : t('Không tạo được lô kiểm duyệt.', 'Unable to stage the batch.'),
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      title={t('Dựng kho ban đầu từ TikTok Shop', 'Bootstrap warehouse from TikTok Shop')}
      onClose={close}
      wide
      className="!w-[min(52rem,calc(100vw-2rem))] !max-h-[min(48rem,calc(100dvh-2rem))] overflow-auto border border-[#e2def1] !rounded-2xl shadow-[0_24px_70px_#211a3833] max-[560px]:!w-[calc(100vw-1rem)] max-[560px]:!max-h-[calc(100dvh-1rem)] [&>.modal-header]:px-[1.35rem] [&>.modal-header]:py-[1.1rem] [&>.modal-header]:border-b-[#ece9f4] [&>.modal-header]:bg-[linear-gradient(110deg,#faf9ff,#fff_72%)] max-[560px]:[&>.modal-header]:px-4 max-[560px]:[&>.modal-header]:py-[0.9rem] [&>.modal-header_h2]:text-[1.05rem] [&>.modal-header_h2]:text-[#342d4c]"
    >
      <div className="catalog-import-step gap-4 px-[1.35rem] pt-5 pb-[1.4rem] max-[560px]:gap-[0.85rem] max-[560px]:p-4 [&>label]:gap-2 [&>label]:text-[0.9rem] [&>label]:leading-[1.4] [&>.button]:justify-self-end [&>.button]:min-w-[12rem] [&>.button]:min-h-[2.75rem] max-[560px]:[&>.button]:w-full [&_.inv-table-scroll]:max-h-[min(55vh,30rem)]">
        {error && (
          <p className={INV.error} role="alert">
            {error}
          </p>
        )}
        <label>
          {t('Quy tắc gộp tồn khi nhiều Shop dùng chung SKU', 'Stock merge rule for shared SKUs')}
          <select
            value={mergeRule}
            onChange={(event) => setMergeRule(event.target.value as typeof mergeRule)}
          >
            <option value="max">{t('Lấy tồn cao nhất', 'Use highest stock')}</option>
            <option value="sum">{t('Cộng tổng tồn các Shop', 'Sum stock across shops')}</option>
            <option value="primary_shop">
              {t('Lấy tồn Shop chính', 'Use primary shop stock')}
            </option>
          </select>
        </label>
        {mergeRule === 'primary_shop' && (
          <label>
            {t('Shop chính', 'Primary shop')}
            <select
              value={primaryShopId}
              onChange={(event) => setPrimaryShopId(event.target.value)}
            >
              {shops.map((shop) => (
                <option key={shop.shopId} value={shop.shopId}>
                  {shop.shopName}
                </option>
              ))}
            </select>
          </label>
        )}
        <label>
          {t('Kho nhập tồn đầu kỳ', 'Opening stock warehouse')}
          <select value={warehouseId} onChange={(event) => setWarehouseId(event.target.value)}>
            {activeWarehouses.map((warehouse) => (
              <option key={warehouse.id} value={warehouse.id}>
                {warehouse.name}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          className="button button-primary"
          disabled={busy || !warehouseId}
          onClick={() => void loadPreview()}
        >
          {t('Tải xem trước', 'Load preview')}
        </button>
        {preview && (
          <>
            <p className="catalog-import-note">
              {t(
                `${drafts.length} SKU được đề xuất. Giá vốn và danh mục cần được xác nhận trước khi gửi duyệt.`,
                `${drafts.length} SKUs proposed. Confirm cost and categories before submitting for review.`,
              )}
            </p>
            <div className={`inv-table-scroll ${INV.tableScroll}`}>
              <table className={INV.table}>
                <thead>
                  <tr>
                    <th>SKU</th>
                    <th>{t('Tên sản phẩm', 'Product name')}</th>
                    <th>{t('Danh mục cha', 'Parent category')}</th>
                    <th>{t('Danh mục con', 'Child category')}</th>
                    <th>{t('Tồn sàn', 'Stock')}</th>
                    <th>{t('Giá vốn', 'Cost')}</th>
                    <th>{t('Giá bán', 'Price')}</th>
                  </tr>
                </thead>
                <tbody>
                  {drafts.map((product, index) => {
                    const branch = categories.find((item) => item.name === product.category)
                    return (
                      <tr key={`${product.sku}-${index}`}>
                        <td>
                          <input aria-label={`SKU ${index + 1}`} value={product.sku} readOnly />
                        </td>
                        <td>
                          <input
                            aria-label={`Tên sản phẩm ${index + 1}`}
                            value={product.name}
                            onChange={(event) => editDraft(index, { name: event.target.value })}
                          />
                        </td>
                        <td>
                          <select
                            aria-label={`Danh mục cha ${index + 1}`}
                            value={product.category}
                            onChange={(event) =>
                              editDraft(index, { category: event.target.value, subCategory: '' })
                            }
                          >
                            {categories.map((item) => (
                              <option key={item.id} value={item.name}>
                                {item.name}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td>
                          <select
                            aria-label={`Danh mục con ${index + 1}`}
                            value={product.subCategory}
                            onChange={(event) =>
                              editDraft(index, { subCategory: event.target.value })
                            }
                          >
                            <option value="">{t('Không có', 'None')}</option>
                            {branch?.children.map((item) => (
                              <option key={item.id} value={item.name}>
                                {item.name}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td>{preview.products[index]?.quantity ?? 0}</td>
                        <td>
                          <input
                            type="number"
                            min="0"
                            step="1"
                            aria-label={`Giá vốn ${index + 1}`}
                            value={product.cost ?? ''}
                            onChange={(event) =>
                              editDraft(index, {
                                cost: event.target.value === '' ? null : Number(event.target.value),
                              })
                            }
                          />
                        </td>
                        <td>
                          <input
                            type="number"
                            min="0"
                            step="1"
                            aria-label={`Giá bán ${index + 1}`}
                            value={product.price ?? ''}
                            onChange={(event) =>
                              editDraft(index, {
                                price:
                                  event.target.value === '' ? null : Number(event.target.value),
                              })
                            }
                          />
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
            <button
              type="button"
              className="button button-primary"
              disabled={busy || !drafts.length || !categories.length}
              onClick={() => void stage()}
            >
              {t('Gửi lô chờ kiểm duyệt', 'Submit for approval')}
            </button>
          </>
        )}
      </div>
    </Modal>
  )
}
