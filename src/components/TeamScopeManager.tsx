import { useCallback, useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { AlertTriangle, CheckCircle2, FolderKanban, RefreshCw, Trash2, Users } from 'lucide-react'
import { useI18n } from '../i18n'
import { PRODUCT_CATEGORY_TREE } from '../lib/productCategories'
import { hierarchyTierForRole } from '../modules/team-jobs/domain'
import { teamJobsService } from '../modules/team-jobs/service'
import type { ProductScopeEntry, TeamAssignment } from '../modules/team-jobs/types'

export interface TeamScopeUserOption {
  id: string
  name: string
  email: string | null
  role: string
  active: boolean
}

export default function TeamScopeManager({
  users,
  onChanged,
}: {
  users: TeamScopeUserOption[]
  onChanged?: () => void | Promise<void>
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
  }, [t])

  useEffect(() => {
    void loadData()
  }, [loadData])

  const f1Leaders = useMemo(
    () => users.filter((u) => u.active && hierarchyTierForRole(u.role) === 'F1'),
    [users],
  )
  const f2Members = useMemo(
    () => users.filter((u) => u.active && hierarchyTierForRole(u.role) === 'F2'),
    [users],
  )
  const scopeTargets = useMemo(
    () => users.filter((u) => u.active && hierarchyTierForRole(u.role) !== 'F0'),
    [users],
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
    setSelectedCategories((prev) =>
      prev.some((item) => item.toLowerCase() === categoryName.toLowerCase())
        ? prev.filter((item) => item.toLowerCase() !== categoryName.toLowerCase())
        : [...prev, categoryName],
    )
  }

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
      className="mt-6 space-y-4"
      aria-label={t('Phân nhóm & Ngành hàng', 'Team & Category Scopes')}
    >
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            {t('Phân nhóm F1 – F2 & Phạm vi ngành hàng', 'F1 – F2 Team & Product Category Scopes')}
          </h2>
          <p className="text-xs text-slate-600">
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
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
        >
          <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
          {t('Tải lại', 'Reload')}
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-red-300 bg-red-50 p-3 text-xs text-red-800"
        >
          <AlertTriangle size={15} className="shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-lg border border-emerald-300 bg-emerald-50 p-3 text-xs text-emerald-800"
        >
          <CheckCircle2 size={15} />
          <span>{notice}</span>
        </div>
      )}

      <div className="grid md:grid-cols-2 gap-4">
        <form
          onSubmit={(event) => void handleAssignMember(event)}
          className="rounded-xl border border-slate-200 bg-white p-4 space-y-3"
        >
          <h3 className="flex items-center gap-2 font-semibold text-slate-900 text-sm">
            <Users size={15} />
            {t('Gán Member (F2) vào Leader (F1)', 'Assign Member (F2) to Leader (F1)')}
          </h3>
          <select
            required
            value={memberId}
            onChange={(event) => setMemberId(event.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
          >
            <option value="">{t('-- Chọn nhân viên F2 --', '-- Select F2 Member --')}</option>
            {f2Members.map((user) => (
              <option key={user.id} value={user.id}>
                {user.name} ({user.email ?? user.role})
              </option>
            ))}
          </select>
          <select
            required
            value={leaderId}
            onChange={(event) => setLeaderId(event.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
          >
            <option value="">{t('-- Chọn trưởng nhóm F1 --', '-- Select F1 Leader --')}</option>
            {f1Leaders.map((user) => (
              <option key={user.id} value={user.id}>
                {user.name} ({user.email ?? user.role})
              </option>
            ))}
          </select>
          <button
            type="submit"
            className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-700"
          >
            {t('Lưu phân công nhóm', 'Save assignment')}
          </button>

          {assignments.length > 0 && (
            <div className="pt-2 border-t border-slate-100 space-y-1.5">
              {assignments.map((item) => (
                <div key={item.id} className="flex items-center justify-between gap-2 text-xs py-1">
                  <span>
                    <strong>{item.userName}</strong> →{' '}
                    <span className="text-indigo-700">{item.leaderName}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleUnassign(item.userId)}
                    className="inline-flex items-center gap-1 text-red-600 hover:underline"
                  >
                    <Trash2 size={12} />
                    {t('Gỡ', 'Remove')}
                  </button>
                </div>
              ))}
            </div>
          )}
        </form>

        <form
          onSubmit={(event) => void handleSaveScopes(event)}
          className="rounded-xl border border-slate-200 bg-white p-4 space-y-3"
        >
          <h3 className="flex items-center gap-2 font-semibold text-slate-900 text-sm">
            <FolderKanban size={15} />
            {t('Gán ngành hàng theo Cây danh mục', 'Assign Product Tree Categories')}
          </h3>
          <select
            required
            value={scopeUserId}
            onChange={(event) => handleScopeUserChange(event.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
          >
            <option value="">
              {t('-- Chọn tài khoản F1 hoặc F2 --', '-- Select F1 or F2 Account --')}
            </option>
            {scopeTargets.map((user) => (
              <option key={user.id} value={user.id}>
                {user.name} ({user.email ?? user.role}) · {hierarchyTierForRole(user.role)}
              </option>
            ))}
          </select>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 rounded-lg border border-slate-200 p-2.5">
            {PRODUCT_CATEGORY_TREE.map((cat) => {
              const checked = selectedCategories.some(
                (item) => item.toLowerCase() === cat.name.toLowerCase(),
              )
              return (
                <label
                  key={cat.id}
                  className="flex items-start gap-2 rounded border border-slate-200 p-2 text-xs cursor-pointer hover:bg-slate-50"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleCategory(cat.name)}
                    className="mt-0.5"
                  />
                  <span>
                    <strong className="block text-slate-900">{cat.name}</strong>
                    <span className="text-slate-500">
                      {cat.children.map((sub) => sub.name).join(' · ')}
                    </span>
                  </span>
                </label>
              )
            })}
          </div>
          <button
            type="submit"
            className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800"
          >
            {t('Lưu phạm vi ngành hàng', 'Save category scopes')}
          </button>

          {scopeTargets.length > 0 && (
            <div className="pt-2 border-t border-slate-100 space-y-1">
              {scopeTargets.map((user) => {
                const cats = scopesByUser.get(user.id) ?? []
                return (
                  <div key={user.id} className="text-xs flex items-center justify-between gap-2">
                    <span className="font-medium text-slate-800">
                      {user.name} ({hierarchyTierForRole(user.role)})
                    </span>
                    <span className="text-slate-600 text-right">
                      {cats.length ? cats.join(', ') : t('Chưa gán', 'None')}
                    </span>
                  </div>
                )
              })}
            </div>
          )}
        </form>
      </div>
    </section>
  )
}
