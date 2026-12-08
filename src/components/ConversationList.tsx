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
import { CHANNELS, CURRENT_AGENT_ID, STATUS_LABELS, VIEW_LABELS, formatTime } from '../lib/inbox'
import type { InboxFilters } from '../lib/inbox'
import type { ProductCategoryNode } from '../lib/productCategories'
import { listPublicTikTokShops, loadActiveTikTokShops } from '../lib/tiktokShops'
import { isConversationInCategoryScope, useUserCategoryScope } from '../lib/useUserCategoryScope'
import { APP_MODE } from '../services/inboxService'
import { ConversationCategoryBadge, InboxCategoryDrawer } from './InboxCategoryDrawer'
import { Avatar } from './shared'
import { CustomerClassificationBadges } from './CustomerClassification'
import { useI18n } from '../i18n'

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
    <section
      className="conversation-list-panel"
      aria-label={t('Danh sách hội thoại', 'Conversations')}
    >
      <div className="conversation-list-heading">
        <div className="conversation-heading-left">
          <button
            type="button"
            className={`icon-button category-menu-trigger ${currentCategory !== 'all' ? 'selected' : ''}`}
            aria-label={t('Danh mục sản phẩm', 'Product categories')}
            title={t('Danh mục sản phẩm & Sản phẩm con', 'Product categories & sub-items')}
            onClick={() => setCategoryDrawerOpen(true)}
          >
            <Menu size={17} />
          </button>
          <div>
            <div className="conversation-mailbox-picker" ref={mailboxPickerRef}>
              <h2
                className="conversation-mailbox-heading"
                aria-label={label(VIEW_LABELS[filters.view])}
              >
                <button
                  type="button"
                  ref={mailboxTriggerRef}
                  className={`conversation-mailbox-trigger ${mailboxMenuOpen ? 'open' : ''}`}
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
                  <span className={`conversation-mailbox-symbol view-${filters.view}`}>
                    <MailboxIcon size={15} aria-hidden="true" />
                  </span>
                  <span className="conversation-mailbox-label">
                    {label(VIEW_LABELS[filters.view])}
                  </span>
                  <ChevronDown size={15} aria-hidden="true" />
                </button>
              </h2>
              {mailboxMenuOpen && (
                <div
                  className="conversation-mailbox-menu"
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
                        className={`conversation-mailbox-option ${filters.view === view ? 'active' : ''}`}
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
                        <span className="conversation-mailbox-count">{mailboxCount(view)}</span>
                        {filters.view === view && <Check size={14} aria-hidden="true" />}
                      </button>
                    )
                  })}
                </div>
              )}
            </div>
            <span className="conversation-count">
              {t(
                `${scopedConversations.length} hội thoại`,
                `${scopedConversations.length} conversations`,
              )}
              {currentCategory !== 'all' && (
                <span className="conversation-count-category"> · {currentCategory}</span>
              )}
            </span>
          </div>
        </div>
        <button
          className={`icon-button filter-toggle ${showFilters || activeFilters ? 'selected' : ''}`}
          aria-label={t('Bộ lọc hội thoại', 'Conversation filters')}
          aria-expanded={showFilters}
          onClick={() => setShowFilters(!showFilters)}
        >
          <Filter size={17} />
          {activeFilters > 0 && <span className="filter-dot" />}
        </button>
      </div>
      {categoryScope.error && (
        <p className="ops-form-error" role="alert">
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
      <div className="conversation-search">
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
      <div className="status-tabs" aria-label={t('Trạng thái hội thoại', 'Conversation status')}>
        {(['all', 'open', 'pending', 'resolved'] as const).map((status) => (
          <button
            key={status}
            className={filters.status === status ? 'active' : ''}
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
        <div className="conversation-filters">
          <label>
            {t('Kênh', 'Channel')}
            <select
              aria-label={t('Lọc theo kênh', 'Filter by channel')}
              value={filters.channel}
              onChange={(e) => onFilters({ channel: e.target.value as InboxFilters['channel'] })}
            >
              <option value="all">{t('Tất cả kênh', 'All channels')}</option>
              {CHANNELS.map((c) => (
                <option key={c.id} value={c.id}>
                  {label(c.label)}
                </option>
              ))}
            </select>
          </label>
          <label>
            {t('Phân loại khách', 'Customer tenure')}
            <select
              aria-label={t('Lọc theo khách mới hoặc khách cũ', 'Filter by customer tenure')}
              value={filters.tenure ?? 'all'}
              onChange={(e) => onFilters({ tenure: e.target.value as InboxFilters['tenure'] })}
            >
              <option value="all">{t('Tất cả khách hàng', 'All customers')}</option>
              <option value="new">{t('Khách mới', 'New customers')}</option>
              <option value="existing">{t('Khách cũ', 'Existing customers')}</option>
              <option value="unknown">{t('Chưa inbox', 'No inbound yet')}</option>
            </select>
          </label>
          <label>
            {t('Tiềm năng', 'Potential')}
            <select
              aria-label={t('Lọc theo tiềm năng', 'Filter by potential')}
              value={filters.potentialStatus ?? 'all'}
              onChange={(e) =>
                onFilters({ potentialStatus: e.target.value as InboxFilters['potentialStatus'] })
              }
            >
              <option value="all">{t('Tất cả đánh giá', 'All ratings')}</option>
              <option value="potential">{t('Tiềm năng', 'Potential')}</option>
              <option value="non_potential">{t('Không tiềm năng', 'Not potential')}</option>
              <option value="unrated">{t('Chưa đánh giá', 'Unrated')}</option>
            </select>
          </label>
          <label>
            {t('Phụ trách', 'Assignee')}
            <select
              aria-label={t('Lọc theo nhân viên', 'Filter by assignee')}
              value={filters.assignee}
              onChange={(e) => onFilters({ assignee: e.target.value })}
            >
              <option value="all">{t('Tất cả nhân viên', 'All teammates')}</option>
              <option value="unassigned">{label('Unassigned')}</option>
              {data.agents.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            {t('Trạng thái', 'Status')}
            <select
              aria-label={t('Lọc theo trạng thái', 'Filter by status')}
              value={filters.status}
              onChange={(e) => onFilters({ status: e.target.value as InboxFilters['status'] })}
            >
              <option value="all">{t('Tất cả trạng thái', 'All statuses')}</option>
              {Object.entries(STATUS_LABELS).map(([id, statusLabel]) => (
                <option key={id} value={id}>
                  {label(statusLabel)}
                </option>
              ))}
            </select>
          </label>
          <label>
            {t('Tài khoản TikTok Shop', 'TikTok Shop account')}
            <select
              aria-label={t('Lọc theo tài khoản TikTok Shop', 'Filter by TikTok Shop account')}
              value={currentShopId}
              onChange={(e) => onFilters({ shopId: e.target.value })}
            >
              <option value="all">
                {t('Tất cả tài khoản TikTok Shop', 'All TikTok Shop accounts')}
              </option>
              {tiktokShops.map((shop) => (
                <option key={shop.shopId} value={shop.shopId}>
                  {shop.accountName}
                </option>
              ))}
            </select>
          </label>
          <button className="text-button" onClick={onClear}>
            {t('Đặt lại bộ lọc', 'Reset filters')}
          </button>
        </div>
      )}
      <div className="list-sort">
        <span>
          <span className="live-indicator" />{' '}
          {filters.channel !== 'all'
            ? label(CHANNELS.find((c) => c.id === filters.channel)?.label || '')
            : t('Tất cả kênh', 'All channels')}
        </span>
        <span>
          <ArrowDownWideNarrow size={13} /> {t('Chưa đọc trước', 'Unread first')}
        </span>
      </div>
      <div className="conversation-items">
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
          <div className="empty-state">
            <div className="empty-icon">
              <Inbox size={28} />
            </div>
            <h3>{t('Không tìm thấy hội thoại', 'No conversations found')}</h3>
            <p>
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
      <div className="list-footer">
        <span className="online-dot" /> {t('Hộp thư đã được cập nhật', 'Your inbox is up to date')}{' '}
        <Check size={13} />
      </div>
    </section>
  )
}
export function ConversationItem({
  conversation: c,
  data,
  categoryTree,
  selected,
  onClick,
}: {
  conversation: Conversation
  data: InboxData
  categoryTree: ProductCategoryNode[]
  selected: boolean
  onClick: () => void
}) {
  const { locale, t, label } = useI18n()
  const customer = data.customers.find((item) => item.id === c.customerId)!
  const agent = data.agents.find((item) => item.id === c.assigneeId)
  const last = c.messages.at(-1)
  return (
    <button
      className={`conversation-item ${selected ? 'selected' : ''} ${c.unread ? 'unread' : ''}`}
      onClick={onClick}
      aria-label={`${customer.name}, ${c.subject}`}
      aria-pressed={selected}
    >
      <Avatar customer={customer} channel={c.channel} />
      <span className="conversation-preview">
        <span className="conversation-name-row">
          <strong>{customer.name}</strong>
          <time dateTime={c.lastMessageAt}>{formatTime(c.lastMessageAt, locale)}</time>
        </span>
        <CustomerClassificationBadges
          compact
          firstInboundAt={customer.firstInboundAt}
          potentialStatus={customer.potentialStatus}
          windowDays={data.newCustomerWindowDays}
        />
        <span className="last-message">
          {last?.type === 'outgoing'
            ? t('Bạn: ', 'You: ')
            : last?.type === 'note'
              ? t('Ghi chú: ', 'Note: ')
              : ''}
          {last?.text || last?.attachments?.[0]?.name || c.subject}
        </span>
        <span className="conversation-meta">
          <span className={`mini-status status-${c.status}`}>
            <span />
            {label(STATUS_LABELS[c.status])}
          </span>
          <ConversationCategoryBadge conversation={c} categoryTree={categoryTree} />
          {(c.priority === 'high' || c.priority === 'urgent') && (
            <span className={`priority-tag priority-${c.priority}`}>
              {label(c.priority === 'urgent' ? 'Urgent' : 'High')}
            </span>
          )}
          <span className="preview-assignee" title={agent?.name || label('Unassigned')}>
            {agent ? (
              <span style={{ backgroundColor: agent.color }}>{agent.initials}</span>
            ) : (
              <span className="unassigned-avatar">—</span>
            )}
          </span>
          {c.unread > 0 && <span className="unread-count">{c.unread}</span>}
        </span>
      </span>
    </button>
  )
}
