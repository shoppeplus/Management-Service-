import { FileText, ImageOff } from 'lucide-react'
import { money } from '../../../lib/operationDomain'
import type { QuotationBuilderViewState } from './useQuotationBuilderModel'
import { ProductImage } from './ProductImage'

export function renderQuotationReview(model: QuotationBuilderViewState) {
  const { t, locale, form, totals, missingImages, markImageUnavailable } = model
  return (
    <div className="quotation-review">
      <div className="quotation-review-heading">
        <div>
          <span>{t('BẢN XEM TRƯỚC', 'PREVIEW')}</span>
          <h3>{t('BÁO GIÁ SẢN PHẨM', 'PRODUCT QUOTATION')}</h3>
          <p>
            {form.number} · {form.issuedAt} → {form.validUntil}
          </p>
        </div>
        <FileText size={38} />
      </div>
      <div className="quotation-review-parties">
        {(['seller', 'customer'] as const).map((party) => (
          <section key={party}>
            <span>{party === 'seller' ? t('BÊN BÁN', 'SELLER') : t('KHÁCH HÀNG', 'CUSTOMER')}</span>
            <h4>{form[party].name}</h4>
            {form[party].phone && <p>{form[party].phone}</p>}
            {form[party].email && <p>{form[party].email}</p>}
            {form[party].address && <p>{form[party].address}</p>}
          </section>
        ))}
      </div>
      {missingImages > 0 && (
        <p className="quotation-image-warning">
          <ImageOff size={16} />
          {t(
            `${missingImages} sản phẩm chưa có ảnh. PDF sẽ ghi rõ “Chưa có ảnh”.`,
            `${missingImages} products have no image. The PDF will label them “No image”.`,
          )}
        </p>
      )}
      <div className="quotation-review-table-wrap">
        <table className="quotation-review-table">
          <thead>
            <tr>
              <th>{t('Sản phẩm', 'Product')}</th>
              <th>{t('SL', 'Qty')}</th>
              <th>{t('Đơn giá', 'Unit price')}</th>
              <th>{t('Thành tiền', 'Amount')}</th>
            </tr>
          </thead>
          <tbody>
            {form.items.map(({ product, quantity }) => (
              <tr key={product.id}>
                <td>
                  <div className="quotation-review-product">
                    <ProductImage product={product} onUnavailable={markImageUnavailable} />
                    <div>
                      <strong>{product.name}</strong>
                      <small>
                        {product.sku}
                        {product.unit ? ` · ${product.unit}` : ''}
                      </small>
                      {product.description && <p>{product.description}</p>}
                      {product.specifications?.length ? (
                        <dl className="quotation-specifications">
                          {product.specifications.map((spec, index) => (
                            <div key={`${spec.label}-${index}`}>
                              <dt>{spec.label}</dt>
                              <dd>{spec.value}</dd>
                            </div>
                          ))}
                        </dl>
                      ) : null}
                      {product.warrantyMonths !== null && product.warrantyMonths !== undefined && (
                        <p>
                          {t('Bảo hành', 'Warranty')}: {product.warrantyMonths}{' '}
                          {t('tháng', 'months')}
                        </p>
                      )}
                      {product.sourceUrl && (
                        <a href={product.sourceUrl} target="_blank" rel="noopener noreferrer">
                          {t('Xem thông tin sản phẩm', 'View product information')}
                        </a>
                      )}
                    </div>
                  </div>
                </td>
                <td>{quantity}</td>
                <td>{money(product.price, locale)}</td>
                <td>{money(quantity * product.price, locale)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="quotation-review-bottom">
        <div className="quotation-review-terms">
          {[
            [t('Thanh toán', 'Payment'), form.paymentTerms],
            [t('Giao hàng', 'Delivery'), form.deliveryTerms],
            [t('Ghi chú', 'Notes'), form.notes],
          ]
            .filter(([, value]) => value)
            .map(([title, value]) => (
              <section key={title}>
                <strong>{title}</strong>
                <p>{value}</p>
              </section>
            ))}
        </div>
        <dl className="quotation-totals">
          <div>
            <dt>{t('Tiền hàng', 'Subtotal')}</dt>
            <dd>{money(totals.subtotal, locale)}</dd>
          </div>
          <div>
            <dt>{t('Giảm giá', 'Discount')}</dt>
            <dd>−{money(totals.discount, locale)}</dd>
          </div>
          <div>
            <dt>{t('Phí giao hàng', 'Shipping')}</dt>
            <dd>{money(totals.shippingFee, locale)}</dd>
          </div>
          <div className="quotation-grand-total">
            <dt>{t('Tổng báo giá', 'Quotation total')}</dt>
            <dd>{money(totals.total, locale)}</dd>
          </div>
        </dl>
      </div>
      <p className="quotation-footnote">
        {t(
          'File PDF sẽ được tải về thiết bị để bạn kiểm tra và gửi cho khách hàng.',
          'The PDF downloads to your device for you to check and share with the customer.',
        )}
      </p>
    </div>
  )
}
