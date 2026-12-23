import { Info } from 'lucide-react'
import { useI18n } from '../../../i18n'
import { PERF } from './performanceClasses'

export function PerformanceDefinitions() {
  const { t } = useI18n()
  return (
    <details className={PERF.definitions}>
      <summary>
        <Info size={14} />
        {t('Định nghĩa & phạm vi dữ liệu', 'Metric definitions & data coverage')}
      </summary>
      <ul>
        <li>
          {t(
            'Tỷ lệ hoàn thành dùng nhóm công việc được tạo trong kỳ và trạng thái hiện tại.',
            'Completion rate uses jobs created in the period and their current status.',
          )}
        </li>
        <li>
          {t(
            'Đúng hạn, trễ hạn và xu hướng dùng thời điểm chuyển trạng thái trong audit log; không suy ra thời điểm từ updatedAt.',
            'On-time, late, and trend metrics use audited status transitions; they do not infer completion time from updatedAt.',
          )}
        </li>
        <li>
          {t(
            'Công việc thiếu hạn kế hoạch không tham gia tỷ lệ đúng hạn. Lịch sử hoàn thành không có audit event không tham gia thời gian xử lý.',
            'Jobs without a plan deadline are excluded from on-time rates. Completions without an audit event are excluded from processing duration.',
          )}
        </li>
        <li>
          {t(
            'So sánh kỳ trước dùng khoảng thời gian liền trước có cùng số ngày. Mức ưu tiên không được tự suy diễn nếu metadata thiếu.',
            'Previous-period comparison uses the immediately preceding range of equal length. Priority is never inferred when metadata is missing.',
          )}
        </li>
      </ul>
    </details>
  )
}
