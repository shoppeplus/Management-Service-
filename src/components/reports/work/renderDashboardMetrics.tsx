import { AlertTriangle, Clock3, Headphones, MessageSquare, ShoppingBag, Users } from 'lucide-react'
import { Metric } from '../ReportMetric'
import { DASH } from '../../dashboardShellClasses'
import type { WorkReportViewState } from './useWorkReportModel'

export function renderDashboardMetrics(model: WorkReportViewState) {
  const {
    t,
    count,
    conversations,
    tickets,
    assignedStaff,
    activeWorkCount,
    unassigned,
    overdueConversationCount,
    overdueTicketCount,
    ordersInProgress,
    shipmentExceptions,
    eventsInPeriod,
    activity,
  } = model
  return (
    <section
      className={DASH.metrics}
      aria-label={t('Tổng quan khối lượng công việc', 'Workload overview')}
    >
      <Metric
        title={t('Hội thoại đang xử lý', 'Active conversations')}
        value={count(conversations.length)}
        detail={t(
          `${conversations.filter((conversation) => conversation.unread > 0).length} có tin chưa đọc`,
          `${conversations.filter((conversation) => conversation.unread > 0).length} with unread messages`,
        )}
        icon={MessageSquare}
        tone="purple"
      />
      <Metric
        title={t('Yêu cầu chăm sóc đang mở', 'Open care requests')}
        value={count(tickets.length)}
        detail={t(`${overdueTicketCount} quá hạn`, `${overdueTicketCount} overdue`)}
        icon={Headphones}
        tone="amber"
      />
      <Metric
        title={t('Đầu việc chưa phân công', 'Unassigned work')}
        value={count((unassigned?.conversations ?? 0) + (unassigned?.tickets ?? 0))}
        detail={t('Hội thoại + yêu cầu chăm sóc đang mở', 'Open conversations + care requests')}
        icon={ShoppingBag}
        tone="blue"
      />
      <Metric
        title={t('Đầu việc quá hạn', 'Overdue work')}
        value={count(overdueConversationCount + overdueTicketCount)}
        detail={t(
          `${overdueConversationCount} hội thoại · ${overdueTicketCount} yêu cầu`,
          `${overdueConversationCount} conversations · ${overdueTicketCount} requests`,
        )}
        icon={Clock3}
        tone="amber"
      />
      <Metric
        title={t('Đơn cần xử lý', 'Orders to process')}
        value={count(ordersInProgress.length)}
        detail={t('Nháp, xác nhận hoặc đóng gói', 'Draft, confirmed or packing')}
        icon={ShoppingBag}
        tone="blue"
      />
      <Metric
        title={t('Sự cố giao hàng', 'Delivery exceptions')}
        value={count(shipmentExceptions.length)}
        detail={t('Trạng thái vận đơn hiện tại', 'Current shipment snapshot')}
        icon={AlertTriangle}
        tone="amber"
      />
      <Metric
        title={t('Nhân viên có đầu việc', 'Staff with active work')}
        value={count(assignedStaff.length)}
        detail={t(
          `${activeWorkCount} hội thoại / yêu cầu đang mở`,
          `${activeWorkCount} active conversations / requests`,
        )}
        icon={Users}
        tone="green"
      />
      <Metric
        title={t('Hoạt động ghi nhận trong kỳ', 'Recorded activity in period')}
        value={count(eventsInPeriod.length)}
        detail={t(
          `${count(activity.length)} dòng mới nhất được hiển thị`,
          `${count(activity.length)} latest entries shown`,
        )}
        icon={Clock3}
        tone="green"
      />
    </section>
  )
}
