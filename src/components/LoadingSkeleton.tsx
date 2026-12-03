import { useI18n } from '../i18n'

export function LoadingSkeleton({ showInboxNavigation = true }: { showInboxNavigation?: boolean }) {
  const { t } = useI18n()
  return (
    <div
      className={`loading-layout ${showInboxNavigation ? '' : 'inbox-loading-layout'}`}
      aria-label={t('Đang tải không gian làm việc', 'Loading workspace')}
      role="status"
    >
      <span className="visually-hidden">{t('Đang tải hội thoại…', 'Loading conversations…')}</span>
      {showInboxNavigation && (
        <div className="skeleton-sidebar">
          {Array.from({ length: 7 }, (_, i) => (
            <div className="skeleton-line" key={i} />
          ))}
        </div>
      )}
      <div className="skeleton-list">
        {Array.from({ length: 7 }, (_, i) => (
          <div key={i} className="skeleton-item">
            <span />
            <div>
              <div className="skeleton-line" />
              <div className="skeleton-line" />
            </div>
          </div>
        ))}
      </div>
      <div className="skeleton-workspace">
        <div className="skeleton-line" />
        <div className="skeleton-bubble" />
        <div className="skeleton-bubble" />
        <div className="skeleton-bubble" />
      </div>
    </div>
  )
}
