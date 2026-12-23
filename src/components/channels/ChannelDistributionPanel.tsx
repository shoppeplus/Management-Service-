import { useMemo, useState } from 'react'
import { useI18n } from '../../i18n'
import type {
  AdminDistributionChannel,
  ChannelDistributionSnapshot,
  LeadDistributionChannel,
  LeadDistributionSnapshot,
} from '../../services/channelDistribution'
import { channelDistributionService } from '../../services/channelDistribution'
import AdminChannelCards from './AdminChannelCards'
import BulkAssignmentBar from './BulkAssignmentBar'
import ChannelAssignmentDrawer from './ChannelAssignmentDrawer'
import ChannelDistributionFilters, {
  type AssignmentFilter,
  type DistributionView,
  type OwnerFilter,
  type PlatformFilter,
} from './ChannelDistributionFilters'
import ChannelDistributionPagination from './ChannelDistributionPagination'
import ChannelDistributionSummary from './ChannelDistributionSummary'
import ChannelDistributionTable from './ChannelDistributionTable'
import LeadChannelCards from './LeadChannelCards'
import type { ChannelDraft } from './channelDistributionTypes'
import { useChannelDistribution } from './useChannelDistribution'
import type { DistributionApi } from './useChannelDistribution'
import { CH } from './classes'

interface Props {
  mode: 'demo' | 'live'
  service?: DistributionApi
  refreshKey?: string
}

const isManagerSnapshot = (
  snapshot: ChannelDistributionSnapshot,
): snapshot is LeadDistributionSnapshot => snapshot.role === 'manager'

export default function ChannelDistributionPanel({
  mode,
  service = channelDistributionService,
  refreshKey = '',
}: Props) {
  const { t } = useI18n()
  const distribution = useChannelDistribution(mode, service, refreshKey)
  const {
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
    retryFailed,
  } = distribution
  const [search, setSearch] = useState('')
  const [platform, setPlatform] = useState<PlatformFilter>('all')
  const [assignment, setAssignment] = useState<AssignmentFilter>('all')
  const [owner, setOwner] = useState<OwnerFilter>('all')
  const [view, setView] = useState<DistributionView>('table')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  const [selectedIds, setSelectedIds] = useState<string[]>([])

  // Reset before the new rows become interactive. A passive effect can erase the first click.
  const scope = { snapshot, search, platform, assignment, owner, view }
  const [previousScope, setPreviousScope] = useState(scope)
  const filtersChanged =
    previousScope.search !== search ||
    previousScope.platform !== platform ||
    previousScope.assignment !== assignment ||
    previousScope.owner !== owner ||
    previousScope.view !== view
  if (filtersChanged || previousScope.snapshot !== snapshot) {
    setPreviousScope(scope)
    setSelectedIds([])
    if (filtersChanged) setPage(1)
  }

  const people = useMemo(() => {
    if (!snapshot) return []
    return snapshot.role === 'admin' ? snapshot.leaders : snapshot.salesOptions
  }, [snapshot])
  const filteredConnections = useMemo(() => {
    if (!snapshot) return []
    const query = search.trim().toLocaleLowerCase()
    return snapshot.connections.filter((connection) => {
      const currentOwners =
        'leaderIds' in connection
          ? (channelDrafts[connection.id]?.leaderIds ?? connection.leaderIds)
          : (saleDrafts[connection.id] ?? connection.saleIds)
      const categories =
        'leaderIds' in connection
          ? (channelDrafts[connection.id]?.categories ?? connection.categories)
          : connection.categories
      const configured =
        'leaderIds' in connection
          ? currentOwners.length > 0 && categories.length > 0
          : currentOwners.length > 0
      return (
        connection.accountName.toLocaleLowerCase().includes(query) &&
        (platform === 'all' || connection.channel === platform) &&
        (assignment === 'all' || (assignment === 'configured' ? configured : !configured)) &&
        (owner === 'all' ||
          (owner === 'unassigned' ? currentOwners.length === 0 : currentOwners.includes(owner)))
      )
    })
  }, [snapshot, search, platform, assignment, owner, channelDrafts, saleDrafts])

  const pageCount = Math.max(1, Math.ceil(filteredConnections.length / pageSize))
  const visibleConnections = filteredConnections.slice((page - 1) * pageSize, page * pageSize)
  const visibleAdminConnections = visibleConnections.filter(
    (connection): connection is AdminDistributionChannel => 'leaderIds' in connection,
  )
  const visibleLeadConnections = visibleConnections.filter(
    (connection): connection is LeadDistributionChannel => 'saleIds' in connection,
  )
  const hasFilters =
    Boolean(search) || platform !== 'all' || assignment !== 'all' || owner !== 'all'
  const currentConnection = snapshot?.connections.find((item) => item.id === connectionId)
  const adminConnection =
    snapshot?.role === 'admin'
      ? snapshot.connections.find((item) => item.id === connectionId)
      : undefined
  const leadConnection =
    snapshot && isManagerSnapshot(snapshot)
      ? snapshot.connections.find((item) => item.id === connectionId)
      : undefined
  const resetFilters = () => {
    setSearch('')
    setPlatform('all')
    setAssignment('all')
    setOwner('all')
  }
  const toggleSelected = (id: string, selected: boolean) => {
    setSelectedIds((current) =>
      selected ? [...new Set([...current, id])] : current.filter((value) => value !== id),
    )
  }
  const togglePageSelection = (selected: boolean) => {
    const pageIds = visibleConnections.map((connection) => connection.id)
    setSelectedIds((current) =>
      selected
        ? [...new Set([...current, ...pageIds])]
        : current.filter((id) => !pageIds.includes(id)),
    )
  }
  const currentAdminDraft = adminConnection ? (channelDrafts[adminConnection.id] ?? null) : null
  const currentSaleDraft = leadConnection ? (saleDrafts[leadConnection.id] ?? null) : null

  if (mode !== 'live') return null

  return (
    <section className={CH.panel} aria-label={t('Quản lý kênh', 'Channel management')}>
      {snapshot && <ChannelDistributionSummary snapshot={snapshot} />}
      {error && (
        <div className={CH.errorBanner} role="alert">
          <span>{error}</span>
          <button
            type="button"
            disabled={!!busy || loading}
            onClick={() => void (retryFailed ?? loadSnapshot)()}
          >
            {retryFailed
              ? t('Thử lại các kênh lỗi', 'Retry failed channels')
              : snapshot
                ? t('Tải lại danh sách', 'Reload channels')
                : t('Thử lại', 'Retry')}
          </button>
        </div>
      )}
      {notice && (
        <p className={CH.notice} role="status">
          {notice}
        </p>
      )}
      {snapshot && !loading && (
        <>
          <ChannelDistributionFilters
            connections={snapshot.connections}
            people={people}
            isManager={snapshot.role === 'manager'}
            search={search}
            platform={platform}
            assignment={assignment}
            owner={owner}
            view={view}
            onSearch={setSearch}
            onPlatform={setPlatform}
            onAssignment={setAssignment}
            onOwner={setOwner}
            onView={setView}
          />
          {snapshot.role === 'admin' && (
            <BulkAssignmentBar
              key={JSON.stringify(selectedIds)}
              selectedCount={selectedIds.length}
              connections={snapshot.connections.filter((row) => selectedIds.includes(row.id))}
              categories={snapshot.categories}
              leads={snapshot.leaders}
              busy={busy === 'bulk'}
              onClear={() => setSelectedIds([])}
              onApply={async (categories, leadIds, strategy) => {
                await bulkAssign(selectedIds, categories, leadIds, strategy)
                setSelectedIds([])
              }}
            />
          )}
          {filteredConnections.length === 0 ? (
            <div className={CH.emptyState}>
              <h3>
                {hasFilters
                  ? t('Không tìm thấy kênh phù hợp', 'No matching channels')
                  : snapshot.role === 'admin'
                    ? t('Chưa có kênh kết nối', 'No connected channels')
                    : t('Chưa có kênh được phân bổ', 'No channels assigned')}
              </h3>
              <p>
                {hasFilters
                  ? t(
                      'Thử đổi từ khóa hoặc bộ lọc để xem thêm kênh.',
                      'Try another search or filter to see more channels.',
                    )
                  : snapshot.role === 'admin'
                    ? t(
                        'Kết nối một kênh để bắt đầu cấu hình phân công.',
                        'Connect a channel to start assigning it.',
                      )
                    : t(
                        'Kênh sẽ xuất hiện tại đây sau khi Admin phân công cho bạn.',
                        'Channels will appear here after an Admin assigns them to you.',
                      )}
              </p>
              {hasFilters && (
                <button type="button" className={CH.textBtn} onClick={resetFilters}>
                  {t('Xóa bộ lọc', 'Clear filters')}
                </button>
              )}
            </div>
          ) : view === 'table' ? (
            <ChannelDistributionTable
              snapshot={snapshot}
              connections={visibleConnections}
              selectedIds={selectedIds}
              onToggle={toggleSelected}
              onTogglePage={togglePageSelection}
              onEdit={openConnection}
            />
          ) : snapshot.role === 'admin' ? (
            <AdminChannelCards
              connections={visibleAdminConnections}
              leaders={snapshot.leaders}
              hasFilters={hasFilters}
              onClearFilters={resetFilters}
              onEdit={openConnection}
            />
          ) : (
            <LeadChannelCards
              snapshot={snapshot}
              connections={visibleLeadConnections}
              hasFilters={hasFilters}
              onClearFilters={resetFilters}
              onEdit={openConnection}
            />
          )}
          {filteredConnections.length > 12 && (
            <ChannelDistributionPagination
              total={filteredConnections.length}
              page={page}
              pageSize={pageSize}
              onPage={(value) => setPage(Math.min(Math.max(1, value), pageCount))}
              onPageSize={setPageSize}
            />
          )}
        </>
      )}
      {loading && (
        <div className={CH.grid} role="status" aria-label={t('Đang tải kênh', 'Loading channels')}>
          {[1, 2, 3].map((item) => (
            <div className={CH.skeletonCard} key={item}>
              <span />
              <span />
              <span />
            </div>
          ))}
        </div>
      )}
      {!loading && !snapshot && !error && (
        <p className={CH.tableEmpty}>{t('Không có dữ liệu kênh.', 'No channel data available.')}</p>
      )}
      {snapshot && connectionId && currentConnection && (
        <ChannelAssignmentDrawer
          snapshot={snapshot}
          connectionId={connectionId}
          adminDraft={currentAdminDraft}
          saleDraft={currentSaleDraft}
          preview={previews[connectionId]}
          previewLoading={previewLoading}
          busy={busy === connectionId || busy === 'bulk'}
          success={successIds.includes(connectionId)}
          onAdminDraftChange={(draft: ChannelDraft) =>
            setChannelDrafts((current) => ({ ...current, [connectionId]: draft }))
          }
          onSaleDraftChange={(saleIds) =>
            setSaleDrafts((current) => ({ ...current, [connectionId]: saleIds }))
          }
          onReset={() => resetConnection(connectionId)}
          onSave={() => void updateAdminSettings(connectionId)}
          onDistribute={(connection) => void distribute(connection)}
          onClose={() => {
            resetConnection(connectionId)
            closeConnection()
          }}
        />
      )}
    </section>
  )
}
