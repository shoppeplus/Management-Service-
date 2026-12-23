import { useI18n } from '../../i18n'
import type { AdminDistributionChannel } from '../../services/channelDistribution'
import { CH } from './classes'

export function RemovalWarning({
  connections,
  leaderIds,
  emptyCategories = false,
}: {
  connections: AdminDistributionChannel[]
  leaderIds: string[]
  emptyCategories?: boolean
}) {
  const { t } = useI18n()
  const sales = new Set<string>()
  let channels = 0,
    open = 0,
    pending = 0,
    resolved = 0,
    closed = 0
  for (const row of connections) {
    const removed = row.leaderIds.filter((id) => !leaderIds.includes(id))
    if (!removed.length) continue
    channels++
    const counted = new Set<string>()
    for (const sale of row.removalImpact?.sales ?? []) {
      if (!removed.includes(sale.leaderId) || counted.has(sale.saleId)) continue
      counted.add(sale.saleId)
      sales.add(sale.saleId)
      open += sale.open
      pending += sale.pending
      resolved += sale.resolved
      closed += sale.closed
    }
  }
  const total = open + pending + resolved + closed
  const n = connections.length
  const emptyLeads = !leaderIds.length
  return (
    <div className={CH.bulkWarning} role="alert">
      {emptyCategories || emptyLeads
        ? t(
            `Bạn sắp gỡ ${emptyCategories && emptyLeads ? 'toàn bộ danh mục và Lead' : emptyCategories ? 'toàn bộ danh mục' : 'toàn bộ Lead'} khỏi ${n} kênh đã chọn. Bạn có chắc chắn muốn tiếp tục?`,
            `Remove ${emptyCategories && emptyLeads ? 'all categories and leads' : emptyCategories ? 'all categories' : 'all leads'} from ${n} channel${n === 1 ? '' : 's'}?`,
          )
        : t(
            `Bạn sắp thay Lead trên ${channels} kênh. Tiếp tục?`,
            `Replace leads on ${channels} channel${channels === 1 ? '' : 's'}?`,
          )}
      {emptyCategories && !emptyLeads && channels > 0 && (
        <div>
          {t(
            `Lead hiện tại sẽ bị gỡ trên ${channels} kênh.`,
            `Existing leads will be removed from ${channels} channel${channels === 1 ? '' : 's'}.`,
          )}
        </div>
      )}
      {sales.size > 0 && (
        <div>
          {t(
            `Trên ${channels} kênh, ${sales.size} Sale sẽ bị gỡ khỏi phân công. ${total} hội thoại sẽ mất người phụ trách (${open} đang mở, ${pending} đang chờ, ${resolved} đã xử lý, ${closed} đã đóng).`,
            `On ${channels} channel${channels === 1 ? '' : 's'}, ${sales.size} sales rep${sales.size === 1 ? '' : 's'} will be removed. ${total} conversation${total === 1 ? '' : 's'} will lose their assignee (${open} open, ${pending} pending, ${resolved} resolved, ${closed} closed).`,
          )}
        </div>
      )}
    </div>
  )
}
