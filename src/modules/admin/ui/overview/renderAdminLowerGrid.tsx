import { Link } from 'react-router-dom'
import { dateTime } from '../../../../lib/operationDomain'
import { ADM } from '../../../../components/adminReportClasses'
import type { AdminPageViewState } from './useAdminPageModel'

export function renderAdminLowerGrid(model: AdminPageViewState) {
  const { t, locale, overview, attention } = model
  return (
    <section className={ADM.lowerGrid}>
      <article className={ADM.reportPanel}>
        <header>
          <h2>{t('Cần lưu ý', 'Needs attention')}</h2>
          <p>{t('Công việc quá hạn hoặc có sự cố', 'Overdue work or operational exceptions')}</p>
        </header>
        <ul className={ADM.attentionList}>
          {attention.map((item) => (
            <li key={item.id}>
              <div className={ADM.attentionItem}>
                <span>
                  {item.reason === 'overdue'
                    ? t('Quá hạn', 'Overdue')
                    : item.reason === 'exception'
                      ? t('Sự cố', 'Exception')
                      : item.reason === 'urgent'
                        ? t('Khẩn cấp', 'Urgent')
                        : t('Chưa đọc', 'Unread')}
                </span>
                <strong>{item.title}</strong>
                <small>{item.customerName}</small>
                <time dateTime={item.at}>{dateTime(item.at, locale)}</time>
              </div>
            </li>
          ))}
          {!attention.length && (
            <li className={ADM.emptyAttention}>
              {t('Không có việc cần chú ý.', 'Nothing needs attention right now.')}
            </li>
          )}
        </ul>
      </article>
      <article className={ADM.reportPanel}>
        <header>
          <h2>{t('Hoạt động gần đây', 'Recent activity')}</h2>
          <p>{t('Cập nhật theo dữ liệu vận hành thực tế', 'Updates from live operational data')}</p>
        </header>
        {overview.activity.length ? (
          <ol className={ADM.timeline}>
            {overview.activity.slice(0, 8).map((event) => {
              const href =
                event.entity === 'order'
                  ? `/orders?id=${encodeURIComponent(event.entityId)}`
                  : event.entity === 'ticket'
                    ? `/care?id=${encodeURIComponent(event.entityId)}`
                    : event.entity === 'shipment'
                      ? `/logistics?id=${encodeURIComponent(event.entityId)}`
                      : `/customers?id=${encodeURIComponent(event.entityId)}`
              return (
                <li key={event.id}>
                  <Link to={href}>
                    <span className={ADM.timelineDot} />
                    <div>
                      <strong>{event.description}</strong>
                      <time dateTime={event.createdAt}>{dateTime(event.createdAt, locale)}</time>
                    </div>
                  </Link>
                </li>
              )
            })}
          </ol>
        ) : (
          <p className={ADM.emptyAttention}>
            {t('Chưa có hoạt động gần đây.', 'No recent activity available.')}
          </p>
        )}
      </article>
    </section>
  )
}
