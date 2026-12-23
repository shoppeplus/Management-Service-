import { Package } from 'lucide-react'
import { Panel } from '../DashboardCharts'
import { DB } from '../classes'
import { formatVndInteger } from '../../../../lib/productCategories'
import type { DashboardPageViewState } from './useDashboardPageModel'
export function DashboardCategoryPanel({ model }: { model: DashboardPageViewState }) {
  const {
    t,
    locale,
    categoryScope,
    categorySummaries,
    visibleCategoryTree,
    filterId,
    setFilterId,
    catalogError,
    retryCatalog,
  } = model
  return (
    <Panel
      title={t(
        'Cây danh mục mặt hàng & Sản phẩm kinh doanh (Ver 1.0)',
        'Product category tree & items (Ver 1.0)',
      )}
      description={t(
        'Toàn bộ danh mục mặt hàng đang kinh doanh kèm các sản phẩm con đã phân loại.',
        'All active product categories with their classified sub-items.',
      )}
      className={DB.categoryPanel}
      action={
        <label className={DB.categoryFilter}>
          <span>{t('Lọc tổng quan theo danh mục', 'Filter overview by category')}</span>
          <select value={filterId} onChange={(e) => setFilterId(e.target.value)}>
            <option value="">{t('Tất cả danh mục', 'All categories')}</option>
            {visibleCategoryTree.map((c) => (
              <optgroup key={c.id} label={c.name}>
                <option value={c.id}>{c.name}</option>
                {c.children.map((child) => (
                  <option key={child.id} value={child.id}>
                    {child.name}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>
      }
    >
      {catalogError && (
        <p className={DB.categoryError} role="alert">
          {catalogError}{' '}
          <button type="button" onClick={retryCatalog}>
            {t('Thử lại', 'Retry')}
          </button>
        </p>
      )}
      <div className={DB.stockGrid}>
        {categorySummaries.map((cat) => {
          return (
            <article key={cat.id}>
              <span className={DB.stockIndicator} aria-hidden="true">
                <Package size={18} />
              </span>
              <div>
                <strong>{locale === 'vi' ? cat.name : cat.englishName}</strong>
                <small>
                  {cat.subcategories
                    .map((subcategory) =>
                      locale === 'vi' ? subcategory.name : subcategory.englishName,
                    )
                    .join(' · ')}
                </small>
                <small className={DB.categoryProducts}>
                  {cat.products
                    .map(
                      (product) =>
                        `${product.name} (${product.price === null ? t('Chưa có giá', 'Unpriced') : formatVndInteger(product.price)})`,
                    )
                    .join(', ')}
                </small>
              </div>
              <span className={DB.stockValue}>
                {cat.products.length} {t('sản phẩm', 'products')}
              </span>
            </article>
          )
        })}
        {!categoryScope.isTenantWide && categorySummaries.length === 0 && (
          <p className={DB.panelNote}>
            {t(
              'Tài khoản này chưa được Admin (F0) phân công ngành hàng nào.',
              'No product categories have been assigned to this account by Admin (F0).',
            )}
          </p>
        )}
      </div>
    </Panel>
  )
}
