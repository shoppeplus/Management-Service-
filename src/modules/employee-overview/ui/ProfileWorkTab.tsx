import { BriefcaseBusiness } from 'lucide-react'
import type { ProfileData, Translate } from './profile-types'
import { formatDate } from './profile-display'
import { jobStatusLabels } from './profile-display'
import { EO, EO_STATUS_TONES } from '../../../components/employee-overview/classes'
import { PROF, WORK_MARKER_TONES } from './profileClasses'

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
    <section className={PROF.card}>
      <div className={PROF.sectionHeading}>
        <div>
          <span className={PROF.sectionIcon}>
            <BriefcaseBusiness size={16} />
          </span>
          <h2>{t('Công việc được giao', 'Assigned work')}</h2>
        </div>
        <span className={PROF.count}>
          {data.detail.tasks.length} {t('công việc', 'jobs')}
        </span>
      </div>
      <p className={PROF.hint}>
        {t(
          'Bao gồm công việc được giao trên toàn hệ thống, không giới hạn ở kế hoạch tuần hoặc tháng.',
          'Includes work assigned across the system, not only weekly or monthly plans.',
        )}
      </p>
      {data.detail.tasks.length ? (
        <div className={PROF.workList}>
          {data.detail.tasks.map((task) => (
            <article key={task.jobId} className={PROF.workItem}>
              <span
                className={`${PROF.workMarker} ${WORK_MARKER_TONES[task.status] ?? 'bg-[#f4f3ff] text-[#6558cb]'}`}
              >
                <BriefcaseBusiness size={15} />
              </span>
              <div className={PROF.workMain}>
                <h3>{task.jobTitle}</h3>
                <p>{task.description || t('Không có mô tả công việc.', 'No job description.')}</p>
                <div className={PROF.workMeta}>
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
              <span
                className={`${EO.statusBadge} ${EO_STATUS_TONES[task.status] ?? 'bg-[#f1f5f9] text-[#475569]'} max-[620px]:col-start-2 max-[620px]:justify-self-start`}
              >
                {t(jobStatusLabels[task.status][0], jobStatusLabels[task.status][1])}
              </span>
              <time dateTime={task.updatedAt}>{formatDate(task.updatedAt, locale, true)}</time>
            </article>
          ))}
        </div>
      ) : (
        <div className={PROF.empty}>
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
