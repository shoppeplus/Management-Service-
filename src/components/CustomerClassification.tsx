import { CircleX, Target } from 'lucide-react'
import {
  classifyCustomerTenure,
  customerPotentialLabel,
  customerTenureLabel,
} from '../lib/customerClassification'
import type { CustomerPotentialStatus } from '../lib/customerClassification'
import { useI18n } from '../i18n'
import { CC, POTENTIAL_BADGE, TENURE_BADGE } from './customerClassificationClasses'

export function CustomerClassificationBadges({
  firstInboundAt,
  potentialStatus,
  windowDays,
  compact = false,
  showPotential = true,
  showElapsed = false,
}: {
  firstInboundAt: string | null
  potentialStatus: CustomerPotentialStatus
  windowDays: number
  compact?: boolean
  showPotential?: boolean
  showElapsed?: boolean
}) {
  const { locale, t } = useI18n()
  const classification = classifyCustomerTenure(
    firstInboundAt,
    new Date().toISOString(),
    windowDays,
  )
  const firstInboundTitle = firstInboundAt
    ? (() => {
        const date = new Date(firstInboundAt)
        const dateLabel = new Intl.DateTimeFormat(locale === 'vi' ? 'vi-VN' : 'en-GB', {
          day: '2-digit',
          month: '2-digit',
        }).format(date)
        const timeLabel = new Intl.DateTimeFormat(locale === 'vi' ? 'vi-VN' : 'en-GB', {
          hour: '2-digit',
          minute: '2-digit',
          hourCycle: 'h23',
        }).format(date)
        return locale === 'vi'
          ? `Khách nhắn lần đầu: ${dateLabel} lúc ${timeLabel}`
          : `First inbound: ${dateLabel} at ${timeLabel}`
      })()
    : t('Chưa ghi nhận tin nhắn đến.', 'No inbound message recorded.')
  return (
    <span className={compact ? CC.badgesCompact : CC.badges}>
      <span
        className={`${CC.badgeBase} ${TENURE_BADGE[classification.tenure]}`}
        title={`${customerTenureLabel(classification.tenure, locale)} · ${firstInboundTitle}`}
      >
        {customerTenureLabel(classification.tenure, locale)}
      </span>
      {showPotential && potentialStatus !== 'unrated' && (
        <span
          className={`${CC.badgeBase} ${POTENTIAL_BADGE[potentialStatus]}`}
          title={customerPotentialLabel(potentialStatus, locale)}
        >
          {customerPotentialLabel(potentialStatus, locale)}
        </span>
      )}
      {showElapsed && (
        <small className={CC.age}>
          {classification.daysSinceFirstInbound === null
            ? t('Chưa có tin nhắn đến', 'No inbound message')
            : t(
                `ib đầu: ${classification.daysSinceFirstInbound} ngày trước`,
                `First msg: ${classification.daysSinceFirstInbound} days ago`,
              )}
        </small>
      )}
    </span>
  )
}

export function CustomerPotentialControl({
  value,
  disabled,
  onChange,
}: {
  value: CustomerPotentialStatus
  disabled?: boolean
  onChange: (status: CustomerPotentialStatus) => void
}) {
  const { locale, t } = useI18n()
  const options: CustomerPotentialStatus[] = ['potential', 'non_potential']
  return (
    <div
      className={CC.potentialControl}
      role="group"
      aria-label={t('Đánh giá tiềm năng khách hàng', 'Customer potential rating')}
    >
      {options.map((status) => (
        <button
          key={status}
          type="button"
          className={`rating-${status} ${CC.potentialBtn}${value === status ? ` ${CC.potentialBtnSelected}` : ''}`}
          aria-pressed={value === status}
          disabled={disabled}
          onClick={() => onChange(value === status ? 'unrated' : status)}
        >
          {status === 'potential' && <Target size={14} />}
          {status === 'non_potential' && <CircleX size={14} />}
          {customerPotentialLabel(status, locale)}
        </button>
      ))}
    </div>
  )
}
