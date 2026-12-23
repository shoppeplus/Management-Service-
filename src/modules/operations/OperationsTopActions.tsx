import { ArrowUpRight, MessageSquare } from 'lucide-react'
import { Link } from 'react-router-dom'
import { NotificationBell } from '../../components/notifications/NotificationBell'
import { useI18n } from '../../i18n'
import { APP_MODE } from '../../services/inboxService'
import { STANDALONE_DEMO } from '../../lib/featureFlags'
import { OPS } from '../../components/operationsClasses'

interface Props {
  inventoryRoute: boolean
  marketRoute: boolean
  accountingRoute: boolean
  showInbox: boolean
}

export function OperationsTopActions({
  inventoryRoute,
  marketRoute,
  accountingRoute,
  showInbox,
}: Props) {
  const { t, locale, setLocale } = useI18n()
  const [description, short] =
    inventoryRoute && !STANDALONE_DEMO
      ? [t('Kho · API độc lập', 'Inventory · independent API'), 'API']
      : marketRoute
        ? [t('AI thị trường · Gemini Search', 'Market AI · Gemini Search'), 'AI']
        : accountingRoute && !STANDALONE_DEMO
          ? [
              t('Kế toán · sổ sách & duyệt mua', 'Accounting · books & purchase review'),
              t('KT', 'Acct'),
            ]
          : APP_MODE === 'demo'
            ? [t('Demo · dữ liệu cục bộ', 'Demo · local data'), 'Demo']
            : [t('Trực tiếp · qua API', 'Live · API adapter'), t('Trực tiếp', 'Live')]
  const isLiveBadge = APP_MODE === 'live' || (inventoryRoute && !STANDALONE_DEMO) || marketRoute
  return (
    <div className={OPS.topActions}>
      <span
        className={`${OPS.demoModeBase} ${isLiveBadge ? OPS.demoModeLive : OPS.demoModeDemo}`}
        title={description}
      >
        <span className={isLiveBadge ? OPS.demoDotLive : OPS.demoDotDemo} aria-hidden="true" />
        <span className={OPS.modeFull}>{description}</span>
        <span className={OPS.modeShort}>{short}</span>
      </span>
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
