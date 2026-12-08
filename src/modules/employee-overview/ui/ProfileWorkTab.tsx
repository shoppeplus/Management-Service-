import { BriefcaseBusiness } from 'lucide-react'
import type { ProfileData, Translate } from './profile-types'
import { formatDate } from './profile-display'
import { jobStatusLabels } from './profile-display'

export function ProfileWorkTab({
  data,
  locale,
  t,
}: {
  data: ProfileData
  locale: string
  t: Translate
}) {
  return (
    <section className="employee-profile-card employee-profile-work">
      <div className="employee-profile-section-heading">
        <div>
          <span className="employee-profile-section-icon">
            <BriefcaseBusiness size={16} />
          </span>
          <h2>{t('Công việc được giao', 'Assigned work')}</h2>
        </div>
        <span className="employee-profile-count">
          {data.detail.tasks.length} {t('công việc', 'jobs')}
        </span>
      </div>
      <p className="employee-profile-hint">
        {t(
          'Bao gồm công việc được giao trên toàn hệ thống, không giới hạn ở kế hoạch tuần hoặc tháng.',
          'Includes work assigned across the system, not only weekly or monthly plans.',
        )}
      </p>
      {data.detail.tasks.length ? (
        <div className="employee-profile-work-list">
          {data.detail.tasks.map((task) => (
            <article key={task.jobId} className="employee-profile-work-item">
              <span className={`employee-profile-work-marker is-${task.status}`}>
                <BriefcaseBusiness size={15} />
              </span>
              <div className="employee-profile-work-main">
                <h3>{task.jobTitle}</h3>
                <p>{task.description || t('Không có mô tả công việc.', 'No job description.')}</p>
                <div className="employee-profile-work-meta">
                  <span>{task.category || t('Chưa phân loại', 'Uncategorized')}</span>
                  {task.planTitle && <span>{task.planTitle}</span>}
                  {task.dueAt && (
                    <span>
                      {t('Hạn', 'Due')}: {formatDate(task.dueAt, locale)}
                    </span>
                  )}
                </div>
                {task.reportNote && <blockquote>{task.reportNote}</blockquote>}
              </div>
              <span className={`admin-employee-overview-status is-${task.status}`}>
                {t(jobStatusLabels[task.status][0], jobStatusLabels[task.status][1])}
              </span>
              <time dateTime={task.updatedAt}>{formatDate(task.updatedAt, locale, true)}</time>
            </article>
          ))}
        </div>
      ) : (
        <div className="employee-profile-empty">
          <BriefcaseBusiness size={23} />
          <strong>{t('Chưa có công việc được giao', 'No assigned work')}</strong>
          <span>
            {t(
              'Khi có công việc mới, danh sách sẽ hiển thị tại đây.',
              'New assignments will appear here.',
            )}
          </span>
        </div>
      )}
    </section>
  )
}
