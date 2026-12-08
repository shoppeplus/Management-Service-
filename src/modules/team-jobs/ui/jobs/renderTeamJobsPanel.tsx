import { Briefcase } from 'lucide-react'
import { PRODUCT_CATEGORY_TREE } from '../../../../lib/productCategories'
import type { TeamJobsPageViewState } from './useTeamJobsPageModel'

export function renderTeamJobsPanel(model: TeamJobsPageViewState) {
  const {
    t,
    tier,
    scope,
    jobTitle,
    setJobTitle,
    jobCategory,
    setJobCategory,
    jobAssigneeId,
    setJobAssigneeId,
    jobDescription,
    setJobDescription,
    jobPriority,
    setJobPriority,
    assignableJobUsers,
    handleCreateJob,
  } = model
  return (
    <form
      onSubmit={(event) => void handleCreateJob(event)}
      className="team-jobs-panel team-jobs-create-form rounded-xl border border-slate-200 bg-white p-4 space-y-3"
    >
      <h2 className="team-jobs-panel-title flex items-center gap-2 font-semibold text-slate-900">
        <Briefcase size={16} />
        {t('Tạo & đẩy công việc (Job Assignment)', 'Create & Assign Job')}
      </h2>
      <div className="grid md:grid-cols-4 gap-3">
        <input
          required
          value={jobTitle}
          onChange={(event) => setJobTitle(event.target.value)}
          placeholder={t('Tiêu đề công việc', 'Job title')}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
        />
        <select
          required
          value={jobAssigneeId}
          onChange={(event) => setJobAssigneeId(event.target.value)}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
        >
          <option value="">{t('-- Chọn người nhận việc --', '-- Select Assignee --')}</option>
          {assignableJobUsers.map((user) => (
            <option key={user.id} value={user.id}>
              {user.label}
            </option>
          ))}
        </select>
        <select
          value={jobCategory}
          onChange={(event) => setJobCategory(event.target.value)}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
        >
          <option value="">
            {t('-- Chọn ngành hàng (tùy chọn) --', '-- Select Category (optional) --')}
          </option>
          {(tier === 'F0'
            ? PRODUCT_CATEGORY_TREE.map((cat) => cat.name)
            : (scope?.categories ?? [])
          ).map((categoryName) => (
            <option key={categoryName} value={categoryName}>
              {categoryName}
            </option>
          ))}
        </select>
        <select
          value={jobPriority}
          onChange={(event) =>
            setJobPriority(event.target.value as 'low' | 'normal' | 'high' | 'urgent')
          }
          aria-label={t('Mức độ ưu tiên', 'Priority')}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
        >
          <option value="low">{t('Ưu tiên thấp', 'Low priority')}</option>
          <option value="normal">{t('Ưu tiên thường', 'Normal priority')}</option>
          <option value="high">{t('Ưu tiên cao', 'High priority')}</option>
          <option value="urgent">{t('Khẩn cấp', 'Urgent')}</option>
        </select>
      </div>
      <textarea
        rows={2}
        value={jobDescription}
        onChange={(event) => setJobDescription(event.target.value)}
        placeholder={t('Mô tả chi tiết nhiệm vụ', 'Task details')}
        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
      />
      <button
        type="submit"
        className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
      >
        {t('Giao công việc', 'Assign Job')}
      </button>
    </form>
  )
}
