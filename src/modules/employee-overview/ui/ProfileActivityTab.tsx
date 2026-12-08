import { Clock3 } from 'lucide-react'
import type { ProfileData, Translate } from './profile-types'
import { activityLabel, formatDate } from './profile-display'

export function ProfileActivityTab({
  data,
  locale,
  t,
}: {
  data: ProfileData
  locale: string
  t: Translate
}) {
  return (
    <section className="employee-profile-card employee-profile-activity">
      <div className="employee-profile-section-heading">
        <div>
          <span className="employee-profile-section-icon">
            <Clock3 size={16} />
          </span>
          <h2>{t('Lịch sử hoạt động', 'Activity history')}</h2>
        </div>
        <span className="employee-profile-count">
          {data.activities.length} {t('sự kiện gần nhất', 'recent events')}
        </span>
      </div>
      <p className="employee-profile-hint">
        {t(
          'Lịch sử gồm đăng nhập, thao tác có nhật ký hệ thống và thay đổi quản trị trực tiếp vào tài khoản này.',
          'History includes sign-ins, audited system actions, and administrative changes made to this account.',
        )}
      </p>
      {data.activities.length ? (
        <ol className="employee-profile-timeline">
          {data.activities.map((activity) => (
            <li
              key={activity.id}
              className={activity.kind === 'login' && !activity.succeeded ? 'is-failed' : ''}
            >
              <span className="employee-profile-timeline-dot" />
              <div className="employee-profile-timeline-body">
                <div className="employee-profile-timeline-heading">
                  <strong>{activityLabel(activity.action, t)}</strong>
                  {activity.kind === 'login' && (
                    <span
                      className={`employee-profile-event-result ${activity.succeeded ? 'is-success' : 'is-failure'}`}
                    >
                      {activity.succeeded ? t('Thành công', 'Success') : t('Thất bại', 'Failed')}
                    </span>
                  )}
                </div>
                <p>
                  {activity.description ||
                    (activity.performedByTarget
                      ? t('Thực hiện bởi nhân viên này.', 'Performed by this employee.')
                      : t(
                          `Thực hiện bởi ${activity.actorName || 'người quản trị'}.`,
                          `Performed by ${activity.actorName || 'an administrator'}.`,
                        ))}
                  {activity.entityId && (
                    <span className="employee-profile-event-id">
                      {t('Mã liên quan', 'Related ID')}: {activity.entityId}
                    </span>
                  )}
                </p>
                <time dateTime={activity.createdAt}>
                  {formatDate(activity.createdAt, locale, true)}
                </time>
              </div>
            </li>
          ))}
        </ol>
      ) : (
        <div className="employee-profile-empty">
          <Clock3 size={23} />
          <strong>{t('Chưa có lịch sử hoạt động', 'No activity history')}</strong>
          <span>
            {t(
              'Các sự kiện được ghi nhận sẽ hiển thị tại đây.',
              'Recorded activity will appear here.',
            )}
          </span>
        </div>
      )}
    </section>
  )
}
