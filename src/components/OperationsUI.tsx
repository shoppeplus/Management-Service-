import { ArrowRight, CheckCircle2, Clock3, Search, X } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { useI18n } from '../i18n'
import { operationLabel } from '../lib/operationLabels'
import { dateTime } from '../lib/operationDomain'
import type { AuditEvent } from '../types/operations'
import { OPS, OPS_METRIC_ICON_COLORS, opsBadgeClass } from './operationsClasses'

export function ModulePageHeader({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow: string
  title: string
  description: string
  action?: ReactNode
}) {
  return (
    <div className={OPS.pageHeading}>
      <div>
        <span className={OPS.eyebrow}>{eyebrow}</span>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {action}
    </div>
  )
}
export function Metrics({
  items,
}: {
  items: { label: string; value: ReactNode; hint?: string; icon: LucideIcon; color?: string }[]
}) {
  return (
    <div className={OPS.metrics}>
      {items.map(({ label, value, hint, icon: Icon, color }) => (
        <div className={OPS.metric} key={label}>
          <span
            className={`${OPS.metricIconBase} ${OPS_METRIC_ICON_COLORS[color || 'default'] ?? OPS_METRIC_ICON_COLORS.default}`}
          >
            <Icon size={20} />
          </span>
          <div>
            <span>{label}</span>
            <strong>{value}</strong>
            {hint && <small>{hint}</small>}
          </div>
        </div>
      ))}
    </div>
  )
}
export function StatusBadge({ value }: { value: string }) {
  const { locale } = useI18n()
  return (
    <span className={opsBadgeClass(value)}>
      <span />
      {operationLabel(value, locale)}
    </span>
  )
}
export function EmptyState({ message, onClear }: { message: string; onClear?: () => void }) {
  const { t } = useI18n()
  return (
    <div className={OPS.empty}>
      <Search size={27} />
      <h3>{message}</h3>
      <p>
        {t(
          'Thử thay đổi bộ lọc hoặc tạo dữ liệu mới.',
          'Try changing your filters or creating a new record.',
        )}
      </p>
      {onClear && (
        <button className="button button-secondary" onClick={onClear}>
          {t('Xóa bộ lọc', 'Clear filters')}
        </button>
      )}
    </div>
  )
}
export function SearchToolbar({
  value,
  onChange,
  placeholder,
  children,
}: {
  value: string
  onChange: (value: string) => void
  placeholder: string
  children?: ReactNode
}) {
  const { t } = useI18n()
  const searchInput = useRef<HTMLInputElement>(null)
  const clearSearch = () => {
    onChange('')
    searchInput.current?.focus()
  }
  return (
    <div className={OPS.toolbar}>
      <div className={OPS.search}>
        <Search size={16} aria-hidden="true" />
        <input
          ref={searchInput}
          aria-label={placeholder}
          placeholder={placeholder}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Escape' && value && !event.nativeEvent.isComposing) {
              event.stopPropagation()
              clearSearch()
            }
          }}
        />
        {value && (
          <button
            type="button"
            className="icon-button"
            aria-label={t('Xóa tìm kiếm', 'Clear search')}
            onClick={clearSearch}
          >
            <X size={14} />
          </button>
        )}
      </div>
      <div className={OPS.toolbarFilters}>{children}</div>
    </div>
  )
}
export function DetailDrawer({
  title,
  subtitle,
  onClose,
  children,
}: {
  title: string
  subtitle?: string
  onClose: () => void
  children: ReactNode
}) {
  const { t } = useI18n()
  const closeRef = useRef(onClose)
  const panelRef = useRef<HTMLElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    closeRef.current = onClose
  }, [onClose])
  useEffect(() => {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null
    if (window.innerWidth <= 1000) queueMicrotask(() => buttonRef.current?.focus())
    const key = (e: KeyboardEvent) => {
      if (document.querySelector('[aria-modal="true"]')) return
      if (e.key === 'Escape') closeRef.current()
      if (e.key === 'Tab' && window.innerWidth <= 1000) {
        const controls = panelRef.current?.querySelectorAll<HTMLElement>(
          'button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href]',
        )
        if (!controls?.length) return
        const first = controls[0],
          last = controls[controls.length - 1]
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault()
          last.focus()
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault()
          first.focus()
        }
      }
    }
    document.addEventListener('keydown', key)
    return () => {
      document.removeEventListener('keydown', key)
      if (window.innerWidth <= 1000 && previous?.isConnected) previous.focus()
    }
  }, [])
  return (
    <aside ref={panelRef} className={OPS.detail} aria-label={title}>
      <div className={OPS.detailHeading}>
        <div>
          {subtitle && <span className={`${OPS.eyebrow} mb-1 text-[7px]`}>{subtitle}</span>}
          <h2>{title}</h2>
        </div>
        <button
          ref={buttonRef}
          className="icon-button"
          aria-label={t('Đóng chi tiết', 'Close details')}
          onClick={onClose}
        >
          <X size={19} />
        </button>
      </div>
      <div className={OPS.detailBody}>{children}</div>
    </aside>
  )
}
export function RecordLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link className={OPS.recordLink} to={to}>
      {children}
      <ArrowRight size={12} />
    </Link>
  )
}
export function ActivityTimeline({ events }: { events: AuditEvent[] }) {
  const { locale, t } = useI18n()
  return events.length ? (
    <ol className={OPS.timeline}>
      {events
        .slice()
        .reverse()
        .slice(0, 20)
        .map((event) => (
          <li key={event.id}>
            <Clock3 size={12} />
            <div>
              <strong>{event.description}</strong>
              <time dateTime={event.createdAt}>{dateTime(event.createdAt, locale)}</time>
            </div>
          </li>
        ))}
    </ol>
  ) : (
    <p className={OPS.muted}>{t('Chưa có hoạt động.', 'No activity yet.')}</p>
  )
}
export function InlineNotice({ children }: { children: ReactNode }) {
  return (
    <div className={OPS.inlineNotice}>
      <CheckCircle2 size={15} />
      <span>{children}</span>
    </div>
  )
}
