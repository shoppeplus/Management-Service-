import { useQuotationActions } from './useQuotationActions'
import type { Props } from './quotationEditorTypes'

export function useQuotationBuilderModel({
  customer,
  conversation,
  initialWarehouseId = '',
  expectedScope,
  onSessionExpired,
  onClose,
  onNotify,
}: Props) {
  const previous = useQuotationActions({
    customer,
    conversation,
    initialWarehouseId,
    expectedScope,
    onSessionExpired,
    onClose,
    onNotify,
  })
  const { t, form, updateParty } = previous

  const partyFields = (party: 'seller' | 'customer') => (
    <section className="quotation-detail-card">
      <h3>
        {party === 'seller'
          ? t('Thông tin bên bán', 'Seller details')
          : t('Khách hàng nhận báo giá', 'Recipient details')}
      </h3>
      {party === 'seller' && (
        <p className="quotation-muted">
          {t(
            'Nhập thông tin liên hệ thực tế để khách phản hồi.',
            'Add your business contact so the customer can respond.',
          )}
        </p>
      )}
      <label className="quotation-field">
        <span>
          {t('Tên', 'Name')} <b>*</b>
        </span>
        <input
          required
          maxLength={160}
          value={form[party].name}
          onChange={(event) => updateParty(party, 'name', event.target.value)}
          aria-label={
            party === 'seller'
              ? t('Tên bên bán', 'Seller name')
              : t('Tên khách nhận báo giá', 'Recipient name')
          }
          placeholder={
            party === 'seller' ? t('Tên cửa hàng / doanh nghiệp', 'Store / company name') : ''
          }
        />
      </label>
      <div className="quotation-field-grid">
        <label className="quotation-field">
          <span>{t('Số điện thoại', 'Phone')}</span>
          <input
            type="tel"
            maxLength={50}
            value={form[party].phone}
            onChange={(event) => updateParty(party, 'phone', event.target.value)}
            aria-label={
              party === 'seller'
                ? t('Điện thoại bên bán', 'Seller phone')
                : t('Điện thoại khách nhận', 'Recipient phone')
            }
          />
        </label>
        <label className="quotation-field">
          <span>Email</span>
          <input
            type="email"
            maxLength={160}
            value={form[party].email}
            onChange={(event) => updateParty(party, 'email', event.target.value)}
            aria-label={
              party === 'seller'
                ? t('Email bên bán', 'Seller email')
                : t('Email khách nhận', 'Recipient email')
            }
          />
        </label>
      </div>
      <label className="quotation-field">
        <span>{t('Địa chỉ', 'Address')}</span>
        <textarea
          rows={2}
          maxLength={300}
          value={form[party].address}
          onChange={(event) => updateParty(party, 'address', event.target.value)}
          aria-label={
            party === 'seller'
              ? t('Địa chỉ bên bán', 'Seller address')
              : t('Địa chỉ khách nhận', 'Recipient address')
          }
        />
      </label>
    </section>
  )
  return { ...previous, customer, onClose, partyFields }
}
export type QuotationBuilderViewState = ReturnType<typeof useQuotationBuilderModel>
