import { useState } from 'react'
import { ChevronDown, ChevronRight, Package, PackageSearch, Pencil } from 'lucide-react'
import type { CatalogProduct } from '../types'
import { englishModeLabels, groupVariants, modeLabels, stockLevel } from '../domain'
import { money } from '../../../lib/operationDomain'
import { useI18n } from '../../../i18n'
import { PC, PC_BADGE_MODES } from './classes'

export function ProductPhoto({ product }: { product: CatalogProduct }) {
  const [failedUrl, setFailedUrl] = useState('')
  return (
    <span className={PC.photo}>
      {product.imageUrl && product.imageUrl !== failedUrl ? (
        <img
          src={product.imageUrl}
          alt=""
          loading="lazy"
          onError={() => setFailedUrl(product.imageUrl ?? '')}
        />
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
  function availableStock(p: CatalogProduct) {
    const level = stockLevel(p)
    const label = {
      ready: t('Đủ hàng', 'In stock'),
      low: t('Sắp hết', 'Low stock'),
      out: t('Hết hàng', 'Out of stock'),
    }[level]
    return (
      <span className="inline-flex items-center gap-2" data-level={level} title={label}>
        <span aria-hidden="true" className="size-[7px] shrink-0 rounded-full bg-current" />
        <span className={level === 'ready' ? 'sr-only' : 'text-[11px] font-medium'}>{label}</span>
        {p.available.toLocaleString(locale)}
      </span>
    )
  }
  const shops = products.some((p) => p.tiktokShops.length)
  const stocks = products.some((p) => marketplaceStocks[p.id]?.length)
  return (
    <div
      className={PC.tableScroll}
      tabIndex={0}
      role="region"
      aria-label={t('Danh sách SKU', 'SKU list')}
    >
      <table className={PC.table}>
        <thead>
          <tr>
            <th>{t('Sản phẩm / SKU', 'Product / SKU')}</th>
            <th>{t('Loại hình', 'Type')}</th>
            <th className={PC.numberCell}>{t('Giá bán', 'Price')}</th>
            {showCost && <th className={PC.numberCell}>{t('Giá vốn', 'Cost')}</th>}
            <th className={PC.numberCell}>{t('Tồn bán được', 'Available')}</th>
            <th className={PC.numberCell}>{t('Đang giữ đơn', 'Reserved')}</th>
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
                  <div className={PC.identity}>
                    <ProductPhoto product={p} />
                    <div>
                      <button className={PC.productName} onClick={() => onOpen(p)}>
                        {p.name}
                      </button>
                      <small>{p.sku}</small>
                      {variants.length > 1 && index === 0 && (
                        <button
                          className={PC.variants}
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
                <td className={PC.modeCell}>
                  <span className={`${PC.badge} ${PC_BADGE_MODES[p.fulfillmentMode] ?? ''}`}>
                    {(locale === 'vi' ? modeLabels : englishModeLabels)[p.fulfillmentMode]}
                  </span>
                </td>
                <td className={PC.numberCell} data-label={t('Giá bán', 'Price')}>
                  {money(p.price ?? undefined, locale)}
                </td>
                {showCost && (
                  <td className={PC.numberCell} data-label={t('Giá vốn', 'Cost')}>
                    {money(p.cost, locale)}
                  </td>
                )}
                <td data-label={t('Tồn bán được', 'Available')} className={PC.countCell}>
                  {availableStock(p)}
                </td>
                <td className={PC.numberCell} data-label={t('Đang giữ đơn', 'Reserved')}>
                  {p.reserved.toLocaleString(locale)}
                </td>
                {shops && (
                  <td className={PC.marketCell} data-label="TikTok Shop">
                    {p.tiktokShops.length
                      ? p.tiktokShops.map((s) => (
                          <span className={PC.shop} key={s}>
                            {s}
                          </span>
                        ))
                      : '—'}
                  </td>
                )}
                {stocks && (
                  <td className={PC.marketCell} data-label={t('Tồn sàn', 'Marketplace stock')}>
                    {marketplaceStocks[p.id]?.length
                      ? marketplaceStocks[p.id].map((stock) => (
                          <span className={PC.shop} key={stock}>
                            {stock}
                          </span>
                        ))
                      : '—'}
                  </td>
                )}
                {onEdit && (
                  <td className={PC.editCell}>
                    <button
                      className={PC.editIcon}
                      title={t('Sửa ', 'Edit ') + p.sku}
                      aria-label={t('Sửa ', 'Edit ') + p.sku}
                      onClick={() => onEdit(p)}
                    >
                      <Pencil size={16} />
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
          className={PC.emptyState}
          role="status"
          aria-label={
            onReset ? t('Không có kết quả', 'No results') : t('Chưa có sản phẩm', 'No products')
          }
        >
          <span className={PC.emptyIcon} aria-hidden="true">
            <PackageSearch size={24} />
          </span>
          {onReset ? (
            <>
              <strong>{t('Không có sản phẩm phù hợp', 'No matching products')}</strong>
              <button className={PC.secondary} onClick={onReset}>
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
