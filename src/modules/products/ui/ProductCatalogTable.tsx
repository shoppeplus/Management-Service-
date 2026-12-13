import { useState } from 'react'
import { ChevronDown, ChevronRight, Package, PackageSearch, Pencil } from 'lucide-react'
import type { CatalogProduct } from '../types'
import { groupVariants, modeLabels } from '../domain'
import { money } from '../../../lib/operationDomain'
import { useI18n } from '../../../i18n'

export function ProductPhoto({ product }: { product: CatalogProduct }) {
  return (
    <span className="pc-photo">
      {product.imageUrl ? (
        <img src={product.imageUrl} alt={product.name} loading="lazy" />
      ) : (
        <Package aria-hidden="true" size={20} />
      )}
    </span>
  )
}
export function ProductCatalogTable({
  products,
  onOpen,
  onEdit,
  showCost,
  onReset,
  marketplaceStocks = {},
}: {
  products: CatalogProduct[]
  onOpen: (p: CatalogProduct) => void
  onEdit?: (p: CatalogProduct) => void
  showCost: boolean
  onReset?: () => void
  marketplaceStocks?: Record<string, string[]>
}) {
  const { t, locale } = useI18n(),
    [expanded, setExpanded] = useState<Record<string, boolean>>({})
  const shops = products.some((p) => p.tiktokShops.length)
  const stocks = products.some((p) => marketplaceStocks[p.id]?.length)
  return (
    <div
      className="pc-table-scroll"
      tabIndex={0}
      role="region"
      aria-label={t('Danh sách SKU', 'SKU list')}
    >
      <table className="pc-table">
        <thead>
          <tr>
            <th>{t('Sản phẩm / SKU', 'Product / SKU')}</th>
            <th>{t('Loại hình', 'Type')}</th>
            <th className="pc-number">{t('Giá bán', 'Price')}</th>
            {showCost && <th className="pc-number">{t('Giá vốn', 'Cost')}</th>}
            <th className="pc-number">{t('Tồn bán được', 'Available')}</th>
            <th className="pc-number">{t('Đang giữ đơn', 'Reserved')}</th>
            {shops && <th>TikTok Shop</th>}
            {stocks && <th>{t('Tồn sàn', 'Marketplace stock')}</th>}
            {onEdit && (
              <th>
                <span className="sr-only">{t('Sửa', 'Edit')}</span>
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {groupVariants(products).flatMap(({ key, variants }) => {
            const open = expanded[key],
              first = variants[0]
            return (open ? variants : [first]).map((p, index) => (
              <tr key={p.id}>
                <td>
                  <div className="pc-identity">
                    <ProductPhoto product={p} />
                    <div>
                      <button className="pc-product-name" onClick={() => onOpen(p)}>
                        {p.name}
                      </button>
                      <small>{p.sku}</small>
                      {variants.length > 1 && index === 0 && (
                        <button
                          className="pc-variants"
                          onClick={() => setExpanded((prev) => ({ ...prev, [key]: !open }))}
                          aria-expanded={!!open}
                        >
                          {open ? <ChevronDown size={13} /> : <ChevronRight size={13} />}{' '}
                          {variants.length} {t('biến thể', 'variants')}
                        </button>
                      )}
                    </div>
                  </div>
                </td>
                <td className="pc-mode">
                  <span className={'pc-badge ' + p.fulfillmentMode}>
                    {locale === 'vi'
                      ? modeLabels[p.fulfillmentMode]
                      : {
                          stocked: 'Stocked',
                          bundle: 'Bundle',
                          preorder: 'Pre-order',
                          gift: 'Gift',
                        }[p.fulfillmentMode]}
                  </span>
                </td>
                <td className="pc-number" data-label={t('Giá bán', 'Price')}>
                  {money(p.price ?? undefined, locale)}
                </td>
                {showCost && (
                  <td className="pc-number" data-label={t('Giá vốn', 'Cost')}>
                    {money(p.cost, locale)}
                  </td>
                )}
                <td
                  data-label={t('Tồn bán được', 'Available')}
                  className={'pc-number pc-count ' + (p.available <= p.reorderPoint ? 'low' : '')}
                >
                  {p.available}
                </td>
                <td className="pc-number" data-label={t('Đang giữ đơn', 'Reserved')}>
                  {p.reserved}
                </td>
                {shops && (
                  <td className="pc-market" data-label="TikTok Shop">
                    {p.tiktokShops.length
                      ? p.tiktokShops.map((s) => (
                          <span className="pc-shop" key={s}>
                            {s}
                          </span>
                        ))
                      : '—'}
                  </td>
                )}
                {stocks && (
                  <td className="pc-market" data-label={t('Tồn sàn', 'Marketplace stock')}>
                    {marketplaceStocks[p.id]?.length
                      ? marketplaceStocks[p.id].map((stock) => (
                          <span className="pc-shop" key={stock}>
                            {stock}
                          </span>
                        ))
                      : '—'}
                  </td>
                )}
                {onEdit && (
                  <td className="pc-edit">
                    <button
                      className="pc-icon"
                      aria-label={t('Sửa ', 'Edit ') + p.sku}
                      onClick={() => onEdit(p)}
                    >
                      <Pencil size={15} />
                    </button>
                  </td>
                )}
              </tr>
            ))
          })}
        </tbody>
      </table>
      {!products.length && (
        <div
          className="pc-empty-state"
          role="status"
          aria-label={
            onReset ? t('Không có kết quả', 'No results') : t('Chưa có sản phẩm', 'No products')
          }
        >
          <span className="pc-empty-icon" aria-hidden="true">
            <PackageSearch size={24} />
          </span>
          {onReset ? (
            <>
              <strong>{t('Không có sản phẩm phù hợp', 'No matching products')}</strong>
              <button className="pc-secondary" onClick={onReset}>
                {t('Xóa bộ lọc', 'Clear filters')}
              </button>
            </>
          ) : (
            <>
              <strong>{t('Chưa có sản phẩm', 'No products yet')}</strong>
              <p>
                {t(
                  'Hãy thêm sản phẩm đầu tiên để bắt đầu quản lý danh mục.',
                  'Add the first product to start managing the catalog.',
                )}
              </p>
            </>
          )}
        </div>
      )}
    </div>
  )
}
