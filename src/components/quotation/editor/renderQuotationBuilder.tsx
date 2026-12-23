import { ArrowLeft, ArrowRight, Download, FileText, LoaderCircle, ShoppingBag } from 'lucide-react'

import type { QuotationBuilderViewState } from './useQuotationBuilderModel'
import { renderQuotationCatalog } from './renderQuotationCatalog'
import { renderQuotationSelectedList } from './renderQuotationSelectedList'
import { renderQuotationDetailCard } from './renderQuotationDetailCard'
import { renderQuotationReview } from './renderQuotationReview'
import { QUO } from './classes'

export function renderQuotationBuilder(model: QuotationBuilderViewState) {
  const {
    customer,
    t,
    locale,
    catalog,
    setProducts,
    warehouseId,
    setWarehouseId,
    loading,
    loadError,
    setPage,
    step,
    setStep,
    error,
    setError,
    busy,
    errorRef,
    form,
    setForm,
    totals,
    displayMoney,
    review,
    exportPdf,
    partyFields,
  } = model
  return (
    <div className={QUO.builder}>
      <div className={QUO.intro}>
        <span className={QUO.headingIcon}>
          <FileText size={22} />
        </span>
        <div>
          <strong>
            {customer?.name
              ? `${t('Báo giá dành riêng cho', 'A quotation for')} ${customer.name}`
              : t('Từ kho đến báo giá PDF', 'From inventory to quotation PDF')}
          </strong>
          <p>
            {t(
              'Chọn sản phẩm cần tư vấn, kiểm tra thông tin và tải PDF kèm ảnh.',
              'Select products, review the details, and download an illustrated PDF.',
            )}
          </p>
        </div>
      </div>
      <div className={QUO.inventorySource}>
        <div>
          <strong>
            {catalog
              ? catalog.tenant.name
              : t('Dữ liệu từ kho doanh nghiệp', 'Business inventory data')}
          </strong>
          <p>
            {catalog
              ? t('Tồn khả dụng được cập nhật lúc', 'Available stock as of') +
                ` ${new Date(catalog.asOf).toLocaleString(locale)}`
              : t(
                  'Kết nối phiên đăng nhập kho để tải SKU và giá bán.',
                  'Connect your inventory session to load SKUs and sale prices.',
                )}
          </p>
        </div>
        {catalog && (
          <label>
            <span>{t('Kho báo giá', 'Quotation warehouse')}</span>
            <select
              aria-label={t('Kho báo giá', 'Quotation warehouse')}
              value={warehouseId}
              disabled={loading || busy}
              onChange={(event) => {
                setWarehouseId(event.target.value)
                setProducts([])
                setForm((current) => ({ ...current, items: [] }))
                setStep('products')
                setPage(1)
              }}
            >
              <option value="">{t('Tất cả kho đang hoạt động', 'All active warehouses')}</option>
              {catalog.warehouses.map((warehouse) => (
                <option key={warehouse.id} value={warehouse.id}>
                  {warehouse.code} · {warehouse.name}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      <nav className={QUO.steps} aria-label={t('Các bước tạo báo giá', 'Quotation steps')}>
        {(['products', 'details', 'review'] as const).map((value, index) => (
          <button
            key={value}
            type="button"
            aria-current={step === value ? 'step' : undefined}
            disabled={
              busy ||
              loading ||
              (value !== 'products' && (!form.items.length || Boolean(loadError)))
            }
            onClick={() => {
              setError('')
              if (value === 'review') review()
              else setStep(value)
            }}
          >
            <span>{index + 1}</span>
            {value === 'products'
              ? t('Chọn sản phẩm', 'Choose products')
              : value === 'details'
                ? t('Thông tin & điều khoản', 'Details & terms')
                : t('Kiểm tra & xuất PDF', 'Review & export')}
          </button>
        ))}
      </nav>
      {error && (
        <p className={QUO.error} role="alert" ref={errorRef} tabIndex={-1}>
          {error}
        </p>
      )}

      {step === 'products' && (
        <div className={QUO.selection}>
          {renderQuotationCatalog(model)}
          <aside className={QUO.basket} aria-label={t('Sản phẩm đã chọn', 'Selected products')}>
            <div className={QUO.sectionHeading}>
              <h3>
                <ShoppingBag size={17} />
                {t('Đã chọn', 'Selected')}
              </h3>
              <span className={QUO.count}>{form.items.length} / 200</span>
            </div>
            {form.items.length ? (
              renderQuotationSelectedList(model)
            ) : (
              <div className={QUO.basketEmpty}>
                <ShoppingBag size={32} />
                <strong>
                  {t('Chọn đúng sản phẩm khách cần', 'Choose what your customer needs')}
                </strong>
                <p>
                  {t(
                    'Sản phẩm đã chọn được giữ lại khi tìm kiếm hoặc chuyển trang.',
                    'Your selection stays when searching or changing pages.',
                  )}
                </p>
              </div>
            )}
            <div className={QUO.basketTotal}>
              <span>{t('Tạm tính', 'Subtotal')}</span>
              <strong>{displayMoney(totals.subtotal)}</strong>
            </div>
            <p className={QUO.footnote}>
              {t(
                'Báo giá không giữ tồn kho. Số lượng có thể lớn hơn tồn kho hiện tại.',
                'Quotations do not reserve stock. Quantities can exceed current stock.',
              )}
            </p>
          </aside>
        </div>
      )}

      {step === 'details' && (
        <fieldset className={QUO.details} disabled={busy}>
          <div className={QUO.detailColumns}>
            {partyFields('seller')}
            {partyFields('customer')}
          </div>
          {renderQuotationDetailCard(model)}
          <section className={QUO.detailCard}>
            <h3>{t('Điều khoản & ghi chú', 'Terms & notes')}</h3>
            <div className={QUO.fieldGrid}>
              <label className={QUO.field}>
                <span>{t('Thanh toán', 'Payment terms')}</span>
                <textarea
                  rows={2}
                  maxLength={2000}
                  placeholder={t(
                    'Phương thức thanh toán, tiền cọc...',
                    'Payment method, deposit...',
                  )}
                  value={form.paymentTerms}
                  onChange={(event) => setForm({ ...form, paymentTerms: event.target.value })}
                />
              </label>
              <label className={QUO.field}>
                <span>{t('Giao hàng', 'Delivery terms')}</span>
                <textarea
                  rows={2}
                  maxLength={2000}
                  placeholder={t(
                    'Thời gian giao, điều kiện vận chuyển...',
                    'Delivery time, shipping conditions...',
                  )}
                  value={form.deliveryTerms}
                  onChange={(event) => setForm({ ...form, deliveryTerms: event.target.value })}
                />
              </label>
            </div>
            <label className={QUO.field}>
              <span>{t('Ghi chú cho khách hàng', 'Customer notes')}</span>
              <textarea
                rows={2}
                maxLength={2000}
                placeholder={t(
                  'Thông tin bổ sung, bảo hành, thuế...',
                  'Additional details, warranty, taxes...',
                )}
                value={form.notes}
                onChange={(event) => setForm({ ...form, notes: event.target.value })}
              />
            </label>
          </section>
        </fieldset>
      )}

      {step === 'review' && renderQuotationReview(model)}

      <div className={QUO.actions}>
        <div>
          {step === 'products' ? (
            <span className={QUO.actionCount}>
              {form.items.length} {t('sản phẩm đã chọn', 'products selected')}
            </span>
          ) : (
            <button
              type="button"
              className="button button-secondary"
              disabled={busy}
              onClick={() => {
                setError('')
                setStep(step === 'review' ? 'details' : 'products')
              }}
            >
              <ArrowLeft size={16} />
              {t('Quay lại', 'Back')}
            </button>
          )}
        </div>
        <div>
          <span className={QUO.footerTotal}>
            {t('Tổng', 'Total')}
            <strong>{displayMoney(totals.total)}</strong>
          </span>
          {step === 'products' ? (
            <button
              type="button"
              className="button button-primary"
              disabled={loading || !!loadError || !form.items.length}
              onClick={() => {
                setError('')
                setStep('details')
              }}
            >
              {t('Tiếp tục', 'Continue')}
              <ArrowRight size={16} />
            </button>
          ) : step === 'details' ? (
            <button type="button" className="button button-primary" onClick={review}>
              {t('Kiểm tra báo giá', 'Review quotation')}
              <ArrowRight size={16} />
            </button>
          ) : (
            <button
              type="button"
              className="button button-primary"
              disabled={busy}
              onClick={() => void exportPdf()}
            >
              {busy ? <LoaderCircle className="spin" size={16} /> : <Download size={16} />}
              {busy
                ? t('Đang tạo PDF...', 'Creating PDF...')
                : t('Tải báo giá PDF', 'Download quotation PDF')}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
