import { useI18n } from '../i18n'
import { UI_DIALOG } from './navigationClasses'

export function LoadingSkeleton({ showInboxNavigation = true }: { showInboxNavigation?: boolean }) {
  const { t } = useI18n()
  return (
    <div
      className={UI_DIALOG.loadingLayout(showInboxNavigation)}
      aria-label={t('Đang tải không gian làm việc', 'Loading workspace')}
      role="status"
    >
      <span className="visually-hidden">{t('Đang tải hội thoại…', 'Loading conversations…')}</span>
      {showInboxNavigation && (
        <div className={UI_DIALOG.skeletonSidebar}>
          {Array.from({ length: 7 }, (_, i) => (
            <div className={UI_DIALOG.skeletonLine} key={i} />
          ))}
        </div>
      )}
      <div className={UI_DIALOG.skeletonList}>
        {Array.from({ length: 7 }, (_, i) => (
          <div key={i} className={UI_DIALOG.skeletonItem}>
            <span />
            <div>
              <div className={UI_DIALOG.skeletonItemLine(true)} />
              <div className={UI_DIALOG.skeletonItemLine(false)} />
            </div>
          </div>
        ))}
      </div>
      <div className={UI_DIALOG.skeletonWorkspace}>
        <div className={UI_DIALOG.skeletonWorkspaceLine} />
        <div className={UI_DIALOG.skeletonBubble('left')} />
        <div className={UI_DIALOG.skeletonBubble('right')} />
        <div className={UI_DIALOG.skeletonBubble('tall')} />
      </div>
    </div>
  )
}
