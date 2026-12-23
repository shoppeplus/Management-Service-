import { PRODUCT_CATEGORY_TREE } from '../../../../lib/productCategories'
import type { TeamJobsPageViewState } from './useTeamJobsPageModel'
import { TJ } from './classes'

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
    setCreateModalOpen,
    handleCreateJob,
  } = model
  const categoryOptions =
    tier === 'F0' ? PRODUCT_CATEGORY_TREE.map((cat) => cat.name) : (scope?.categories ?? [])

  return (
    <form onSubmit={(event) => void handleCreateJob(event)} className={TJ.modalForm}>
      <div className={TJ.modalGrid}>
        <label className={`${TJ.field} col-span-full`}>
          <span>
            {t('Tiêu đề công việc', 'Job title')} <em aria-hidden="true">*</em>
          </span>
          <input
            required
            value={jobTitle}
            onChange={(event) => setJobTitle(event.target.value)}
            placeholder={t(
              'Ví dụ: Đối soát tồn kho ngành hàng Mỹ phẩm',
              'e.g. Audit Cosmetics category inventory',
            )}
          />
        </label>

        <label className={TJ.field}>
          <span>
            {t('Người nhận việc', 'Assignee')} <em aria-hidden="true">*</em>
          </span>
          <select
            required
            value={jobAssigneeId}
            onChange={(event) => setJobAssigneeId(event.target.value)}
          >
            <option value="">{t('-- Chọn người nhận việc --', '-- Select Assignee --')}</option>
            {assignableJobUsers.map((user) => (
              <option key={user.id} value={user.id}>
                {user.label}
              </option>
            ))}
          </select>
        </label>

        <label className={TJ.field}>
          <span>{t('Ngành hàng', 'Category')}</span>
          <select value={jobCategory} onChange={(event) => setJobCategory(event.target.value)}>
            <option value="">{t('Không giới hạn ngành hàng', 'Any category')}</option>
            {categoryOptions.map((categoryName) => (
              <option key={categoryName} value={categoryName}>
                {categoryName}
              </option>
            ))}
          </select>
        </label>

        <label className={`${TJ.field} col-span-full`}>
          <span>{t('Mức độ ưu tiên', 'Priority')}</span>
          <select
            value={jobPriority}
            onChange={(event) =>
              setJobPriority(event.target.value as 'low' | 'normal' | 'high' | 'urgent')
            }
          >
            <option value="low">{t('Ưu tiên thấp', 'Low priority')}</option>
            <option value="normal">{t('Ưu tiên thường', 'Normal priority')}</option>
            <option value="high">{t('Ưu tiên cao', 'High priority')}</option>
            <option value="urgent">{t('Khẩn cấp', 'Urgent')}</option>
          </select>
        </label>

        <label className={`${TJ.field} col-span-full`}>
          <span>{t('Mô tả chi tiết nhiệm vụ', 'Task details')}</span>
          <textarea
            rows={3}
            value={jobDescription}
            onChange={(event) => setJobDescription(event.target.value)}
            placeholder={t(
              'Nhập mục tiêu cần đạt, thời hạn hoặc ghi chú phối hợp...',
              'Describe deliverables, deadline, or coordination notes...',
            )}
          />
        </label>
      </div>

      <div className={TJ.modalActions}>
        <button type="button" onClick={() => setCreateModalOpen(false)} className={TJ.btnSecondary}>
          {t('Hủy', 'Cancel')}
        </button>
        <button
          type="submit"
          disabled={!jobTitle.trim() || !jobAssigneeId}
          className={TJ.btnPrimary}
        >
          {t('Giao công việc', 'Assign Job')}
        </button>
      </div>
    </form>
  )
}
