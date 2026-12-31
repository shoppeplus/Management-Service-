import { ArrowUpRight, MessageSquare } from 'lucide-react'
import { Link } from 'react-router-dom'
import { NotificationBell } from '../../components/notifications/NotificationBell'
import { useI18n } from '../../i18n'
import { APP_MODE } from '../../services/inboxService'
import { OPS } from '../../components/operationsClasses'

interface Props {
  showInbox: boolean
}

export function OperationsTopActions({ showInbox }: Props) {
  const { t, locale, setLocale } = useI18n()
  return (
    <div className={OPS.topActions}>
      {showInbox && (
        <Link to="/inbox" className={OPS.openInbox}>
          <MessageSquare size={14} />
          {t('Hộp thư', 'Inbox')}
          <ArrowUpRight size={13} />
        </Link>
      )}
      <NotificationBell mode={APP_MODE} />
      <div
        className="language-switch"
        role="group"
        aria-label={t('Ngôn ngữ giao diện', 'Interface language')}
      >
        <button
          lang="vi"
          aria-label="Tiếng Việt"
          aria-pressed={locale === 'vi'}
          onClick={() => setLocale('vi')}
        >
          VI
        </button>
        <button
          lang="en"
          aria-label="English"
          aria-pressed={locale === 'en'}
          onClick={() => setLocale('en')}
        >
          EN
        </button>
      </div>
    </div>
  )
}
