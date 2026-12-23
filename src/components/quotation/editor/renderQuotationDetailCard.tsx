import type { QuotationBuilderViewState } from './useQuotationBuilderModel'
import { QUO } from './classes'

export function renderQuotationDetailCard(model: QuotationBuilderViewState) {
  const { t, form, setForm, totals } = model
  return (
    <section className={QUO.detailCard}>
      <h3>{t('Thông tin báo giá', 'Quotation details')}</h3>
      <div className={`${QUO.fieldGrid} ${QUO.fieldGridThree}`}>
        <label className={QUO.field}>
          <span>
            {t('Mã báo giá', 'Quotation number')} <b>*</b>
          </span>
          <input
            maxLength={60}
            required
            value={form.number}
            onChange={(event) => setForm({ ...form, number: event.target.value })}
          />
        </label>
        <label className={QUO.field}>
          <span>
            {t('Ngày lập', 'Issue date')} <b>*</b>
          </span>
          <input
            type="date"
            required
            value={form.issuedAt}
            onChange={(event) => setForm({ ...form, issuedAt: event.target.value })}
          />
        </label>
        <label className={QUO.field}>
          <span>
            {t('Có hiệu lực đến', 'Valid until')} <b>*</b>
          </span>
          <input
            type="date"
            min={form.issuedAt}
            required
            value={form.validUntil}
            onChange={(event) => setForm({ ...form, validUntil: event.target.value })}
          />
        </label>
      </div>
      <div className={QUO.fieldGrid}>
        <label className={QUO.field}>
          <span>{t('Giảm giá (₫)', 'Discount (₫)')}</span>
          <input
            type="number"
            min={0}
            max={totals.subtotal}
            step={1}
            value={Number.isFinite(form.discount) ? form.discount : ''}
            onChange={(event) =>
              setForm({
                ...form,
                discount: event.target.value === '' ? NaN : Number(event.target.value),
              })
            }
          />
        </label>
        <label className={QUO.field}>
          <span>{t('Phí giao hàng (₫)', 'Shipping fee (₫)')}</span>
          <input
            type="number"
            min={0}
            step={1}
            value={Number.isFinite(form.shippingFee) ? form.shippingFee : ''}
            onChange={(event) =>
              setForm({
                ...form,
                shippingFee: event.target.value === '' ? NaN : Number(event.target.value),
              })
            }
          />
        </label>
      </div>
    </section>
  )
}
