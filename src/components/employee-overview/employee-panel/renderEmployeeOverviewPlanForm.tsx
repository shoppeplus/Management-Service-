import { ClipboardList } from 'lucide-react'

import type { EmployeeOverviewPanelViewState } from './useEmployeeOverviewPanelModel'
import { EO } from '../classes'

export function renderEmployeeOverviewPlanForm(model: EmployeeOverviewPanelViewState) {
  const {
    t,
    periodType,
    availableJobs,
    saving,
    planTitle,
    setPlanTitle,
    planNote,
    setPlanNote,
    parentPlanId,
    setParentPlanId,
    selectedJobIds,
    setSelectedJobIds,
    monthParentPlans,
    createPlan,
  } = model
  return (
    <form onSubmit={(event) => void createPlan(event)} className={EO.planForm}>
      <h3 className={EO.sectionTitle}>
        <ClipboardList size={16} />
        {periodType === 'week'
          ? t('Lập kế hoạch tuần', 'Create weekly plan')
          : t('Lập kế hoạch tháng', 'Create monthly plan')}
      </h3>
      <div className="grid grid-cols-2 gap-3 max-[620px]:grid-cols-1">
        <input
          required
          minLength={2}
          maxLength={160}
          value={planTitle}
          onChange={(event) => setPlanTitle(event.target.value)}
          placeholder={t('Mục tiêu / tên kế hoạch', 'Plan title / objective')}
          className={EO.field}
        />
        {periodType === 'week' && (
          <select
            value={parentPlanId}
            onChange={(event) => setParentPlanId(event.target.value)}
            className={EO.field}
          >
            <option value="">
              {t('Kế hoạch tháng liên quan (tùy chọn)', 'Related monthly plan (optional)')}
            </option>
            {monthParentPlans.map((plan) => (
              <option key={plan.id} value={plan.id}>
                {plan.title}
              </option>
            ))}
          </select>
        )}
      </div>
      <textarea
        rows={2}
        maxLength={2000}
        value={planNote}
        onChange={(event) => setPlanNote(event.target.value)}
        placeholder={t('Mô tả mục tiêu hoặc ghi chú kế hoạch', 'Objective details or plan notes')}
        className={EO.field}
      />
      {periodType === 'week' && (
        <label className={EO.jobPicker}>
          <span>
            {t(
              'Gắn các công việc đã giao vào kế hoạch tuần',
              'Link existing jobs to this weekly plan',
            )}
          </span>
          <select
            multiple
            value={selectedJobIds}
            onChange={(event) =>
              setSelectedJobIds(
                Array.from(event.currentTarget.selectedOptions, (option) => option.value),
              )
            }
            className={`${EO.field} min-h-[110px]`}
          >
            {availableJobs.map((job) => (
              <option key={job.id} value={job.id}>
                {job.title} · {job.assigneeName}
                {job.category ? ` · ${job.category}` : ''}
              </option>
            ))}
          </select>
          {!availableJobs.length && (
            <span className={EO.hint}>
              {t(
                'Không có công việc chưa gắn kế hoạch trong nhóm.',
                'No unplanned jobs are available in this team.',
              )}
            </span>
          )}
        </label>
      )}
      <button type="submit" disabled={saving} className={EO.submitBtn}>
        {saving ? t('Đang lưu…', 'Saving…') : t('Lưu kế hoạch', 'Save plan')}
      </button>
    </form>
  )
}
