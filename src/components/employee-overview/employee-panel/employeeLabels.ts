export const statusLabels: Record<string, [string, string]> = {
  pending: ['Chờ xử lý', 'Pending'],
  in_progress: ['Đang thực hiện', 'In progress'],
  completed: ['Hoàn thành', 'Completed'],
  failed: ['Thất bại', 'Failed'],
}

export function displayDate(value: string, locale: string) {
  return new Date(`${value}T12:00:00`).toLocaleDateString(locale === 'vi' ? 'vi-VN' : 'en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

export function roleLabel(role: string, t: (vi: string, en: string) => string) {
  if (role === 'manager') return t('Leader', 'Leader')
  if (role === 'owner' || role === 'admin') return t('Admin', 'Admin')
  return t('Nhân viên', 'Employee')
}
