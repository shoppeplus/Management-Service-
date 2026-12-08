import { Trash2 } from 'lucide-react'
import type { QuotationBuilderViewState } from './useQuotationBuilderModel'
import { ProductImage } from './ProductImage'

export function renderQuotationSelectedList(model: QuotationBuilderViewState) {
  const { t, form, setForm, markImageUnavailable, toggleProduct } = model
  return (
    <div className="quotation-selected-list">
      {form.items.map(({ product, quantity }) => (
        <div className="quotation-selected-item" key={product.id}>
          <ProductImage product={product} onUnavailable={markImageUnavailable} />
          <div className="quotation-selected-info">
            <strong>{product.name}</strong>
            <small>{product.sku}</small>
            <label className="quotation-line-price">
              <span>{t('Giá báo (₫)', 'Quote price (₫)')}</span>
              <input
                type="number"
                min={0}
                step={1}
                required
                aria-label={`${t('Giá báo', 'Quote price')} ${product.name}`}
                value={Number.isFinite(product.price) ? product.price : ''}
                placeholder={t('Nhập giá bán', 'Enter sale price')}
                onChange={(event) =>
                  setForm((value) => ({
                    ...value,
                    items: value.items.map((item) =>
                      item.product.id === product.id
                        ? {
                            ...item,
                            product: {
                              ...item.product,
                              price: event.target.value === '' ? NaN : Number(event.target.value),
                            },
                          }
                        : item,
                    ),
                  }))
                }
              />
            </label>
            <div className="quotation-quantity">
              <label>
                {t('Số lượng', 'Qty')}
                <input
                  type="number"
                  min={1}
                  max={999}
                  step={1}
                  aria-label={`${t('Số lượng', 'Quantity')} ${product.name}`}
                  value={Number.isFinite(quantity) ? quantity : ''}
                  onChange={(event) =>
                    setForm((value) => ({
                      ...value,
                      items: value.items.map((item) =>
                        item.product.id === product.id
                          ? {
                              ...item,
                              quantity:
                                event.target.value === '' ? NaN : Number(event.target.value),
                            }
                          : item,
                      ),
                    }))
                  }
                />
              </label>
              <button
                type="button"
                className="icon-button"
                aria-label={`${t('Xóa', 'Remove')} ${product.name}`}
                onClick={() => toggleProduct(product)}
              >
                <Trash2 size={15} />
              </button>
            </div>
          </div>
        </div>
      ))}
    </div>
  )
}
