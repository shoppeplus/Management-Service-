import type { FormEvent } from 'react'
import { Check, ChevronRight, FolderKanban, Save } from 'lucide-react'
import { useI18n } from '../../i18n'
import { PRODUCT_CATEGORY_TREE } from '../../lib/productCategories'
import type { HierarchyTier } from '../../types/teamJobs'
import type { TeamScopeUserOption } from './TeamScopeManager'
import { TS } from './classes'

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'NV'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase()
}

export function CategoryScopeCard({
  scopeTargets,
  scopesByUser,
  scopeUserId,
  selectedCategories,
  loading,
  hierarchyTierForRole,
  onSelectUser,
  onToggleCategory,
  onSelectAllCategories,
  onSubmit,
}: {
  scopeTargets: TeamScopeUserOption[]
  scopesByUser: Map<string, string[]>
  scopeUserId: string
  selectedCategories: string[]
  loading: boolean
  hierarchyTierForRole: (role: string) => HierarchyTier
  onSelectUser: (userId: string) => void
  onToggleCategory: (category: string) => void
  onSelectAllCategories: (all: boolean) => void
  onSubmit: (event: FormEvent) => Promise<void>
}) {
  const { t } = useI18n()
  const activeUser = scopeTargets.find((u) => u.id === scopeUserId) ?? null
  const allSelected =
    PRODUCT_CATEGORY_TREE.length > 0 && selectedCategories.length === PRODUCT_CATEGORY_TREE.length

  return (
    <form onSubmit={(event) => void onSubmit(event)} className={TS.panel}>
      <div className={TS.panelHead}>
        <div className={TS.panelHeading}>
          <span className={TS.panelIconCategories} aria-hidden="true">
            <FolderKanban size={16} />
          </span>
          <div>
            <h3 className={TS.panelTitle}>
              {t('Gán ngành hàng theo Cây danh mục', 'Assign Product Tree Categories')}
            </h3>
            <p className={TS.panelDesc}>
              {t(
                'Giới hạn hội thoại, sản phẩm và đơn hàng hiển thị đúng theo ngành hàng được cấp.',
                'Scope visible conversations, products, and orders to assigned categories.',
              )}
            </p>
          </div>
        </div>
        <span className={TS.panelBadge}>
          {scopeUserId
            ? `${selectedCategories.length}/${PRODUCT_CATEGORY_TREE.length} ${t('ngành', 'selected')}`
            : `${scopeTargets.length} ${t('tài khoản', 'accounts')}`}
        </span>
      </div>

      <div className={TS.composer}>
        <div className={TS.selectRow}>
          <label className={TS.fieldGrow}>
            <span>{t('Tài khoản cấu hình ngành hàng', 'Account to configure')}</span>
            <select
              required
              value={scopeUserId}
              onChange={(event) => onSelectUser(event.target.value)}
              className={TS.select}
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
          </label>
          {scopeUserId && (
            <button
              type="button"
              onClick={() => onSelectAllCategories(!allSelected)}
              className={TS.toggleAll}
            >
              {allSelected ? t('Bỏ chọn hết', 'Clear all') : t('Chọn tất cả', 'Select all')}
            </button>
          )}
        </div>

        <div className={TS.categoryGrid}>
          {PRODUCT_CATEGORY_TREE.map((cat) => {
            const checked = selectedCategories.some(
              (item) => item.toLowerCase() === cat.name.toLowerCase(),
            )
            return (
              <label
                key={cat.id}
                className={
                  !scopeUserId
                    ? TS.categoryCardDisabled
                    : checked
                      ? TS.categoryCardChecked
                      : TS.categoryCard
                }
              >
                <input
                  type="checkbox"
                  disabled={!scopeUserId}
                  checked={checked}
                  onChange={() => onToggleCategory(cat.name)}
                  className="visually-hidden"
                />
                <span className={checked ? TS.checkBoxChecked : TS.checkBox} aria-hidden="true">
                  {checked && <Check size={12} strokeWidth={3} />}
                </span>
                <span className={TS.categoryCopy}>
                  <strong>{cat.name}</strong>
                  <span>{cat.children.map((sub) => sub.name).join(' · ')}</span>
                </span>
              </label>
            )
          })}
        </div>

        <div className={TS.composerFoot}>
          <span className={TS.composerNote}>
            {activeUser
              ? t(
                  `Đang cấu hình cho ${activeUser.name} · ${selectedCategories.length}/${PRODUCT_CATEGORY_TREE.length} ngành`,
                  `Editing ${activeUser.name} · ${selectedCategories.length}/${PRODUCT_CATEGORY_TREE.length} categories`,
                )
              : t(
                  'Chọn tài khoản ở trên hoặc bấm vào nhân sự bên dưới để bắt đầu.',
                  'Pick an account above or click a staff row below to start.',
                )}
          </span>
          <button type="submit" disabled={loading || !scopeUserId} className={TS.saveBtn}>
            <Save size={14} aria-hidden="true" />
            {t('Lưu phạm vi ngành hàng', 'Save category scopes')}
          </button>
        </div>
      </div>

      {scopeTargets.length > 0 && (
        <div className={TS.listBlock}>
          <div className={TS.subheadRow}>
            <span className={TS.subhead}>
              {t('Danh sách nhân sự · Bấm để chỉnh sửa nhanh', 'Staff directory · Click to edit')}
            </span>
          </div>
          <div className={TS.list}>
            {scopeTargets.map((user) => {
              const cats = scopesByUser.get(user.id) ?? []
              const active = scopeUserId === user.id
              const userTier = hierarchyTierForRole(user.role)
              return (
                <button
                  type="button"
                  key={user.id}
                  onClick={() => onSelectUser(user.id)}
                  className={active ? TS.summaryRowSelected : TS.summaryRow}
                >
                  <span className={TS.assignmentPath}>
                    <span
                      className={userTier === 'F1' ? TS.avatarLeader : TS.avatar}
                      aria-hidden="true"
                    >
                      {initialsOf(user.name)}
                    </span>
                    <span className={TS.userMeta}>
                      <strong>{user.name}</strong>
                      <span className={userTier === 'F1' ? TS.rolePillLeader : TS.rolePill}>
                        {userTier}
                      </span>
                    </span>
                  </span>
                  <span className={TS.summaryRight}>
                    <span className={TS.summaryCategories}>
                      {cats.length ? (
                        cats.map((category) => (
                          <span className={TS.categoryPill} key={category}>
                            {category}
                          </span>
                        ))
                      ) : (
                        <span className={TS.unassignedPill}>{t('Chưa cấp', 'Unassigned')}</span>
                      )}
                    </span>
                    <ChevronRight
                      size={14}
                      className={active ? TS.chevronActive : TS.chevron}
                      aria-hidden="true"
                    />
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      )}
    </form>
  )
}
