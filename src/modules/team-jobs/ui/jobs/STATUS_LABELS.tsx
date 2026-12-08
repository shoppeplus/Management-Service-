import type { JobStatus } from '../../types'

export const STATUS_LABELS: Record<JobStatus, { vi: string; en: string }> = {
  pending: { vi: 'Chờ xử lý', en: 'Pending' },
  in_progress: { vi: 'Đang thực hiện', en: 'In Progress' },
  completed: { vi: 'Hoàn thành', en: 'Completed' },
  failed: { vi: 'Thất bại', en: 'Failed' },
}
