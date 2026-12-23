import { Clock3 } from 'lucide-react'
import type { ProfileData, Translate } from './profile-types'
import { activityLabel, formatDate } from './profile-display'
import { PROF } from './profileClasses'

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
    <section className={PROF.card}>
      <div className={PROF.sectionHeading}>
        <div>
          <span className={PROF.sectionIcon}>
            <Clock3 size={16} />
          </span>
          <h2>{t('Lịch sử hoạt động', 'Activity history')}</h2>
        </div>
        <span className={PROF.count}>
          {data.activities.length} {t('sự kiện gần nhất', 'recent events')}
        </span>
      </div>
      <p className={PROF.hint}>
        {t(
          'Lịch sử gồm đăng nhập, thao tác có nhật ký hệ thống và thay đổi quản trị trực tiếp vào tài khoản này.',
          'History includes sign-ins, audited system actions, and administrative changes made to this account.',
        )}
      </p>
      {data.activities.length ? (
        <ol className={PROF.timeline}>
          {data.activities.map((activity) => {
            const failed = activity.kind === 'login' && !activity.succeeded
            return (
              <li key={activity.id}>
                <span className={failed ? PROF.timelineDotFailed : PROF.timelineDot} />
                <div className={PROF.timelineBody}>
                  <div className={PROF.timelineHeading}>
                    <strong>{activityLabel(activity.action, t)}</strong>
                    {activity.kind === 'login' && (
                      <span
                        className={`${PROF.eventResult} ${activity.succeeded ? 'bg-[#ecfdf5] text-[#047857]' : 'bg-[#fef2f2] text-[#b91c1c]'}`}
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
                      <span className="text-[#8a94a5] tabular-nums wrap-anywhere">
                        {t('Mã liên quan', 'Related ID')}: {activity.entityId}
                      </span>
                    )}
                  </p>
                  <time dateTime={activity.createdAt}>
                    {formatDate(activity.createdAt, locale, true)}
                  </time>
                </div>
              </li>
            )
          })}
        </ol>
      ) : (
        <div className={PROF.empty}>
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
