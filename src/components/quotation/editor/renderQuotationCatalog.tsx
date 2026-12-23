import { Link } from 'react-router-dom'
import { Check, ChevronLeft, ChevronRight, LoaderCircle, Package, Search } from 'lucide-react'
import { money } from '../../../lib/operationDomain'
import type { QuotationBuilderViewState } from './useQuotationBuilderModel'
import { PAGE_SIZE } from './quotationEditorTypes'
import { ProductImage } from './ProductImage'
import { QUO } from './classes'

export function renderQuotationCatalog(model: QuotationBuilderViewState) {
  const {
    t,
    locale,
    products,
    needsLogin,
    loading,
    loadError,
    setReload,
    search,
    setSearch,
    category,
    setCategory,
    setPage,
    filtered,
    categories,
    selected,
    pageCount,
    currentPage,
    visible,
    markImageUnavailable,
    toggleProduct,
  } = model
  return (
    <section className={QUO.catalog} aria-label={t('Kho sản phẩm', 'Product catalog')}>
      <div className={QUO.sectionHeading}>
        <h3>
          <Package size={17} />
          {t('Kho sản phẩm', 'Product catalog')}
        </h3>
        <span>
          {products.length.toLocaleString(locale)} {t('sản phẩm', 'products')}
        </span>
      </div>
      <div className={QUO.filters}>
        <label className={QUO.search}>
          <Search size={16} />
          <input
            aria-label={t('Tìm sản phẩm báo giá', 'Search quotation products')}
            placeholder={t('Tìm tên sản phẩm, mã SKU...', 'Search product name, SKU...')}
            value={search}
            onChange={(event) => {
              setSearch(event.target.value)
              setPage(1)
            }}
          />
        </label>
        <select
          aria-label={t('Danh mục sản phẩm', 'Product category')}
          value={category}
          onChange={(event) => {
            setCategory(event.target.value)
            setPage(1)
          }}
        >
          <option value="all">{t('Tất cả danh mục', 'All categories')}</option>
          {categories.map((value) => (
            <option key={value} value={value}>
              {value}
            </option>
          ))}
        </select>
      </div>
      {loading ? (
        <div className={QUO.empty} role="status">
          <LoaderCircle className="spin" size={26} />
          {t('Đang tải kho sản phẩm...', 'Loading product catalog...')}
        </div>
      ) : loadError ? (
        <div className={QUO.empty}>
          <p role="alert">{loadError}</p>
          {needsLogin && (
            <Link
              to="/inventory"
              target="_blank"
              rel="noopener noreferrer"
              className="button button-primary"
            >
              {t('Mở kho để đăng nhập', 'Open inventory to sign in')}
            </Link>
          )}
          <button
            className="button button-secondary"
            onClick={() => setReload((value) => value + 1)}
          >
            {t('Tải lại kho', 'Reload catalog')}
          </button>
        </div>
      ) : !visible.length ? (
        <div className={QUO.empty}>
          <Search size={28} />
          <strong>{t('Không tìm thấy sản phẩm', 'No products found')}</strong>
          <p>
            {t('Thử tên khác, mã SKU hoặc đổi danh mục.', 'Try another name, SKU, or category.')}
          </p>
        </div>
      ) : (
        <div className={QUO.productGrid} data-testid="quotation-catalog-items">
          {visible.map((product) => {
            const isSelected = selected.has(product.id)
            return (
              <button
                type="button"
                className={`${QUO.productCard} ${isSelected ? QUO.productCardSelected : ''}`}
                key={product.id}
                aria-pressed={isSelected}
                aria-label={`${isSelected ? t('Bỏ chọn', 'Deselect') : t('Chọn', 'Select')} ${product.name}`}
                onClick={() => toggleProduct(product)}
              >
                <ProductImage product={product} onUnavailable={markImageUnavailable} />
                <span
                  className={`${QUO.productCheck} ${isSelected ? QUO.productCheckSelected : ''}`}
                >
                  {isSelected && <Check size={13} />}
                </span>
                <span className={QUO.productInfo}>
                  <small>{product.sku}</small>
                  <strong>{product.name}</strong>
                  <b>
                    {product.price === null
                      ? t('Chưa có giá bán', 'Sale price not set')
                      : money(product.price, locale)}
                  </b>
                  {product.description && (
                    <span className={QUO.cardDescription}>{product.description}</span>
                  )}
                  <span>
                    {t('Khả dụng', 'Available')}: {product.stock}
                    {product.unit ? ` ${product.unit}` : ''}
                  </span>
                </span>
              </button>
            )
          })}
        </div>
      )}
      {!loading && !loadError && filtered.length > 0 && (
        <div className={QUO.pagination}>
          <span>
            {(currentPage - 1) * PAGE_SIZE + 1}–{Math.min(currentPage * PAGE_SIZE, filtered.length)}{' '}
            / {filtered.length.toLocaleString(locale)}
          </span>
          <div>
            <button
              className="icon-button"
              disabled={currentPage === 1}
              aria-label={t('Trang sản phẩm trước', 'Previous product page')}
              onClick={() => setPage(currentPage - 1)}
            >
              <ChevronLeft size={17} />
            </button>
            <span>
              {currentPage} / {pageCount}
            </span>
            <button
              className="icon-button"
              disabled={currentPage === pageCount}
              aria-label={t('Trang sản phẩm sau', 'Next product page')}
              onClick={() => setPage(currentPage + 1)}
            >
              <ChevronRight size={17} />
            </button>
          </div>
        </div>
      )}
    </section>
  )
}
