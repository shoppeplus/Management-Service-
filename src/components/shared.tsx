import { Instagram, Mail, MessageCircle, MessageSquare, Phone, X } from 'lucide-react'
import { useEffect, useRef, useId, useState } from 'react'
import type { ReactNode } from 'react'
import type { Channel, Customer } from '../types/inbox'
import { CHANNELS, initials } from '../lib/inbox'
import { useI18n } from '../i18n'

function ShopeeIcon({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M7.3 7C7.3-.6 16.7-.6 16.7 7" fill="none" stroke="#ee4d2d" strokeWidth="1.8" />
      <path
        fill="#ee4d2d"
        d="M2.6 6.2h18.8a.9.9 0 0 1 .9.97l-.96 14.23a2.2 2.2 0 0 1-2.2 2.05H4.86a2.2 2.2 0 0 1-2.2-2.05L1.7 7.17a.9.9 0 0 1 .9-.97Z"
      />
      <path
        d="M15.3 10.38c-2.72-1.84-6.54-.95-6.54 1.4 0 3.28 6.96 1.95 6.96 5.78 0 2.78-4.18 3.84-7.55 1.28"
        fill="none"
        stroke="white"
        strokeWidth="1.65"
        strokeLinecap="round"
      />
    </svg>
  )
}

function LazadaIcon({ size }: { size: number }) {
  const gradient = useId()
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <defs>
        <linearGradient id={gradient}>
          <stop stopColor="#ffb000" />
          <stop offset=".48" stopColor="#ff5900" />
          <stop offset="1" stopColor="#ff007a" />
        </linearGradient>
      </defs>
      <path
        fill={`url(#${gradient})`}
        d="M.5 6.2q0-.74.67-1.07l5.1-2.54q.65-.33 1.3 0L12 4.8l4.43-2.21q.65-.33 1.3 0l5.1 2.54q.67.33.67 1.07v9.05q0 .75-.66 1.12L12.7 22q-.7.39-1.4 0L1.16 16.37Q.5 16 .5 15.25Z"
      />
      <path
        fill="#ffea80"
        opacity=".3"
        d="m.78 5.44 5.49-2.85q.65-.33 1.3 0L12 4.8l4.43-2.21q.65-.33 1.3 0l5.49 2.85L12 11.3Z"
      />
      <path
        fill="#d00088"
        opacity=".36"
        d="m12 11.3 11.22-5.86q.28.25.28.76v9.05q0 .75-.66 1.12L12.7 22q-.35.19-.7.19Z"
      />
    </svg>
  )
}

function TikTokIcon({ size }: { size: number }) {
  const path =
    'M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z'

  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path d={path} fill="#25F4EE" transform="translate(-0.8 0.4)" />
      <path d={path} fill="#FE2C55" transform="translate(0.8 -0.4)" />
      <path d={path} fill="#161823" />
    </svg>
  )
}

function MessengerIcon({ size }: { size: number }) {
  const gradientId = useId()
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <defs>
        <radialGradient id={gradientId} cx="12%" cy="100%" r="118%">
          <stop stopColor="#0099ff" />
          <stop offset=".5" stopColor="#5664ff" />
          <stop offset=".76" stopColor="#a033ff" />
          <stop offset=".92" stopColor="#ff5280" />
          <stop offset="1" stopColor="#ff7761" />
        </radialGradient>
      </defs>
      <path
        fill={`url(#${gradientId})`}
        d="M12 .5C5.48.5.5 5.26.5 11.63c0 3.32 1.37 6.18 3.65 8.16.2.17.32.42.33.68l.07 2.07a.95.95 0 0 0 1.33.84l2.34-1.03a.96.96 0 0 1 .63-.05c1 .29 2.05.45 3.15.45 6.52 0 11.5-4.76 11.5-11.12S18.52.5 12 .5Z"
      />
      <path
        fill="white"
        d="M4.9 14.77 8.45 9.1a1.8 1.8 0 0 1 2.6-.48l2.83 2.12a.72.72 0 0 0 .86 0l3.81-2.89c.52-.39 1.19.23.84.79l-3.55 5.67a1.8 1.8 0 0 1-2.6.48l-2.83-2.12a.72.72 0 0 0-.86 0l-3.81 2.89c-.52.39-1.19-.23-.84-.79Z"
      />
    </svg>
  )
}

export function ChannelIcon({
  channel,
  size = 17,
  badge = false,
}: {
  channel: Channel
  size?: number
  badge?: boolean
}) {
  const { label } = useI18n()
  const info = CHANNELS.find((c) => c.id === channel)!
  const icon =
    channel === 'tiktok' ? (
      <TikTokIcon size={size} />
    ) : channel === 'shopee' ? (
      <ShopeeIcon size={size} />
    ) : channel === 'lazada' ? (
      <LazadaIcon size={size} />
    ) : channel === 'zalo' ? (
      <MessageCircle size={size} />
    ) : channel === 'instagram' ? (
      <Instagram size={size} />
    ) : channel === 'email' ? (
      <Mail size={size} />
    ) : channel === 'whatsapp' ? (
      <>
        <MessageCircle size={size} />
        <Phone className="channel-phone absolute" size={size * 0.48} />
      </>
    ) : channel === 'messenger' ? (
      <MessengerIcon size={size} />
    ) : (
      <MessageSquare size={size} />
    )
  const badgeSizeClass =
    size <= 10 ? 'h-[15px] w-[15px]' : size >= 13 ? 'h-[19px] w-[19px]' : 'h-[17px] w-[17px]'
  return (
    <span
      className={`channel-icon inline-flex shrink-0 items-center justify-center ${
        badge
          ? `channel-badge absolute -right-[3px] -bottom-[2px] ${badgeSizeClass} rounded-full bg-white ring-2 ring-white shadow-[0_1px_3px_rgba(15,23,42,0.16)]`
          : 'relative'
      } channel-${channel}`}
      style={{ color: info.color }}
      aria-label={label(info.label)}
    >
      {icon}
    </span>
  )
}
export function Avatar({
  customer,
  size = 'normal',
  channel,
}: {
  customer: Customer
  size?: 'small' | 'normal' | 'large'
  channel?: Channel
}) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null)
  const showImage = Boolean(customer.avatarUrl && failedUrl !== customer.avatarUrl)
  const sizeClass =
    size === 'small'
      ? 'avatar-small h-[30px] w-[30px] text-[10px]'
      : size === 'large'
        ? 'avatar-large h-12 w-12 text-[15px]'
        : 'avatar-normal h-9 w-9 text-[11px] max-[640px]:h-[41px] max-[640px]:w-[41px] max-[640px]:text-[12px]'
  const badgeIconSize = size === 'small' ? 10 : size === 'large' ? 13 : 11
  return (
    <span
      className={`avatar relative inline-flex shrink-0 select-none items-center justify-center rounded-full font-semibold leading-none tracking-[-0.02em] text-slate-700 ring-1 ring-inset ring-black/[0.06] ${sizeClass}`}
      style={{ backgroundColor: customer.avatarColor }}
    >
      {showImage ? (
        <img
          src={customer.avatarUrl}
          alt=""
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setFailedUrl(customer.avatarUrl ?? null)}
          className="h-full w-full rounded-full object-cover"
        />
      ) : (
        initials(customer.name)
      )}
      {channel && <ChannelIcon channel={channel} size={badgeIconSize} badge />}
    </span>
  )
}
export function Modal({
  title,
  children,
  onClose,
  wide = false,
  className = '',
}: {
  title: string
  children: ReactNode
  onClose: () => void
  wide?: boolean
  className?: string
}) {
  const ref = useRef<HTMLDivElement>(null)
  const { t } = useI18n()
  const closeRef = useRef(onClose)
  const titleId = useId()
  useEffect(() => {
    closeRef.current = onClose
  }, [onClose])
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    ref.current?.focus()
    const listener = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeRef.current()
      if (e.key === 'Tab') {
        const list = ref.current?.querySelectorAll<HTMLElement>(
          'button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href]',
        )
        if (!list?.length) return
        const first = list[0],
          last = list[list.length - 1]
        if (
          e.shiftKey &&
          (document.activeElement === first || document.activeElement === ref.current)
        ) {
          e.preventDefault()
          last.focus()
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault()
          first.focus()
        }
      }
    }
    document.addEventListener('keydown', listener)
    return () => {
      document.removeEventListener('keydown', listener)
      previous?.focus()
    }
  }, [])
  return (
    <div
      className="modal-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={`modal ${wide ? 'modal-wide' : ''} ${className}`}
      >
        <div className="modal-header">
          <h2 id={titleId}>{title}</h2>
          <button
            className="icon-button"
            onClick={onClose}
            aria-label={t('Đóng hộp thoại', 'Close dialog')}
          >
            <X size={19} />
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}
