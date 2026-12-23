import { CheckCircle2, Link2, Users, UsersRound, Workflow } from 'lucide-react'
import { useI18n } from '../../i18n'
import type {
  ChannelDistributionSnapshot,
  LeadDistributionSnapshot,
} from '../../services/channelDistribution'
import { CH, SUMMARY_TONES, type SummaryTone } from './classes'

const isLead = (snapshot: ChannelDistributionSnapshot): snapshot is LeadDistributionSnapshot =>
  snapshot.role === 'manager'

export default function ChannelDistributionSummary({
  snapshot,
}: {
  snapshot: ChannelDistributionSnapshot
}) {
  const { t } = useI18n()
  const items: Array<{ label: string; value: number; icon: typeof Link2; tone: SummaryTone }> =
    isLead(snapshot)
      ? [
          {
            label: t('Kênh phụ trách', 'Assigned channels'),
            value: snapshot.connections.length,
            icon: Link2,
            tone: 'violet',
          },
          {
            label: t('Hội thoại chờ phân bổ', 'Conversations awaiting assignment'),
            value: snapshot.connections.reduce((sum, item) => sum + item.unassignedOpenCount, 0),
            icon: Workflow,
            tone: 'amber',
          },
          {
            label: t('Sale trong nhóm', 'Sales in team'),
            value: snapshot.salesOptions.length,
            icon: Users,
            tone: 'blue',
          },
          {
            label: t('Kênh đã gán Sale', 'Channels with sales assigned'),
            value: snapshot.connections.filter((item) => item.saleIds.length > 0).length,
            icon: CheckCircle2,
            tone: 'green',
          },
        ]
      : (() => {
          const configured = snapshot.connections.filter(
            (item) => item.categories.length > 0 && item.leaderIds.length > 0,
          ).length
          return [
            {
              label: t('Tổng kênh kết nối', 'Connected channels'),
              value: snapshot.connections.length,
              icon: Link2,
              tone: 'violet',
            },
            {
              label: t('Đã gán đầy đủ', 'Fully assigned'),
              value: configured,
              icon: CheckCircle2,
              tone: 'green',
            },
            {
              label: t('Cần cấu hình', 'Needs configuration'),
              value: snapshot.connections.length - configured,
              icon: Workflow,
              tone: configured === snapshot.connections.length ? 'green' : 'amber',
            },
            {
              label: t('Lead F1 khả dụng', 'Available F1 leads'),
              value: snapshot.leaders.length,
              icon: UsersRound,
              tone: 'blue',
            },
          ]
        })()

  return (
    <div className={CH.summaryStrip} aria-label={t('Tổng quan kênh', 'Channel summary')}>
      {items.map(({ label, value, icon: Icon, tone }) => (
        <article className={CH.summaryItem} key={label}>
          <span className={`${CH.summaryIcon} ${SUMMARY_TONES[tone]}`}>
            <Icon size={16} aria-hidden="true" />
          </span>
          <span className={CH.summaryCopy}>
            <small>{label}</small>
            <strong>{value}</strong>
          </span>
        </article>
      ))}
    </div>
  )
}
