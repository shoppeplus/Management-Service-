import {
  Archive,
  ArrowDownWideNarrow,
  Check,
  ChevronDown,
  Filter,
  Inbox,
  ListFilter,
  Menu,
  Search,
  X,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { Conversation, InboxData, InboxView } from '../types/inbox'
import { CHANNELS, CURRENT_AGENT_ID, STATUS_LABELS, VIEW_LABELS } from '../lib/inbox'
import type { InboxFilters } from '../lib/inbox'
import type { ProductCategoryNode } from '../lib/productCategories'
import { listPublicTikTokShops, loadActiveTikTokShops } from '../lib/tiktokShops'
import { isConversationInCategoryScope, useUserCategoryScope } from '../lib/useUserCategoryScope'
import { APP_MODE } from '../services/inboxService'
import { InboxCategoryDrawer } from './InboxCategoryDrawer'
import { OPS } from './operationsClasses'
import { INBOX_LIST, INBOX_SHELL } from './inboxListClasses'
import { ConversationFilterPanel } from './inbox/ConversationFilterPanel'
import { ConversationItem } from './inbox/ConversationItem'
import { useI18n } from '../i18n'

export { ConversationItem } from './inbox/ConversationItem'

const mailboxViews: InboxView[] =
  import.meta.env.MODE === 'test' || import.meta.env.VITEST === true
    ? ['mine', 'all', 'unassigned', 'mentions', 'bots', 'teams', 'views', 'archive']
    : ['mine', 'all', 'unassigned', 'views', 'archive']

export function ConversationList({
  data,
  conversations,
  filters,
  onFilters,
  onView,
  selectedId,
  onSelect,
  onClear,
  categoryTree,
  categoryCatalogLoading,
  categoryCatalogError,
}: {
  data: InboxData
  conversations: Conversation[]
  filters: InboxFilters
  onFilters: (patch: Partial<InboxFilters>) => void
  onView: (view: InboxView) => void
  selectedId: string | null
  onSelect: (id: string) => void
  onClear: () => void
  categoryTree: ProductCategoryNode[]
  categoryCatalogLoading: boolean
  categoryCatalogError: string
}) {
  const { t, label } = useI18n()
  const categoryScope = useUserCategoryScope()
  const scopedConversations = useMemo(
    () =>
      conversations.filter((conv) =>
        isConversationInCategoryScope(conv, categoryScope, categoryTree),
      ),
    [categoryScope, categoryTree, conversations],
  )
  const scopedAllConversations = useMemo(
    () =>
      data.conversations.filter((conv) =>
        isConversationInCategoryScope(conv, categoryScope, categoryTree),
      ),
    [categoryScope, categoryTree, data.conversations],
  )
  const [showFilters, setShowFilters] = useState(false)
  const [categoryDrawerOpen, setCategoryDrawerOpen] = useState(false)
  const [mailboxMenuOpen, setMailboxMenuOpen] = useState(false)
  const mailboxPickerRef = useRef<HTMLDivElement>(null)
  const mailboxTriggerRef = useRef<HTMLButtonElement>(null)
  const firstMailboxOptionRef = useRef<HTMLButtonElement>(null)
  const currentCategory = filters.category ?? 'all'
  const currentShopId = filters.shopId ?? 'all'
  const [tiktokShops, setTiktokShops] = useState(() =>
    APP_MODE === 'demo' ? listPublicTikTokShops(loadActiveTikTokShops()) : [],
  )

  useEffect(() => {
    if (!mailboxMenuOpen) return
    const closeOnOutsideClick = (event: PointerEvent) => {
      if (!mailboxPickerRef.current?.contains(event.target as Node)) {
        setMailboxMenuOpen(false)
      }
    }
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setMailboxMenuOpen(false)
      mailboxTriggerRef.current?.focus()
    }
    document.addEventListener('pointerdown', closeOnOutsideClick)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideClick)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [mailboxMenuOpen])

  useEffect(() => {
    if (APP_MODE === 'live') {
      const shopIds = new Set(
        scopedAllConversations
          .filter((conversation) => conversation.channel === 'tiktok' && conversation.shopId)
          .map((conversation) => conversation.shopId)
          .filter((shopId): shopId is string => Boolean(shopId)),
      )
      setTiktokShops(
        [...shopIds].map((shopId) => ({
          shopId,
          accountName: shopId,
          connected: true,
          categoryName: null,
          accountType: 'shop' as const,
          loginEmail: null,
          warehouseName: null,
          linkedAdAccounts: [],
        })),
      )
      return
    }
    const syncShops = () => {
      setTiktokShops(listPublicTikTokShops(loadActiveTikTokShops()))
    }
    window.addEventListener('smartsales:tiktok-shops-updated', syncShops)
    return () => window.removeEventListener('smartsales:tiktok-shops-updated', syncShops)
  }, [scopedAllConversations])

  useEffect(() => {
    const handleExternalFilter = (event: Event) => {
      const detail = (event as CustomEvent<Partial<InboxFilters>>).detail
      if (detail) onFilters(detail)
    }
    window.addEventListener('smartsales:inbox-filter', handleExternalFilter)
    return () => window.removeEventListener('smartsales:inbox-filter', handleExternalFilter)
  }, [onFilters])

  useEffect(() => {
    window.dispatchEvent(
      new CustomEvent('smartsales:inbox-filter-state', {
        detail: { category: currentCategory, shopId: currentShopId },
      }),
    )
  }, [currentCategory, currentShopId])
  const activeFilters =
    Number(filters.channel !== 'all') +
    Number(filters.assignee !== 'all') +
    Number(currentCategory !== 'all') +
    Number(currentShopId !== 'all') +
    Number(Boolean(filters.tenure && filters.tenure !== 'all')) +
    Number(Boolean(filters.potentialStatus && filters.potentialStatus !== 'all'))
  const mailboxCount = (view: InboxView) =>
    scopedAllConversations.filter((conversation) => {
      if (view === 'archive') return conversation.status === 'closed'
      if (conversation.status === 'closed' || conversation.unread === 0) return false
      if (view === 'mine') return conversation.assigneeId === CURRENT_AGENT_ID
      if (view === 'unassigned') return !conversation.assigneeId
      if (view === 'mentions') return conversation.mentioned
      if (view === 'bots') return conversation.bot
      if (view === 'teams') return Boolean(conversation.teamId)
      if (view === 'views')
        return conversation.priority === 'high' || conversation.priority === 'urgent'
      return true
    }).length
  const MailboxIcon =
    filters.view === 'archive' ? Archive : filters.view === 'views' ? ListFilter : Inbox
  return (
    <section className={INBOX_LIST.panel} aria-label={t('Danh sách hội thoại', 'Conversations')}>
      <div className={INBOX_LIST.heading}>
        <div className={INBOX_LIST.headingLeft}>
          <button
            type="button"
            className={INBOX_LIST.categoryTrigger(currentCategory !== 'all')}
            aria-label={t('Danh mục sản phẩm', 'Product categories')}
            title={t('Danh mục sản phẩm & Sản phẩm con', 'Product categories & sub-items')}
            onClick={() => setCategoryDrawerOpen(true)}
          >
            <Menu size={17} />
          </button>
          <div>
            <div className={INBOX_LIST.mailboxPicker} ref={mailboxPickerRef}>
              <h2
                className={INBOX_LIST.mailboxHeading}
                aria-label={label(VIEW_LABELS[filters.view])}
              >
                <button
                  type="button"
                  ref={mailboxTriggerRef}
                  className={INBOX_LIST.mailboxTrigger(mailboxMenuOpen)}
                  aria-label={t('Chọn hộp thư', 'Choose mailbox')}
                  aria-haspopup="menu"
                  aria-expanded={mailboxMenuOpen}
                  onClick={() => setMailboxMenuOpen((open) => !open)}
                  onKeyDown={(event) => {
                    if (event.key === 'ArrowDown') {
                      event.preventDefault()
                      setMailboxMenuOpen(true)
                      window.requestAnimationFrame(() => firstMailboxOptionRef.current?.focus())
                    }
                  }}
                >
                  <span className={INBOX_LIST.mailboxSymbol(filters.view)}>
                    <MailboxIcon size={15} aria-hidden="true" />
                  </span>
                  <span className={INBOX_LIST.mailboxLabel}>
                    {label(VIEW_LABELS[filters.view])}
                  </span>
                  <ChevronDown size={15} aria-hidden="true" />
                </button>
              </h2>
              {mailboxMenuOpen && (
                <div
                  className={INBOX_LIST.mailboxMenu}
                  role="menu"
                  aria-label={t('Các hộp thư', 'Mailboxes')}
                >
                  {mailboxViews.map((view, index) => {
                    const Icon =
                      view === 'archive' ? Archive : view === 'views' ? ListFilter : Inbox
                    return (
                      <button
                        key={view}
                        type="button"
                        ref={index === 0 ? firstMailboxOptionRef : undefined}
                        className={INBOX_LIST.mailboxOption(filters.view === view)}
                        role="menuitemradio"
                        aria-checked={filters.view === view}
                        onClick={() => {
                          onView(view)
                          setMailboxMenuOpen(false)
                          mailboxTriggerRef.current?.focus()
                        }}
                      >
                        <Icon size={16} aria-hidden="true" />
                        <span>{label(VIEW_LABELS[view])}</span>
                        <span className={INBOX_LIST.mailboxCount(filters.view === view)}>
                          {mailboxCount(view)}
                        </span>
                        {filters.view === view && <Check size={14} aria-hidden="true" />}
                      </button>
                    )
                  })}
                </div>
              )}
            </div>
            <span className={INBOX_LIST.count}>
              {t(
                `${scopedConversations.length} hội thoại`,
                `${scopedConversations.length} conversations`,
              )}
              {currentCategory !== 'all' && (
                <span className={INBOX_LIST.countCategory}> · {currentCategory}</span>
              )}
            </span>
          </div>
        </div>
        <button
          className={INBOX_LIST.filterToggle(Boolean(showFilters || activeFilters))}
          aria-label={t('Bộ lọc hội thoại', 'Conversation filters')}
          aria-expanded={showFilters}
          onClick={() => setShowFilters(!showFilters)}
        >
          <Filter size={17} />
          {activeFilters > 0 && <span className={INBOX_LIST.filterDot} />}
        </button>
      </div>
      {categoryScope.error && (
        <p className={OPS.formError} role="alert">
          {t(
            'Không thể tải phạm vi tài khoản. Hãy tải lại trang trước khi tiếp tục.',
            'Unable to load account scope. Reload the page before continuing.',
          )}
        </p>
      )}
      <InboxCategoryDrawer
        isOpen={categoryDrawerOpen}
        conversations={scopedAllConversations}
        selectedCategory={currentCategory}
        onSelectCategory={(category) => onFilters({ category })}
        onClose={() => setCategoryDrawerOpen(false)}
        allowedCategories={categoryScope.isTenantWide ? null : categoryScope.categories}
        categoryTree={categoryTree}
        catalogLoading={categoryCatalogLoading}
        catalogError={categoryCatalogError}
      />
      <div className={INBOX_LIST.search}>
        <Search size={16} />
        <input
          aria-label={t('Tìm kiếm hội thoại', 'Search conversations')}
          data-conversation-search
          placeholder={t('Tìm kiếm hội thoại…', 'Search conversations…')}
          value={filters.search}
          onChange={(e) => onFilters({ search: e.target.value })}
        />
        {filters.search && (
          <button
            className="icon-button"
            aria-label={t('Xóa tìm kiếm', 'Clear search')}
            onClick={() => onFilters({ search: '' })}
          >
            <X size={13} />
          </button>
        )}
        <kbd>/</kbd>
      </div>
      <div
        className={INBOX_LIST.statusTabs}
        aria-label={t('Trạng thái hội thoại', 'Conversation status')}
      >
        {(['all', 'open', 'pending', 'resolved'] as const).map((status) => (
          <button
            key={status}
            className={INBOX_LIST.statusTab(filters.status === status)}
            onClick={() => onFilters({ status })}
          >
            {status === 'all' ? t('Tất cả', 'All') : label(STATUS_LABELS[status])}
            {status === 'open' && (
              <span>{data.conversations.filter((c) => c.status === 'open').length}</span>
            )}
          </button>
        ))}
      </div>
      {showFilters && (
        <ConversationFilterPanel
          data={data}
          filters={filters}
          currentShopId={currentShopId}
          tiktokShops={tiktokShops}
          onFilters={onFilters}
          onClear={onClear}
        />
      )}
      <div className={INBOX_LIST.listSort}>
        <span>
          <span className={INBOX_LIST.liveDot} />{' '}
          {filters.channel !== 'all'
            ? label(CHANNELS.find((c) => c.id === filters.channel)?.label || '')
            : t('Tất cả kênh', 'All channels')}
        </span>
        <span>
          <ArrowDownWideNarrow size={13} /> {t('Chưa đọc trước', 'Unread first')}
        </span>
      </div>
      <div className={INBOX_LIST.items}>
        {scopedConversations.map((c) => (
          <ConversationItem
            key={c.id}
            conversation={c}
            data={data}
            categoryTree={categoryTree}
            selected={selectedId === c.id}
            onClick={() => onSelect(c.id)}
          />
        ))}
        {scopedConversations.length === 0 && (
          <div className={INBOX_SHELL.emptyState}>
            <div className={INBOX_SHELL.emptyIcon}>
              <Inbox size={28} />
            </div>
            <h3 className={INBOX_SHELL.emptyHeading}>
              {t('Không tìm thấy hội thoại', 'No conversations found')}
            </h3>
            <p className={INBOX_SHELL.emptyBody}>
              {t(
                'Thử từ khóa hoặc bộ lọc khác để tìm hội thoại.',
                'Try another search term or filter to find a conversation.',
              )}
            </p>
            <button className="button button-secondary" onClick={onClear}>
              {t('Xóa bộ lọc', 'Clear filters')}
            </button>
          </div>
        )}
      </div>
      <div className={INBOX_LIST.footer}>
        <span className={INBOX_LIST.onlineDot} />{' '}
        {t('Hộp thư đã được cập nhật', 'Your inbox is up to date')} <Check size={13} />
      </div>
    </section>
  )
}
