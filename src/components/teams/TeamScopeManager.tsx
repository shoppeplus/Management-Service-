import { useCallback, useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { AlertTriangle, CheckCircle2, RefreshCw } from 'lucide-react'
import { useI18n } from '../../i18n'
import { PRODUCT_CATEGORY_TREE } from '../../lib/productCategories'
import type {
  ProductScopeEntry,
  TeamAssignment,
  TeamScopeService,
  HierarchyTier,
} from '../../types/teamJobs'
import { CategoryScopeCard } from './CategoryScopeCard'
import { TeamAssignmentCard } from './TeamAssignmentCard'
import { TeamScopeSummaryBar } from './TeamScopeSummaryBar'
import { TS } from './classes'

export interface TeamScopeUserOption {
  id: string
  name: string
  email: string | null
  role: string
  active: boolean
}

export default function TeamScopeManager({
  users,
  service: teamJobsService,
  hierarchyTierForRole,
  onChanged,
  refreshKey = 0,
  embedded = false,
}: {
  service: TeamScopeService
  hierarchyTierForRole: (role: string) => HierarchyTier
  users: TeamScopeUserOption[]
  onChanged?: () => void | Promise<void>
  refreshKey?: number
  embedded?: boolean
}) {
  const { t } = useI18n()
  const [assignments, setAssignments] = useState<TeamAssignment[]>([])
  const [allScopes, setAllScopes] = useState<ProductScopeEntry[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const [memberId, setMemberId] = useState('')
  const [leaderId, setLeaderId] = useState('')
  const [scopeUserId, setScopeUserId] = useState('')
  const [selectedCategories, setSelectedCategories] = useState<string[]>([])

  const loadData = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [loadedAssignments, loadedScopes] = await Promise.all([
        teamJobsService.listAssignments(),
        teamJobsService.listScopes(),
      ])
      setAssignments(loadedAssignments)
      setAllScopes(loadedScopes)
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : t(
              'Không thể tải phân công nhóm và ngành hàng.',
              'Unable to load team & category scopes.',
            ),
      )
    } finally {
      setLoading(false)
    }
  }, [teamJobsService, t])

  useEffect(() => {
    void loadData()
  }, [loadData, refreshKey])

  const f1Leaders = useMemo(
    () => users.filter((u) => u.active && hierarchyTierForRole(u.role) === 'F1'),
    [hierarchyTierForRole, users],
  )
  const f2Members = useMemo(
    () => users.filter((u) => u.active && hierarchyTierForRole(u.role) === 'F2'),
    [hierarchyTierForRole, users],
  )
  const scopeTargets = useMemo(
    () => users.filter((u) => u.active && hierarchyTierForRole(u.role) !== 'F0'),
    [hierarchyTierForRole, users],
  )

  const scopesByUser = useMemo(() => {
    const map = new Map<string, string[]>()
    for (const entry of allScopes) {
      const list = map.get(entry.userId) ?? []
      list.push(entry.category)
      map.set(entry.userId, list)
    }
    return map
  }, [allScopes])

  const handleScopeUserChange = (nextUserId: string) => {
    setScopeUserId(nextUserId)
    setSelectedCategories(nextUserId ? (scopesByUser.get(nextUserId) ?? []) : [])
  }

  const toggleCategory = (categoryName: string) => {
    if (!scopeUserId) return
    setSelectedCategories((prev) =>
      prev.some((item) => item.toLowerCase() === categoryName.toLowerCase())
        ? prev.filter((item) => item.toLowerCase() !== categoryName.toLowerCase())
        : [...prev, categoryName],
    )
  }

  const handleSelectAllCategories = (all: boolean) => {
    if (!scopeUserId) return
    setSelectedCategories(all ? PRODUCT_CATEGORY_TREE.map((cat) => cat.name) : [])
  }

  const assignedActiveMemberCount = useMemo(() => {
    const activeF2Ids = new Set(f2Members.map((u) => u.id))
    return assignments.filter((item) => item.userActive && activeF2Ids.has(item.userId)).length
  }, [assignments, f2Members])

  const scopedUserCount = useMemo(
    () => scopeTargets.filter((user) => (scopesByUser.get(user.id)?.length ?? 0) > 0).length,
    [scopeTargets, scopesByUser],
  )

  const handleAssignMember = async (event: FormEvent) => {
    event.preventDefault()
    setError('')
    setNotice('')
    try {
      await teamJobsService.assignMember({ userId: memberId, leaderId })
      setMemberId('')
      setLeaderId('')
      setNotice(t('Đã gán nhân viên F2 vào nhóm Leader F1.', 'Member assigned to F1 Leader.'))
      await loadData()
      await onChanged?.()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t('Không thể gán nhóm.', 'Failed.'))
    }
  }

  const handleUnassign = async (targetUserId: string) => {
    setError('')
    setNotice('')
    try {
      await teamJobsService.unassignMember(targetUserId)
      setNotice(t('Đã gỡ nhân viên khỏi nhóm.', 'Member unassigned.'))
      await loadData()
      await onChanged?.()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t('Không thể gỡ phân công.', 'Failed.'))
    }
  }

  const handleSaveScopes = async (event: FormEvent) => {
    event.preventDefault()
    setError('')
    setNotice('')
    try {
      await teamJobsService.setUserScopes(scopeUserId, selectedCategories)
      setNotice(t('Đã cập nhật phạm vi ngành hàng.', 'Product category scopes updated.'))
      await loadData()
      await onChanged?.()
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : t('Không thể lưu phạm vi ngành hàng.', 'Failed.'),
      )
    }
  }

  return (
    <section
      className={`${TS.manager} ${embedded ? '' : 'mt-6'} space-y-4`}
      aria-label={t('Phân nhóm & Ngành hàng', 'Team & Category Scopes')}
    >
      {!embedded && (
        <div className={TS.header}>
          <div>
            <h2>
              {t(
                'Phân nhóm F1 – F2 & Phạm vi ngành hàng',
                'F1 – F2 Team & Product Category Scopes',
              )}
            </h2>
            <p>
              {t(
                'Gán mỗi Member (F2) vào 1 Leader (F1) và chọn ngành hàng trong cây danh mục cho từng tài khoản.',
                'Assign each Member (F2) to one Leader (F1) and select allowed product categories.',
              )}
            </p>
          </div>
          <button
            type="button"
            disabled={loading}
            onClick={() => void loadData()}
            className={TS.reload}
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} aria-hidden="true" />
            {t('Tải lại', 'Reload')}
          </button>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-red-300 bg-red-50 p-3 text-xs text-red-800"
        >
          <AlertTriangle size={15} className="shrink-0 mt-0.5" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-lg border border-emerald-300 bg-emerald-50 p-3 text-xs text-emerald-800"
        >
          <CheckCircle2 size={15} aria-hidden="true" />
          <span>{notice}</span>
        </div>
      )}

      <TeamScopeSummaryBar
        leaderCount={f1Leaders.length}
        memberCount={f2Members.length}
        assignedCount={assignedActiveMemberCount}
        scopedUserCount={scopedUserCount}
        totalScopeTargets={scopeTargets.length}
      />

      <div className={TS.grid}>
        <TeamAssignmentCard
          assignments={assignments}
          f1Leaders={f1Leaders}
          f2Members={f2Members}
          assignedActiveCount={assignedActiveMemberCount}
          memberId={memberId}
          leaderId={leaderId}
          loading={loading}
          onMemberChange={setMemberId}
          onLeaderChange={setLeaderId}
          onSubmit={handleAssignMember}
          onUnassign={handleUnassign}
        />
        <CategoryScopeCard
          scopeTargets={scopeTargets}
          scopesByUser={scopesByUser}
          scopeUserId={scopeUserId}
          selectedCategories={selectedCategories}
          loading={loading}
          hierarchyTierForRole={hierarchyTierForRole}
          onSelectUser={handleScopeUserChange}
          onToggleCategory={toggleCategory}
          onSelectAllCategories={handleSelectAllCategories}
          onSubmit={handleSaveScopes}
        />
      </div>
    </section>
  )
}
