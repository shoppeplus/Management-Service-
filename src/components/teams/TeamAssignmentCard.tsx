import type { FormEvent } from 'react'
import { ArrowRight, Trash2, UserPlus, Users } from 'lucide-react'
import { useI18n } from '../../i18n'
import type { TeamAssignment } from '../../types/teamJobs'
import type { TeamScopeUserOption } from './TeamScopeManager'
import { TS } from './classes'

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'NV'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase()
}

export function TeamAssignmentCard({
  assignments,
  f1Leaders,
  f2Members,
  assignedActiveCount,
  memberId,
  leaderId,
  loading,
  onMemberChange,
  onLeaderChange,
  onSubmit,
  onUnassign,
}: {
  assignments: TeamAssignment[]
  f1Leaders: TeamScopeUserOption[]
  f2Members: TeamScopeUserOption[]
  assignedActiveCount: number
  memberId: string
  leaderId: string
  loading: boolean
  onMemberChange: (value: string) => void
  onLeaderChange: (value: string) => void
  onSubmit: (event: FormEvent) => Promise<void>
  onUnassign: (userId: string) => Promise<void>
}) {
  const { t } = useI18n()
  const unassignedCount = Math.max(0, f2Members.length - assignedActiveCount)

  return (
    <form onSubmit={(event) => void onSubmit(event)} className={TS.panel}>
      <div className={TS.panelHead}>
        <div className={TS.panelHeading}>
          <span className={TS.panelIcon} aria-hidden="true">
            <Users size={16} />
          </span>
          <div>
            <h3 className={TS.panelTitle}>
              {t('Gán Member (F2) vào Leader (F1)', 'Assign Member (F2) to Leader (F1)')}
            </h3>
            <p className={TS.panelDesc}>
              {t(
                'Mỗi nhân viên F2 trực thuộc một trưởng nhóm F1 để đồng bộ phạm vi dữ liệu.',
                'Each F2 member reports to one F1 leader for scoped data access.',
              )}
            </p>
          </div>
        </div>
        <span className={TS.panelBadge}>
          {assignments.length} {t('phân công', 'assigned')}
        </span>
      </div>

      <div className={TS.composer}>
        <div className={TS.composerGrid}>
          <label className={TS.field}>
            <span>{t('Nhân viên cần phân công', 'Member (F2)')}</span>
            <select
              required
              value={memberId}
              onChange={(event) => onMemberChange(event.target.value)}
              className={TS.select}
            >
              <option value="">{t('-- Chọn nhân viên F2 --', '-- Select F2 Member --')}</option>
              {f2Members.map((user) => (
                <option key={user.id} value={user.id}>
                  {user.name} ({user.email ?? user.role})
                </option>
              ))}
            </select>
          </label>
          <label className={TS.field}>
            <span>{t('Trưởng nhóm phụ trách', 'Leader (F1)')}</span>
            <select
              required
              value={leaderId}
              onChange={(event) => onLeaderChange(event.target.value)}
              className={TS.select}
            >
              <option value="">{t('-- Chọn trưởng nhóm F1 --', '-- Select F1 Leader --')}</option>
              {f1Leaders.map((user) => (
                <option key={user.id} value={user.id}>
                  {user.name} ({user.email ?? user.role})
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className={TS.composerFoot}>
          <span className={TS.composerNote}>
            {unassignedCount > 0
              ? t(
                  `Còn ${unassignedCount} nhân viên F2 chưa thuộc nhóm.`,
                  `${unassignedCount} F2 members not yet assigned.`,
                )
              : t('Tất cả nhân viên F2 đã được gán nhóm.', 'All F2 members are assigned.')}
          </span>
          <button type="submit" disabled={loading || !memberId || !leaderId} className={TS.saveBtn}>
            <UserPlus size={14} aria-hidden="true" />
            {t('Lưu phân công nhóm', 'Save assignment')}
          </button>
        </div>
      </div>

      <div className={TS.listBlock}>
        <div className={TS.subheadRow}>
          <span className={TS.subhead}>
            {t('Sơ đồ phân công hiện tại', 'Current team assignments')}
          </span>
          {unassignedCount > 0 && (
            <span className={TS.pendingPill}>
              {unassignedCount} {t('chưa gán', 'unassigned')}
            </span>
          )}
        </div>
        {assignments.length > 0 ? (
          <div className={TS.list}>
            {assignments.map((item) => (
              <div key={item.id} className={TS.assignmentRow}>
                <div className={TS.assignmentPath}>
                  <span className={TS.avatar} aria-hidden="true">
                    {initialsOf(item.userName)}
                  </span>
                  <div className={TS.chain}>
                    <span className={TS.chainItem}>
                      <strong>{item.userName}</strong>
                      <span className={TS.rolePill}>F2</span>
                    </span>
                    <ArrowRight size={13} className="text-[#94a3b8]" aria-hidden="true" />
                    <span className={TS.chainItem}>
                      <span className={TS.leaderName}>{item.leaderName}</span>
                      <span className={TS.rolePillLeader}>F1</span>
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  aria-label={t(`Gỡ ${item.userName} khỏi nhóm`, `Remove ${item.userName}`)}
                  onClick={() => void onUnassign(item.userId)}
                  className={TS.removeBtn}
                >
                  <Trash2 size={13} aria-hidden="true" />
                  {t('Gỡ', 'Remove')}
                </button>
              </div>
            ))}
          </div>
        ) : (
          <div className={TS.empty}>
            <Users size={16} aria-hidden="true" />
            <span>
              {t(
                'Chưa có thành viên F2 nào được gán vào Leader. Chọn nhân viên ở trên để bắt đầu.',
                'No F2 members assigned yet. Choose a member and leader above to get started.',
              )}
            </span>
          </div>
        )}
      </div>
    </form>
  )
}
