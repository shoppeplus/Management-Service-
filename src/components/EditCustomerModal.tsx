import { useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import type { Customer, CustomerPatch } from '../types/inbox'
import { type CustomerProfileCandidates } from '../lib/customerProfileExtraction'
import { useI18n } from '../i18n'
import { errorText } from './customerEditError'
import { CD } from './customerDetailsClasses'

export default function EditCustomerModal({
  customer,
  busy,
  onClose,
  onSave,
  suggestions,
  showSuggestions,
}: {
  customer: Customer
  busy: boolean
  onClose: () => void
  onSave: (patch: CustomerPatch) => Promise<void>
  suggestions: CustomerProfileCandidates
  showSuggestions: boolean
}) {
  const { t, label } = useI18n()
  const [draft, setDraft] = useState<CustomerPatch>(() => ({
    name: customer.name || suggestions.name || '',
    phone: customer.phone || suggestions.phone || '',
    email: customer.email || suggestions.email || '',
    company: customer.company || suggestions.company || '',
    membership: customer.membership,
    location: customer.location || suggestions.location || '',
  }))
  const [error, setError] = useState<{ vi: string; en: string } | null>(null)
  const [saving, setSaving] = useState(false)
  const closeRef = useRef(onClose)
  const savingRef = useRef(saving)
  useEffect(() => {
    closeRef.current = onClose
    savingRef.current = saving
  }, [onClose, saving])
  const modalRef = useRef<HTMLDivElement>(null)
  const titleId = useId()
  useEffect(() => {
    const prior = document.activeElement as HTMLElement | null
    const root = modalRef.current
    root?.querySelector<HTMLInputElement>('input')?.focus()
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !savingRef.current) closeRef.current()
      if (event.key !== 'Tab' || !root) return
      const elements = Array.from(
        root.querySelectorAll<HTMLElement>('button:not(:disabled), input, select, [tabindex="0"]'),
      )
      const first = elements[0]
      const last = elements[elements.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last?.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first?.focus()
      }
    }
    document.addEventListener('keydown', handleKey)
    return () => {
      document.removeEventListener('keydown', handleKey)
      prior?.focus()
    }
  }, [])
  const update = (key: keyof CustomerPatch, value: string) =>
    setDraft((old) => ({ ...old, [key]: value }))
  const suggestionRows = [
    { key: 'name', label: t('Họ và tên', 'Full name'), value: suggestions.name },
    { key: 'phone', label: t('Điện thoại', 'Phone'), value: suggestions.phone },
    { key: 'email', label: t('Email', 'Email'), value: suggestions.email },
    { key: 'company', label: t('Công ty', 'Company'), value: suggestions.company },
    { key: 'location', label: t('Địa chỉ', 'Address'), value: suggestions.location },
  ] as const
  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (saving || busy) return
    const cleaned = {
      ...draft,
      name: draft.name?.trim(),
      email: draft.email?.trim(),
      phone: draft.phone?.trim(),
      company: draft.company?.trim(),
      location: draft.location?.trim(),
    }
    if (!cleaned.name || cleaned.name.length < 2) {
      setError({
        vi: 'Tên khách hàng cần ít nhất 2 ký tự.',
        en: 'Customer name must contain at least 2 characters.',
      })
      return
    }
    if (cleaned.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned.email)) {
      setError({ vi: 'Địa chỉ email chưa hợp lệ.', en: 'Enter a valid email address.' })
      return
    }
    if (
      cleaned.phone &&
      (!/^\+?[\d\s().-]{8,20}$/.test(cleaned.phone) || cleaned.phone.replace(/\D/g, '').length < 8)
    ) {
      setError({
        vi: 'Số điện thoại cần ít nhất 8 chữ số, có thể có mã quốc gia.',
        en: 'Phone number must contain at least 8 digits; a country code is allowed.',
      })
      return
    }
    setSaving(true)
    setError(null)
    try {
      await onSave(cleaned)
      onClose()
    } catch (cause) {
      setError({ vi: errorText(cause, 'vi'), en: errorText(cause, 'en') })
    } finally {
      setSaving(false)
    }
  }
  return createPortal(
    <div
      className="modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !saving) onClose()
      }}
    >
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        ref={modalRef}
      >
        <div className="modal-header">
          <div>
            <span className="eyebrow">{t('HỒ SƠ KHÁCH HÀNG', 'CUSTOMER PROFILE')}</span>
            <h2 id={titleId}>{t('Chỉnh sửa thông tin khách hàng', 'Edit customer details')}</h2>
          </div>
          <button
            type="button"
            className="icon-button"
            aria-label={t('Đóng chỉnh sửa khách hàng', 'Close customer editor')}
            disabled={saving}
            onClick={onClose}
          >
            <X size={19} />
          </button>
        </div>
        <form onSubmit={submit}>
          <div className="modal-body">
            {showSuggestions && (
              <div className={CD.extractionBox}>
                <p>
                  {t(
                    'Thông tin được trích từ tin nhắn khách gần đây trên thiết bị này. Kiểm tra trước khi lưu.',
                    'Details were extracted locally from recent customer messages. Review before saving.',
                  )}
                </p>
                {suggestionRows.some(({ value }) => value) ? (
                  <ul>
                    {suggestionRows.map(
                      ({ key, label: fieldLabel, value }) =>
                        value && (
                          <li key={key}>
                            <span>
                              <strong>{fieldLabel}</strong>
                              {value}
                            </span>
                            <button
                              type="button"
                              className={CD.suggestionUseBtn}
                              onClick={() => update(key, value)}
                            >
                              {t('Dùng', 'Use')}
                            </button>
                          </li>
                        ),
                    )}
                  </ul>
                ) : (
                  <span>
                    {t(
                      'Chưa tìm thấy thông tin có cấu trúc. Bạn có thể nhập thủ công bên dưới.',
                      'No structured details found. You can enter them manually below.',
                    )}
                  </span>
                )}
              </div>
            )}
            <div className="form-grid">
              <label className="field">
                {t('Họ và tên', 'Full name')}
                <input
                  required
                  maxLength={100}
                  value={draft.name}
                  onChange={(event) => update('name', event.target.value)}
                  autoComplete="name"
                />
              </label>
              <label className="field">
                {t('Số điện thoại', 'Phone')}
                <input
                  type="tel"
                  maxLength={20}
                  value={draft.phone}
                  onChange={(event) => update('phone', event.target.value)}
                  autoComplete="tel"
                />
              </label>
              <label className="field">
                {t('Email', 'Email')}
                <input
                  type="email"
                  maxLength={160}
                  value={draft.email}
                  onChange={(event) => update('email', event.target.value)}
                  autoComplete="email"
                />
              </label>
              <label className="field">
                {t('Công ty', 'Company')}
                <input
                  maxLength={100}
                  value={draft.company}
                  onChange={(event) => update('company', event.target.value)}
                  autoComplete="organization"
                />
              </label>
              <label className="field">
                {t('Hạng thành viên', 'Membership')}
                <select
                  value={draft.membership}
                  onChange={(event) => update('membership', event.target.value)}
                >
                  {['Standard', 'Silver', 'Gold', 'Platinum'].map((value) => (
                    <option key={value} value={value}>
                      {label(value)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                {t('Địa chỉ', 'Location')}
                <input
                  maxLength={150}
                  value={draft.location}
                  onChange={(event) => update('location', event.target.value)}
                  autoComplete="address-level2"
                />
              </label>
            </div>
            {error && (
              <p className="field-error" role="alert">
                {t(error.vi, error.en)}
              </p>
            )}
          </div>
          <div className="modal-actions">
            <button
              type="button"
              className="button button-secondary"
              disabled={saving}
              onClick={onClose}
            >
              {t('Hủy', 'Cancel')}
            </button>
            <button type="submit" className="button button-primary" disabled={busy || saving}>
              {saving ? t('Đang lưu…', 'Saving…') : t('Lưu thay đổi', 'Save changes')}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body,
  )
}
