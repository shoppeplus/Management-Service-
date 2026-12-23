import type { FormEvent } from 'react'
import type { Dispatch, SetStateAction } from 'react'
import { priorityNames } from './plan-display'
import type { AvailableJobView, PlanPeriodType, PlanReportView, Translate } from './plan-ui-types'
import { LP } from './classes'

export function PlanEditor({
  editingPlan,
  periodType,
  title,
  note,
  parentPlanId,
  parentPlans,
  taskChoices,
  jobDueDates,
  periodStart,
  periodEnd,
  saving,
  setTitle,
  setNote,
  setParentPlanId,
  setJobSelected,
  setJobDueDates,
  onCancel,
  onSubmit,
  t,
}: {
  editingPlan: PlanReportView | null
  periodType: PlanPeriodType
  title: string
  note: string
  parentPlanId: string
  parentPlans: { id: string; title: string }[]
  taskChoices: AvailableJobView[]
  jobDueDates: Record<string, string>
  periodStart: string
  periodEnd: string
  saving: boolean
  setTitle: (value: string) => void
  setNote: (value: string) => void
  setParentPlanId: (value: string) => void
  setJobSelected: (job: AvailableJobView, selected: boolean) => void
  setJobDueDates: Dispatch<SetStateAction<Record<string, string>>>
  onCancel: () => void
  onSubmit: (event: FormEvent<HTMLFormElement>) => void
  t: Translate
}) {
  return (
    <form className={LP.editor} onSubmit={onSubmit}>
      <div className={LP.editorHeading}>
        <div>
          <span className={LP.eyebrow}>
            {editingPlan ? t('CHỈNH SỬA', 'EDITING') : t('KẾ HOẠCH MỚI', 'NEW PLAN')}
          </span>
          <h2>
            {periodType === 'week'
              ? t('Kế hoạch tuần', 'Weekly plan')
              : t('Kế hoạch tháng', 'Monthly plan')}
          </h2>
        </div>
        <button type="button" className={LP.textBtn} onClick={onCancel}>
          {t('Đóng', 'Close')}
        </button>
      </div>
      <div className={LP.editorGrid}>
        <label>
          <span>{t('Mục tiêu / tên kế hoạch', 'Plan objective / title')}</span>
          <input
            required
            minLength={2}
            maxLength={160}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
          />
        </label>
        {periodType === 'week' && (
          <label>
            <span>{t('Kế hoạch tháng liên quan', 'Related monthly plan')}</span>
            <select value={parentPlanId} onChange={(event) => setParentPlanId(event.target.value)}>
              <option value="">{t('Không liên kết', 'No parent plan')}</option>
              {parentPlans.map((plan) => (
                <option key={plan.id} value={plan.id}>
                  {plan.title}
                </option>
              ))}
            </select>
          </label>
        )}
        <label className={LP.editorNotes}>
          <span>{t('Nội dung / ghi chú', 'Plan details / notes')}</span>
          <textarea
            rows={3}
            maxLength={2000}
            value={note}
            onChange={(event) => setNote(event.target.value)}
          />
        </label>
      </div>
      {periodType === 'week' && (
        <fieldset className={LP.jobPicker}>
          <legend>{t('Công việc được giao trong tuần', 'Jobs assigned for this week')}</legend>
          {taskChoices.length ? (
            <div className={LP.jobList}>
              {taskChoices.map((job) => {
                const checked = Object.hasOwn(jobDueDates, job.id)
                return (
                  <div className={LP.jobOption} key={job.id}>
                    <label className={LP.jobChoice}>
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(event) => setJobSelected(job, event.target.checked)}
                      />
                      <span>
                        <strong>{job.title}</strong>
                        <small>
                          {job.assigneeName}
                          {job.category ? ` · ${job.category}` : ''}
                          {job.priority
                            ? ` · ${t(priorityNames[job.priority][0], priorityNames[job.priority][1])}`
                            : ''}
                        </small>
                      </span>
                    </label>
                    {checked && (
                      <label className={LP.dueDate}>
                        <span>{t('Hạn', 'Due')}</span>
                        <input
                          type="date"
                          min={periodStart}
                          max={periodEnd}
                          value={jobDueDates[job.id]}
                          onChange={(event) =>
                            setJobDueDates((current) => ({
                              ...current,
                              [job.id]: event.target.value,
                            }))
                          }
                          required
                        />
                      </label>
                    )}
                  </div>
                )
              })}
            </div>
          ) : (
            <p className={LP.emptyHint}>
              {t(
                'Chưa có công việc chưa gắn kế hoạch. Hãy tạo và giao việc trong mục Công việc.',
                'There are no unplanned jobs. Create and assign jobs in Team & Jobs.',
              )}
            </p>
          )}
        </fieldset>
      )}
      <div className={LP.editorActions}>
        <button type="button" className={LP.btnSecondary} onClick={onCancel}>
          {t('Hủy', 'Cancel')}
        </button>
        <button type="submit" className={LP.btnPrimary} disabled={saving}>
          {saving ? t('Đang lưu…', 'Saving…') : t('Lưu kế hoạch', 'Save plan')}
        </button>
      </div>
    </form>
  )
}
