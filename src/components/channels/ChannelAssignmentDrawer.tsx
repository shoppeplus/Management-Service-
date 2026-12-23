import { useEffect, useMemo, useState } from 'react'
import { CheckCircle2, Search, X } from 'lucide-react'
import { useI18n } from '../../i18n'
import type {
  ChannelDistributionSnapshot,
  DistributionPreview,
  LeadDistributionChannel,
} from '../../services/channelDistribution'
import { RemovalWarning } from './RemovalWarning'
import { ChannelIcon } from '../shared'
import ChannelPeopleSection from './ChannelPeopleSection'
import type { ChannelDraft } from './channelDistributionTypes'
import { CH, channelBrandClass } from './classes'

export default function ChannelAssignmentDrawer({
  snapshot,
  connectionId,
  adminDraft,
  saleDraft,
  preview,
  previewLoading,
  busy,
  success,
  onAdminDraftChange,
  onSaleDraftChange,
  onReset,
  onSave,
  onDistribute,
  onClose,
}: {
  snapshot: ChannelDistributionSnapshot
  connectionId: string
  adminDraft: ChannelDraft | null
  saleDraft: string[] | null
  preview: DistributionPreview | undefined
  previewLoading: boolean
  busy: boolean
  success: boolean
  onAdminDraftChange: (draft: ChannelDraft) => void
  onSaleDraftChange: (saleIds: string[]) => void
  onReset: () => void
  onSave: () => void
  onDistribute: (connection: LeadDistributionChannel) => void
  onClose: () => void
}) {
  const { t } = useI18n()
  const [categorySearch, setCategorySearch] = useState('')
  const [peopleSearch, setPeopleSearch] = useState('')
  const [confirmRemoval, setConfirmRemoval] = useState(false)
  const [confirmClose, setConfirmClose] = useState(false)
  const adminConnection =
    snapshot.role === 'admin'
      ? snapshot.connections.find((item) => item.id === connectionId)
      : undefined
  const leadConnection =
    snapshot.role === 'manager'
      ? snapshot.connections.find((item) => item.id === connectionId)
      : undefined
  const categories = adminConnection ? (adminDraft?.categories ?? adminConnection.categories) : []
  const leadIds = adminConnection ? (adminDraft?.leaderIds ?? adminConnection.leaderIds) : []
  const saleIds = leadConnection ? (saleDraft ?? leadConnection.saleIds) : []
  const dirty = adminConnection
    ? !sameValues(categories, adminConnection.categories) ||
      !sameValues(leadIds, adminConnection.leaderIds)
    : Boolean(leadConnection && !sameValues(saleIds, leadConnection.saleIds))

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      if (confirmRemoval) setConfirmRemoval(false)
      else if (dirty) setConfirmClose(true)
      else onClose()
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [dirty, onClose, confirmRemoval])

  const availablePeople = useMemo(() => {
    if (adminConnection && snapshot.role === 'admin') return snapshot.leaders
    if (leadConnection && snapshot.role === 'manager') return snapshot.salesOptions
    return []
  }, [adminConnection, leadConnection, snapshot])
  const filteredCategories = useMemo(() => {
    const query = categorySearch.trim().toLocaleLowerCase()
    return snapshot.role === 'admin'
      ? snapshot.categories.filter((category) => category.toLocaleLowerCase().includes(query))
      : []
  }, [categorySearch, snapshot])
  const filteredPeople = useMemo(() => {
    const query = peopleSearch.trim().toLocaleLowerCase()
    return availablePeople.filter((person) => person.name.toLocaleLowerCase().includes(query))
  }, [availablePeople, peopleSearch])
  if (!adminConnection && !leadConnection) return null

  const updateCategories = (category: string, checked: boolean) => {
    if (!adminConnection) return
    onAdminDraftChange({
      categories: checked
        ? [...categories, category]
        : categories.filter((value) => value !== category),
      leaderIds: leadIds,
    })
  }
  const toggleAllCategories = () => {
    if (!adminConnection) return
    const visible = filteredCategories
    const allVisibleSelected = visible.every((category) => categories.includes(category))
    onAdminDraftChange({
      categories: allVisibleSelected
        ? categories.filter((category) => !visible.includes(category))
        : [...new Set([...categories, ...visible])],
      leaderIds: leadIds,
    })
  }
  const togglePerson = (id: string, checked: boolean) => {
    if (adminConnection) {
      onAdminDraftChange({
        categories,
        leaderIds: checked ? [...leadIds, id] : leadIds.filter((value) => value !== id),
      })
    } else {
      onSaleDraftChange(checked ? [...saleIds, id] : saleIds.filter((value) => value !== id))
    }
  }
  const toggleAllPeople = () => {
    const current = adminConnection ? leadIds : saleIds
    const visibleIds = filteredPeople.map((person) => person.id)
    const allVisibleSelected = visibleIds.every((id) => current.includes(id))
    const next = allVisibleSelected
      ? current.filter((id) => !visibleIds.includes(id))
      : [...new Set([...current, ...visibleIds])]
    if (adminConnection) onAdminDraftChange({ categories, leaderIds: next })
    else onSaleDraftChange(next)
  }
  const requestClose = () => {
    if (confirmRemoval) return setConfirmRemoval(false)
    if (dirty) setConfirmClose(true)
    else onClose()
  }
  const title = adminConnection
    ? t('Phân công kênh', 'Assign channel')
    : t('Chia hội thoại cho Sale', 'Distribute conversations')
  const name = adminConnection?.accountName ?? leadConnection?.accountName ?? ''
  const pendingCount = preview?.unassignedOpenCount ?? leadConnection?.unassignedOpenCount ?? 0

  const brand = adminConnection?.channel ?? leadConnection?.channel ?? 'messenger'
  return (
    <div
      className={CH.drawerBackdrop}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) requestClose()
      }}
    >
      <aside className={CH.drawer} role="dialog" aria-modal="true" aria-label={title}>
        <header className={CH.drawerHeader}>
          <span className={channelBrandClass(brand, 'md')}>
            <ChannelIcon channel={brand} size={19} />
          </span>
          <span className={CH.cardTitle}>
            <strong>{title}</strong>
            <small title={name}>{name}</small>
          </span>
          <button
            type="button"
            className={CH.closeBtn}
            aria-label={t('Đóng', 'Close')}
            onClick={requestClose}
          >
            <X size={18} />
          </button>
        </header>

        <div className={CH.drawerContent}>
          {adminConnection && confirmRemoval ? (
            <RemovalWarning
              connections={[adminConnection]}
              leaderIds={leadIds}
              emptyCategories={!categories.length}
            />
          ) : adminConnection ? (
            <>
              <section className={CH.drawerSection}>
                <div className={CH.drawerSectionHeading}>
                  <div>
                    <h3>{t('Danh mục sản phẩm', 'Product categories')}</h3>
                    <small>
                      {t(`${categories.length} đã chọn`, `${categories.length} selected`)}
                    </small>
                  </div>
                  <button
                    type="button"
                    onClick={toggleAllCategories}
                    disabled={!filteredCategories.length}
                  >
                    {filteredCategories.every((category) => categories.includes(category))
                      ? t('Bỏ chọn', 'Clear')
                      : t('Chọn tất cả', 'Select all')}
                  </button>
                </div>
                {snapshot.role === 'admin' && snapshot.categories.length > 6 && (
                  <label className={CH.drawerSearch}>
                    <Search size={14} />
                    <input
                      value={categorySearch}
                      placeholder={t('Tìm danh mục…', 'Search categories…')}
                      aria-label={t('Tìm danh mục', 'Search categories')}
                      onChange={(event) => setCategorySearch(event.target.value)}
                    />
                  </label>
                )}
                {snapshot.role === 'admin' && snapshot.categories.length ? (
                  <div className={CH.drawerCategoryList}>
                    {filteredCategories.map((category) => (
                      <label key={category} className={CH.drawerOption}>
                        <input
                          type="checkbox"
                          checked={categories.includes(category)}
                          disabled={busy}
                          onChange={(event) => updateCategories(category, event.target.checked)}
                        />
                        <span>{category}</span>
                      </label>
                    ))}
                    {!filteredCategories.length && (
                      <p className={CH.drawerNoResults}>
                        {t('Không có danh mục phù hợp.', 'No matching categories.')}
                      </p>
                    )}
                  </div>
                ) : (
                  <p className={CH.inlineEmpty}>
                    {t(
                      'Chưa có danh mục sản phẩm nào được cấu hình.',
                      'No product categories have been configured.',
                    )}
                  </p>
                )}
              </section>
              <ChannelPeopleSection
                label={t('Lead phụ trách', 'Assigned Leads')}
                search={peopleSearch}
                onSearch={setPeopleSearch}
                people={filteredPeople}
                selectedIds={leadIds}
                busy={busy}
                onToggle={togglePerson}
                onToggleAll={toggleAllPeople}
              />
            </>
          ) : leadConnection ? (
            <>
              <div className={CH.drawerPending}>
                <span>{t('Hội thoại đang mở chưa gán', 'Open unassigned conversations')}</span>
                <strong>{pendingCount}</strong>
              </div>
              <ChannelPeopleSection
                label={t('Sale trong nhóm của bạn', 'Sales in your team')}
                search={peopleSearch}
                onSearch={setPeopleSearch}
                people={filteredPeople}
                selectedIds={saleIds}
                busy={busy}
                onToggle={togglePerson}
                onToggleAll={toggleAllPeople}
                renderPerson={(personId) => {
                  const personPreview = preview?.sales.find((sale) => sale.id === personId)
                  const current =
                    personPreview?.currentOpenCount ??
                    leadConnection.sales.find((sale) => sale.id === personId)?.currentOpenCount ??
                    0
                  return (
                    <small className={CH.drawerLoad}>
                      {previewLoading
                        ? t('Đang tính…', 'Calculating…')
                        : `${t('Hiện tại', 'Current')} ${current} → ${t('Dự kiến', 'Projected')} ${personPreview?.projectedOpenCount ?? '—'}`}
                    </small>
                  )
                }}
              />
            </>
          ) : null}
        </div>

        <footer className={CH.drawerFooter}>
          <span className={dirty ? CH.draftStateDirty : CH.draftState}>
            <span />
            {dirty ? t('Có thay đổi chưa lưu', 'Unsaved changes') : t('Đã đồng bộ', 'Synced')}
            {success && (
              <span className={CH.inlineSuccess}>
                <CheckCircle2 size={13} /> {t('Đã hoàn tất', 'Completed')}
              </span>
            )}
          </span>
          <div className={CH.drawerActions}>
            {confirmRemoval ? (
              <button
                type="button"
                className={CH.btnSecondary}
                ref={(node) => {
                  node?.focus()
                }}
                onClick={() => setConfirmRemoval(false)}
              >
                {t('Hủy', 'Cancel')}
              </button>
            ) : (
              dirty && (
                <button type="button" className={CH.btnSecondary} disabled={busy} onClick={onReset}>
                  {t('Hoàn tác', 'Undo')}
                </button>
              )
            )}
            {adminConnection ? (
              <button
                type="button"
                className={CH.btnPrimary}
                disabled={!dirty || busy}
                onClick={() => {
                  if (
                    !confirmRemoval &&
                    adminConnection.leaderIds.some((id) => !leadIds.includes(id))
                  ) {
                    setConfirmRemoval(true)
                    return
                  }
                  setConfirmRemoval(false)
                  onSave()
                }}
              >
                {busy
                  ? t('Đang lưu…', 'Saving…')
                  : confirmRemoval
                    ? t('Xác nhận gỡ', 'Confirm removal')
                    : t('Lưu phân công', 'Save assignment')}
              </button>
            ) : leadConnection ? (
              <button
                type="button"
                className={CH.btnPrimary}
                disabled={!saleIds.length || busy}
                onClick={() => onDistribute(leadConnection)}
              >
                {busy
                  ? t('Đang chia…', 'Distributing…')
                  : t('Chia đều cho Sale', 'Distribute to sales')}
              </button>
            ) : null}
          </div>
        </footer>
        {confirmClose && (
          <div className={CH.unsavedOverlay} role="alertdialog" aria-modal="true">
            <div>
              <strong>{t('Thay đổi chưa được lưu', 'Unsaved changes')}</strong>
              <p>{t('Bạn có muốn bỏ các thay đổi này không?', 'Discard your unsaved changes?')}</p>
              <div>
                <button
                  type="button"
                  className={CH.btnSecondary}
                  onClick={() => setConfirmClose(false)}
                >
                  {t('Tiếp tục chỉnh sửa', 'Keep editing')}
                </button>
                <button type="button" className={CH.btnPrimary} onClick={onClose}>
                  {t('Bỏ thay đổi', 'Discard changes')}
                </button>
              </div>
            </div>
          </div>
        )}
      </aside>
    </div>
  )
}

function sameValues(left: string[], right: string[]) {
  return left.length === right.length && left.every((value) => right.includes(value))
}
