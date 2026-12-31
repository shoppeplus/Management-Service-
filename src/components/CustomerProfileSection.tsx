import { useState } from 'react'
import { Building2, Mail, MapPin, Pencil, Phone, ShoppingBag, Sparkles } from 'lucide-react'
import type { Customer } from '../types/inbox'
import type { CustomerPotentialStatus } from '../lib/customerClassification'
import { CustomerClassificationBadges, CustomerPotentialControl } from './CustomerClassification'
import { CC } from './customerClassificationClasses'
import { CD } from './customerDetailsClasses'
import { useI18n } from '../i18n'

const initials = (name: string) =>
  name
    .split(' ')
    .filter(Boolean)
    .slice(-2)
    .map((part) => part[0])
    .join('')
interface ProfileProps {
  customer: Customer
  newCustomerWindowDays: number
  onUpdateCustomerPotential: (status: CustomerPotentialStatus) => Promise<void>
  onOpenSales: () => void
  busy: boolean
  canEditCustomer: boolean
  canRatePotential: boolean
  canCreateOrder: boolean
  onEdit: (extract: boolean) => void
}
export default function CustomerProfileSection({
  customer,
  newCustomerWindowDays,
  onUpdateCustomerPotential,
  onOpenSales,
  busy,
  canEditCustomer,
  canRatePotential,
  canCreateOrder,
  onEdit,
}: ProfileProps) {
  const { t, label } = useI18n()
  const [failedAvatarUrl, setFailedAvatarUrl] = useState<string | null>(null)
  const showAvatarImage = Boolean(customer.avatarUrl && failedAvatarUrl !== customer.avatarUrl)
  return (
    <section className={CD.section}>
      <div className={CD.sectionHeading}>
        <h3>{t('Hồ sơ khách hàng', 'Customer profile')}</h3>
        {canEditCustomer && (
          <button
            className="icon-button"
            aria-label={t('Chỉnh sửa hồ sơ khách hàng', 'Edit customer profile')}
            title={t('Chỉnh sửa hồ sơ khách hàng', 'Edit customer profile')}
            onClick={() => onEdit(false)}
          >
            <Pencil size={14} />
          </button>
        )}
      </div>
      <div className={CC.profileOverview}>
        <div className={CD.profile}>
          <div
            className={`${CD.avatar} overflow-hidden ring-1 ring-inset ring-black/[0.06]`}
            style={{ backgroundColor: customer.avatarColor }}
          >
            {showAvatarImage ? (
              <img
                src={customer.avatarUrl}
                alt=""
                referrerPolicy="no-referrer"
                loading="lazy"
                onError={() => setFailedAvatarUrl(customer.avatarUrl ?? null)}
                className="h-full w-full rounded-full object-cover"
              />
            ) : (
              initials(customer.name)
            )}
          </div>
          <div>
            <strong>{customer.name}</strong>
            <span className={CD.customerId} title={customer.id}>
              {customer.id.length > 20 ? `#...${customer.id.slice(-8)}` : customer.id}
            </span>
            <span className={CD.membership(customer.membership.toLowerCase())}>
              ✦{' '}
              {t(
                `Thành viên ${label(customer.membership)}`,
                `${label(customer.membership)} member`,
              )}
            </span>
          </div>
        </div>
        <div className={CC.profileClassification}>
          <CustomerClassificationBadges
            firstInboundAt={customer.firstInboundAt}
            potentialStatus={customer.potentialStatus}
            windowDays={newCustomerWindowDays}
            showPotential={false}
            showElapsed
          />
        </div>
        {canRatePotential && (
          <div className={CC.rating}>
            <span className={CC.ratingLabel}>{t('Đánh giá khách hàng', 'Customer rating')}</span>
            <CustomerPotentialControl
              value={customer.potentialStatus}
              disabled={busy}
              onChange={onUpdateCustomerPotential}
            />
          </div>
        )}
      </div>
      {(canCreateOrder || canEditCustomer) && (
        <div className={CD.quickActions}>
          {canCreateOrder && (
            <button type="button" className="button button-primary" onClick={onOpenSales}>
              <ShoppingBag size={15} />
              {t('Tạo đơn nhanh', 'Create order')}
            </button>
          )}
          {canEditCustomer && (
            <button type="button" className="button button-secondary" onClick={() => onEdit(true)}>
              <Sparkles size={15} />
              {t('Tổng hợp từ chat', 'Extract from chat')}
            </button>
          )}
        </div>
      )}
      <dl className={CC.contactList}>
        <div className={CD.infoRow}>
          <dt>
            <Phone size={14} /> {t('Điện thoại', 'Phone')}
          </dt>
          <dd>
            {customer.phone ? (
              <a href={`tel:${customer.phone.replace(/[^+\d]/g, '')}`}>{customer.phone}</a>
            ) : (
              '—'
            )}
          </dd>
        </div>
        <div className={CD.infoRow}>
          <dt>
            <Mail size={14} /> {t('Email', 'Email')}
          </dt>
          <dd>
            {customer.email ? <a href={`mailto:${customer.email}`}>{customer.email}</a> : '—'}
          </dd>
        </div>
        <div className={CD.infoRow}>
          <dt>
            <Building2 size={14} /> {t('Công ty', 'Company')}
          </dt>
          <dd>{customer.company || '—'}</dd>
        </div>
        <div className={CD.infoRow}>
          <dt>
            <MapPin size={14} /> {t('Địa chỉ', 'Location')}
          </dt>
          <dd>{customer.location || '—'}</dd>
        </div>
      </dl>
    </section>
  )
}
