import { useCallback, useEffect, useState } from 'react'
import { useI18n } from '../../i18n'
import type {
  AdminDistributionChannel,
  AdminDistributionSnapshot,
  ChannelDistributionSnapshot,
  DistributionPreview,
  LeadDistributionChannel,
  LeadDistributionSnapshot,
} from '../../services/channelDistribution'
import { channelDistributionService } from '../../services/channelDistribution'
import type { BulkAssignmentStrategy, ChannelDraft } from './channelDistributionTypes'

export interface DistributionApi {
  load: () => Promise<ChannelDistributionSnapshot>
  updateConnection: (
    connectionId: string,
    categories: string[],
    leaderIds: string[],
    confirmedRemoval?: string,
  ) => Promise<ChannelDistributionSnapshot>
  preview: (connectionId: string, saleIds: string[]) => Promise<DistributionPreview>
  distribute: (connectionId: string, saleIds: string[]) => Promise<LeadDistributionChannel>
}

export const isManagerSnapshot = (
  snapshot: ChannelDistributionSnapshot,
): snapshot is LeadDistributionSnapshot => snapshot.role === 'manager'

export function useChannelDistribution(
  mode: 'demo' | 'live',
  service: DistributionApi = channelDistributionService,
  refreshKey = '',
) {
  const { t } = useI18n()
  const saveSettings = (
    connection: AdminDistributionChannel,
    categories: string[],
    leaderIds: string[],
  ) => {
    if (!connection.leaderIds.some((id) => !leaderIds.includes(id)))
      return service.updateConnection(connection.id, categories, leaderIds)
    const version = connection.removalImpact?.version
    if (!version) throw new Error(t('Hãy tải lại danh sách kênh.', 'Reload the channel list.'))
    return service.updateConnection(connection.id, categories, leaderIds, version)
  }
  const [snapshot, setSnapshot] = useState<ChannelDistributionSnapshot | null>(null)
  const [channelDrafts, setChannelDrafts] = useState<Record<string, ChannelDraft>>({})
  const [saleDrafts, setSaleDrafts] = useState<Record<string, string[]>>({})
  const [previews, setPreviews] = useState<Record<string, DistributionPreview>>({})
  const [previewLoading, setPreviewLoading] = useState(false)
  const [loading, setLoading] = useState(mode === 'live')
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [failedBulk, setFailedBulk] = useState<{
    ids: string[]
    categories: string[]
    leaderIds: string[]
    strategy: BulkAssignmentStrategy
    versions: Map<string, string | undefined>
  } | null>(null)
  const [notice, setNotice] = useState('')
  const [successIds, setSuccessIds] = useState<string[]>([])
  const [connectionId, setConnectionId] = useState<string | null>(null)

  const loadSnapshot = useCallback(async () => {
    setLoading(true)
    setFailedBulk(null)
    setNotice('')
    setError('')
    try {
      setSnapshot(await service.load())
      setChannelDrafts({})
      setSaleDrafts({})
      setPreviews({})
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : t('Không tải được phân bổ kênh.', 'Unable to load channel assignments.'),
      )
    } finally {
      setLoading(false)
    }
  }, [service, t])

  useEffect(() => {
    if (mode === 'live') void loadSnapshot()
  }, [mode, refreshKey, loadSnapshot])

  useEffect(() => {
    if (!snapshot || !isManagerSnapshot(snapshot) || !connectionId) return
    const connection = snapshot.connections.find((item) => item.id === connectionId)
    if (!connection) return
    let active = true
    const selected = saleDrafts[connection.id] ?? connection.saleIds
    if (!selected.length) {
      setPreviews((current) => ({
        ...current,
        [connection.id]: {
          sales: [],
          unassignedOpenCount: connection.unassignedOpenCount,
        },
      }))
      setPreviewLoading(false)
      return
    }
    setPreviewLoading(true)
    void service
      .preview(connection.id, selected)
      .then((preview) => {
        if (active) setPreviews((current) => ({ ...current, [connection.id]: preview }))
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(
            cause instanceof Error
              ? cause.message
              : t('Không tải được dự kiến phân bổ.', 'Unable to load distribution preview.'),
          )
        }
      })
      .finally(() => {
        if (active) setPreviewLoading(false)
      })
    return () => {
      active = false
    }
  }, [snapshot, connectionId, saleDrafts, service, t])

  const openConnection = (id: string) => {
    setConnectionId(id)
    setFailedBulk(null)
    setError('')
  }
  const closeConnection = () => setConnectionId(null)
  const resetConnection = (id: string) => {
    setChannelDrafts((current) => {
      const next = { ...current }
      delete next[id]
      return next
    })
    setSaleDrafts((current) => {
      const next = { ...current }
      delete next[id]
      return next
    })
  }

  const updateAdminSettings = async (id: string) => {
    if (!snapshot || snapshot.role !== 'admin') return
    const connection = snapshot.connections.find((item) => item.id === id)
    if (!connection) return
    const draft = channelDrafts[id] ?? {
      categories: connection.categories,
      leaderIds: connection.leaderIds,
    }
    setBusy(id)
    setError('')
    setNotice('')
    setSuccessIds((current) => current.filter((value) => value !== id))
    try {
      setSnapshot(await saveSettings(connection, draft.categories, draft.leaderIds))
      resetConnection(id)
      setSuccessIds((current) => [...current, id])
      setNotice(t('Đã lưu phân công kênh.', 'Channel assignments saved.'))
    } catch (cause) {
      // Keep the draft, but expose the error and reload button behind the drawer.
      if (connection.leaderIds.some((leader) => !draft.leaderIds.includes(leader)))
        closeConnection()
      setError(
        cause instanceof Error
          ? cause.message
          : t('Không thể lưu phân công kênh.', 'Unable to save channel assignments.'),
      )
    } finally {
      setBusy(null)
    }
  }

  const distribute = async (connection: LeadDistributionChannel) => {
    const selected = saleDrafts[connection.id] ?? connection.saleIds
    if (!selected.length) return
    setBusy(connection.id)
    setError('')
    setNotice('')
    setSuccessIds((current) => current.filter((value) => value !== connection.id))
    try {
      const updated = await service.distribute(connection.id, selected)
      setSnapshot((current) =>
        current && isManagerSnapshot(current)
          ? {
              ...current,
              connections: current.connections.map((item) =>
                item.id === connection.id ? updated : item,
              ),
            }
          : current,
      )
      resetConnection(connection.id)
      setSuccessIds((current) => [...current, connection.id])
      setNotice(t('Đã chia đều hội thoại cho Sale.', 'Conversations distributed to sales.'))
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : t('Không thể chia hội thoại cho Sale.', 'Unable to distribute conversations.'),
      )
    } finally {
      setBusy(null)
    }
  }

  const bulkAssign = async (
    ids: string[],
    categories: string[],
    leaderIds: string[],
    strategy: BulkAssignmentStrategy,
    retry?: Map<string, string | undefined>,
  ) => {
    if (busy || !snapshot || snapshot.role !== 'admin' || !ids.length) return
    setBusy('bulk')
    setError('')
    setNotice('')
    let source = snapshot
    if (retry) {
      // Re-read before retrying so append never merges against stale assignments.
      try {
        const latest = await service.load()
        setSnapshot(latest)
        if (
          latest.role !== 'admin' ||
          ids.some((id) => {
            const row = latest.connections.find((item) => item.id === id)
            return !row || (strategy === 'replace' && retry.get(id) !== row.removalImpact?.version)
          })
        ) {
          setFailedBulk(null)
          setError(
            t(
              'Danh sách kênh đã thay đổi. Hãy chọn lại.',
              'Channel list changed. Select the channels again.',
            ),
          )
          setBusy(null)
          return
        }
        source = latest
      } catch (cause) {
        setError(
          cause instanceof Error
            ? cause.message
            : t('Không tải được kênh.', 'Could not reload channels.'),
        )
        setBusy(null)
        return
      }
    }
    setFailedBulk(null)
    const failures: string[] = []
    const failedIds: string[] = []
    let updated = 0
    const targets = ids.flatMap((id) => {
      const connection = source.connections.find((item) => item.id === id)
      return connection ? [connection] : []
    })
    for (let offset = 0; offset < targets.length; offset += 4) {
      const batch = targets.slice(offset, offset + 4)
      const results = await Promise.all(
        batch.map(async (connection) => {
          const nextCategories =
            strategy === 'replace'
              ? categories
              : [...new Set([...connection.categories, ...categories])]
          const nextLeads =
            strategy === 'replace'
              ? leaderIds
              : [...new Set([...connection.leaderIds, ...leaderIds])]
          try {
            await saveSettings(connection, nextCategories, nextLeads)
            return { succeeded: true as const }
          } catch (cause) {
            return {
              id: connection.id,
              succeeded: false as const,
              name: connection.accountName,
              reason:
                cause instanceof Error ? cause.message : t('Lỗi không xác định', 'Unknown error'),
            }
          }
        }),
      )
      for (const result of results) {
        if (result.succeeded) updated += 1
        else {
          failedIds.push(result.id)
          failures.push(`${result.name}: ${result.reason}`)
        }
      }
    }
    let refreshError = ''
    try {
      setSnapshot(await service.load())
    } catch (cause) {
      refreshError =
        cause instanceof Error
          ? cause.message
          : t(
              'Không thể tải lại danh sách kênh sau khi cập nhật.',
              'Could not refresh channels after bulk update.',
            )
    }
    setNotice(
      t(
        `Đã cập nhật ${updated}/${targets.length} kênh.`,
        `Updated ${updated}/${targets.length} channel${targets.length === 1 ? '' : 's'}.`,
      ),
    )
    if (refreshError) setError(refreshError)
    if (failures.length) {
      setFailedBulk({
        ids: failedIds,
        categories,
        leaderIds,
        strategy,
        versions: new Map(targets.map((row) => [row.id, row.removalImpact?.version])),
      })
      setError(
        [
          refreshError,
          t(
            `Một số kênh chưa cập nhật được: ${failures.join('; ')}`,
            `Some channels could not be updated: ${failures.join('; ')}`,
          ),
        ]
          .filter(Boolean)
          .join(' '),
      )
    }
    setBusy(null)
  }

  return {
    snapshot,
    channelDrafts,
    setChannelDrafts,
    saleDrafts,
    setSaleDrafts,
    previews,
    previewLoading,
    loading,
    busy,
    error,
    notice,
    successIds,
    connectionId,
    loadSnapshot,
    openConnection,
    closeConnection,
    resetConnection,
    updateAdminSettings,
    distribute,
    bulkAssign,
    retryFailed: failedBulk
      ? () =>
          bulkAssign(
            failedBulk.ids,
            failedBulk.categories,
            failedBulk.leaderIds,
            failedBulk.strategy,
            failedBulk.versions,
          )
      : null,
  }
}

export type { AdminDistributionSnapshot }
