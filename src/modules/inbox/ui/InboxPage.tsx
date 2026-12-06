import {
  Check,
  CheckCircle2,
  CircleAlert,
  Command,
  Inbox,
  LoaderCircle,
  MessageSquare,
  RotateCcw,
  X,
  Zap,
} from 'lucide-react'
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import type {
  Conversation,
  ConversationPatch,
  CustomerPatch,
  InboxData,
  InboxView,
  SendMessageInput,
} from '../../../types/inbox'
import { APP_MODE, inboxService } from '../../../services/inboxService'
import { operationsService } from '../../operations/service'
import type { OperationsData } from '../../operations/types'
import { filterConversations } from '../../../lib/inbox'
import type { InboxFilters } from '../../../lib/inbox'
import {
  PRODUCT_CATEGORY_TREE,
  productCategoryTreeFromProducts,
} from '../../../lib/productCategories'
import { clearDrafts, draftNamespace } from '../../../lib/drafts'
import { ChannelBar, MainSidebar } from '../../../components/Navigation'
import { ConversationList } from '../../../components/ConversationList'
import { ConversationWorkspace } from '../../../components/ConversationWorkspace'
import ConversationSales from '../../../components/ConversationSales'
import CustomerDetails from '../../../components/CustomerDetails'
import { Modal } from '../../../components/shared'
import IntegrationSettingsPanel from '../../../components/IntegrationSettingsPanel'
import { LoadingSkeleton } from '../../../components/LoadingSkeleton'
import { useI18n, translateMessage } from '../../../i18n'
import { MODULE_ROUTES } from '../../../lib/routes'
import { AI_ASSISTANT_ENABLED } from '../../../lib/featureFlags'
import { canAccessModule, isAdministrator, useAppAccess } from '../../../lib/access'
import { inboxAssistantService } from '../service'
import type {
  AssistantControls,
  AssistantEscalation,
  AssistantSuggestion,
  ConversationAssistantSettings,
  AssistantSettings,
} from '../types'

const ChannelConnections = lazy(() => import('../../../components/ChannelConnections'))
const QuotationBuilder = lazy(() => import('../../../components/QuotationBuilder'))

const initialFilters: InboxFilters = {
  search: '',
  status: 'all',
  channel: 'all',
  assignee: 'all',
  view: 'all',
}
type Toast = { id: number; text: string; kind: 'success' | 'error' }
const errorText = (error: unknown) =>
  error instanceof Error ? error.message : 'Không thể thực hiện thao tác. Vui lòng thử lại.'

export default function InboxPage() {
  const navigate = useNavigate()
  const { locale, t, label } = useI18n()
  const access = useAppAccess()
  const canManageInbox = access.permissions.includes('inbox.manage')
  const canMessage = access.permissions.includes('inbox.message')
  const canEditCustomer = access.permissions.includes('customers.manage')
  const canCreateOrder = access.permissions.includes('salesOrder.create')
  const canCreateQuote = canAccessModule('Products', access)
  const canTagQuickTags = access.permissions.includes('inbox.read')
  const [data, setData] = useState<InboxData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [categoryProducts, setCategoryProducts] = useState<OperationsData['products']>([])
  const [categoryCatalogLoading, setCategoryCatalogLoading] = useState(APP_MODE === 'live')
  const [categoryCatalogError, setCategoryCatalogError] = useState('')
  const categoryTree = useMemo(
    () =>
      APP_MODE === 'live'
        ? productCategoryTreeFromProducts(categoryProducts)
        : PRODUCT_CATEGORY_TREE,
    [categoryProducts],
  )
  const [filters, setFilters] = useState<InboxFilters>(initialFilters)
  const [params, setParams] = useSearchParams()
  const [selectedId, setSelectedId] = useState<string | null>(
    () => params.get('conversation') || 'conv-001',
  )
  const [detailsOpen, setDetailsOpen] = useState(() => window.innerWidth >= 1280)
  const [mobileChat, setMobileChat] = useState(() => Boolean(params.get('conversation')))
  const [salesConversationId, setSalesConversationId] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [workspaceEpoch, setWorkspaceEpoch] = useState(0)
  const [assistantSettings, setAssistantSettings] = useState<AssistantSettings | null>(null)
  const [assistantConversationSettings, setAssistantConversationSettings] =
    useState<ConversationAssistantSettings | null>(null)
  const [assistantEscalations, setAssistantEscalations] = useState<AssistantEscalation[]>([])
  const [assistantSettingsLoading, setAssistantSettingsLoading] = useState(true)
  const [assistantConversationLoading, setAssistantConversationLoading] = useState(false)
  const [salesSuggestion, setSalesSuggestion] = useState<AssistantSuggestion | null>(null)
  const [modal, setModal] = useState<string | null>(null)
  const [toasts, setToasts] = useState<Toast[]>([])
  const toastCounter = useRef(0)
  const pendingMutation = useRef(false)
  const revisions = useRef(new Map<string, number>())
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])
  const mode = APP_MODE === 'live' ? 'live' : 'demo'
  const notify = useCallback((text: string, kind: 'success' | 'error' = 'success') => {
    const id = ++toastCounter.current
    setToasts((old) => [...old.filter((item) => item.text !== text), { id, text, kind }].slice(-3))
    timers.current.push(
      setTimeout(() => setToasts((old) => old.filter((item) => item.id !== id)), 5000),
    )
  }, [])
  useEffect(() => () => timers.current.forEach(clearTimeout), [])
  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      setData(await inboxService.load())
    } catch (cause) {
      setError(errorText(cause))
    } finally {
      setLoading(false)
    }
  }, [])
  useEffect(() => {
    void load()
  }, [load])
  useEffect(() => {
    if (!AI_ASSISTANT_ENABLED) {
      setAssistantSettingsLoading(false)
      return
    }
    let active = true
    void inboxAssistantService
      .getSettings()
      .then((settings) => {
        if (active) setAssistantSettings(settings)
      })
      .catch((cause: unknown) => {
        if (active) notify(errorText(cause), 'error')
      })
      .finally(() => {
        if (active) setAssistantSettingsLoading(false)
      })
    return () => {
      active = false
    }
  }, [notify])
  useEffect(() => {
    if (APP_MODE !== 'live') return
    let active = true
    void operationsService
      .load()
      .then(({ products }) => {
        if (!active) return
        setCategoryProducts(products)
        setCategoryCatalogError('')
      })
      .catch((cause: unknown) => {
        if (!active) return
        setCategoryProducts([])
        setCategoryCatalogError(errorText(cause))
      })
      .finally(() => {
        if (active) setCategoryCatalogLoading(false)
      })
    return () => {
      active = false
    }
  }, [])
  useEffect(() => {
    const listener = (event: KeyboardEvent) => {
      if (document.querySelector('[aria-modal="true"]')) return
      if (
        event.key === '/' &&
        !(event.target instanceof HTMLInputElement) &&
        !(event.target instanceof HTMLTextAreaElement) &&
        !(event.target instanceof HTMLSelectElement)
      ) {
        event.preventDefault()
        document.querySelector<HTMLInputElement>('[data-conversation-search]')?.focus()
      }
      if (event.key === 'Escape') {
        if (window.innerWidth < 1280) setDetailsOpen(false)
      }
    }
    document.addEventListener('keydown', listener)
    return () => document.removeEventListener('keydown', listener)
  }, [])
  useEffect(() => {
    const id = params.get('conversation')
    if (id) {
      setSelectedId(id)
      setMobileChat(true)
    }
  }, [params])
  useEffect(() => {
    setSalesConversationId(null)
    setSalesSuggestion(null)
  }, [selectedId])
  const conversations = useMemo(
    () => (data ? filterConversations(data, filters, categoryTree) : []),
    [categoryTree, data, filters],
  )
  const selected = data?.conversations.find((c) => c.id === selectedId)
  const customer = data?.customers.find((c) => c.id === selected?.customerId)
  useEffect(() => {
    if (!AI_ASSISTANT_ENABLED || !selected) {
      setAssistantConversationSettings(null)
      return
    }
    let active = true
    setAssistantConversationLoading(true)
    void inboxAssistantService
      .getConversationSettings(selected)
      .then((settings) => {
        if (active) setAssistantConversationSettings(settings)
      })
      .catch((cause: unknown) => {
        if (active) {
          setAssistantConversationSettings(null)
          notify(errorText(cause), 'error')
        }
      })
      .finally(() => {
        if (active) setAssistantConversationLoading(false)
      })
    return () => {
      active = false
    }
  }, [selected, assistantSettings?.mode, notify])
  useEffect(() => {
    if (!AI_ASSISTANT_ENABLED || APP_MODE !== 'live' || assistantSettings?.mode !== 'auto_reply')
      return
    let active = true
    let timer: ReturnType<typeof setTimeout> | null = null
    let failureCount = 0
    const schedule = () => {
      if (!active) return
      const delay = Math.min(5000 * 2 ** failureCount, 60000)
      timer = setTimeout(() => void processJobs(), delay)
    }
    const processJobs = async () => {
      if (!active) return
      if (document.hidden || pendingMutation.current) {
        schedule()
        return
      }
      try {
        const result = await inboxAssistantService.processDueJobs()
        if (!active) return
        failureCount = 0
        if (result.escalatedCount > 0) {
          setAssistantEscalations(await inboxAssistantService.listEscalations())
          notify(
            t(
              'Hội thoại đã được chuyển cho Leader tiếp nhận.',
              'A conversation was escalated to its team leader.',
            ),
          )
        }
        if (result.failures.length > 0)
          notify(
            t(
              `Trả lời tự động chưa gửi được (${result.failures[0].code}).`,
              `An automatic reply failed (${result.failures[0].code}).`,
            ),
            'error',
          )
        if (result.sentCount > 0) {
          const refreshed = await inboxService.load()
          if (active) setData(refreshed)
        }
      } catch (cause) {
        failureCount = Math.min(failureCount + 1, 4)
        if (active && failureCount === 1) notify(errorText(cause), 'error')
      } finally {
        schedule()
      }
    }
    const onVisibilityChange = () => {
      if (!document.hidden && active) {
        if (timer) clearTimeout(timer)
        schedule()
      }
    }
    schedule()
    document.addEventListener('visibilitychange', onVisibilityChange)
    return () => {
      active = false
      if (timer) clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisibilityChange)
    }
  }, [assistantSettings?.mode, notify, t])
  useEffect(() => {
    if (!AI_ASSISTANT_ENABLED || APP_MODE !== 'live') return
    let active = true
    const refreshEscalations = async () => {
      if (document.hidden) return
      try {
        const escalations = await inboxAssistantService.listEscalations()
        if (active) setAssistantEscalations(escalations)
      } catch (cause) {
        if (active) notify(errorText(cause), 'error')
      }
    }
    void refreshEscalations()
    const interval = setInterval(() => void refreshEscalations(), 30000)
    return () => {
      active = false
      clearInterval(interval)
    }
  }, [notify])
  const replaceConversation = (updated: Conversation) =>
    setData((old) =>
      old
        ? {
            ...old,
            conversations: old.conversations.map((c) => (c.id === updated.id ? updated : c)),
          }
        : old,
    )
  const runMutation = async <T,>(
    action: () => Promise<T>,
    apply: (result: T) => void,
    success: string,
  ) => {
    if (pendingMutation.current)
      throw new Error('Một thao tác đang được xử lý. Vui lòng thử lại sau.')
    pendingMutation.current = true
    setBusy(true)
    try {
      const result = await action()
      apply(result)
      notify(success)
    } catch (cause) {
      notify(errorText(cause), 'error')
      throw cause
    } finally {
      pendingMutation.current = false
      setBusy(false)
    }
  }
  const updateConversation = async (patch: ConversationPatch) => {
    if (!selectedId) return
    revisions.current.set(selectedId, (revisions.current.get(selectedId) || 0) + 1)
    await runMutation(
      () => inboxService.updateConversation(selectedId, patch),
      replaceConversation,
      'Đã cập nhật hội thoại.',
    )
  }
  const updateCustomer = async (patch: CustomerPatch) => {
    if (!customer) return
    await runMutation(
      () => inboxService.updateCustomer(customer.id, patch),
      (updated) =>
        setData((old) =>
          old
            ? { ...old, customers: old.customers.map((c) => (c.id === updated.id ? updated : c)) }
            : old,
        ),
      'Đã lưu thông tin khách hàng.',
    )
  }
  const send = async (input: SendMessageInput) => {
    if (!selectedId) return
    const channel = data?.conversations.find((item) => item.id === selectedId)?.channel
    revisions.current.set(selectedId, (revisions.current.get(selectedId) || 0) + 1)
    await runMutation(
      () => inboxService.sendMessage(selectedId, input),
      replaceConversation,
      input.type === 'note'
        ? 'Đã thêm ghi chú nội bộ.'
        : mode === 'demo'
          ? 'Đã gửi tin nhắn Demo trong trình duyệt.'
          : channel === 'telegram'
            ? t('Telegram đã xác nhận gửi tin nhắn.', 'Telegram confirmed the message was sent.')
            : 'API đã tiếp nhận tin nhắn.',
    )
  }
  const updateAssistantSettings = async (
    mode: AssistantSettings['mode'],
    knowledgeBase: string,
  ) => {
    const updated = await inboxAssistantService.updateSettings(mode, knowledgeBase)
    setAssistantSettings(updated)
    notify(t('Đã lưu cài đặt Trợ lý AI.', 'AI assistant settings saved.'))
  }
  const setAssistantEnabled = async (enabled: boolean) => {
    if (!selected) throw new Error(t('Chưa chọn hội thoại.', 'No conversation is selected.'))
    const updated = await inboxAssistantService.setConversationEnabled(selected, enabled)
    setAssistantConversationSettings(updated)
    notify(
      enabled
        ? t('Đã bật Trợ lý AI cho hội thoại.', 'AI assistant enabled for this conversation.')
        : t('Đã tắt Trợ lý AI cho hội thoại.', 'AI assistant disabled for this conversation.'),
    )
  }
  const generateAssistantSuggestion = async () => {
    if (!selected) throw new Error(t('Chưa chọn hội thoại.', 'No conversation is selected.'))
    return inboxAssistantService.generateSuggestion(selected)
  }
  const assistantControls: AssistantControls = {
    settings: assistantSettings,
    conversationSettings: assistantConversationSettings,
    escalations: assistantEscalations,
    loading: assistantSettingsLoading || assistantConversationLoading,
    canConfigure: isAdministrator(access),
    onUpdateSettings: updateAssistantSettings,
    onSetEnabled: setAssistantEnabled,
    onGenerate: generateAssistantSuggestion,
  }
  const selectConversation = (id: string) => {
    setSalesConversationId(null)
    setSelectedId(id)
    setMobileChat(true)
    setParams({ conversation: id }, { replace: true })
    const c = data?.conversations.find((item) => item.id === id)
    if (c?.unread && canManageInbox && !pendingMutation.current) {
      const revision = revisions.current.get(id) || 0
      void inboxService.updateConversation(id, { unread: 0 }).then(
        (updated) => {
          if ((revisions.current.get(id) || 0) !== revision) return
          setData((old) =>
            old
              ? {
                  ...old,
                  conversations: old.conversations.map((item) =>
                    item.id === id ? { ...item, unread: updated.unread } : item,
                  ),
                }
              : old,
          )
        },
        (cause) => notify(errorText(cause), 'error'),
      )
    }
  }
  const setView = (view: InboxView) => {
    setFilters({ ...initialFilters, view })
    setMobileChat(false)
  }
  const reset = async () => {
    try {
      await runMutation(
        async () => {
          if (!error && data) return inboxService.resetConversations()
          const restored = await inboxService.reset()
          setData(restored)
          await operationsService.reset()
          return restored
        },
        setData,
        'Đã khôi phục dữ liệu Demo ban đầu.',
      )
      setError('')
      setFilters(initialFilters)
      setSelectedId('conv-001')
      setSalesConversationId(null)
      clearDrafts(draftNamespace(mode, import.meta.env.VITE_API_BASE_URL))
      setWorkspaceEpoch((epoch) => epoch + 1)
      setParams({}, { replace: true })
      setModal(null)
    } catch {
      /* Error toast is displayed. */
    }
  }
  const moduleClick = (name: string) => {
    if (name !== 'Inbox' && MODULE_ROUTES[name]) {
      navigate(MODULE_ROUTES[name])
      return
    }
    if (name === 'Inbox') {
      setView('mine')
      setModal(null)
    } else setModal(name)
  }
  return (
    <div
      className={`app-shell ${isAdministrator(access) ? 'admin-navigation' : ''} ${detailsOpen ? 'details-visible' : ''} ${mobileChat ? 'show-mobile-chat' : ''}`}
    >
      <MainSidebar onModule={moduleClick} onHelp={() => setModal('help')} mode={mode} />
      <div className="main-area">
        <ChannelBar
          channel={filters.channel}
          onChannel={(channel) => {
            setFilters((old) => ({ ...old, channel }))
            setMobileChat(false)
          }}
          mode={mode}
          canManageConnections={canManageInbox}
          onConnections={() => {
            if (!pendingMutation.current) setModal('connections')
          }}
        />
        {loading ? (
          <LoadingSkeleton showInboxNavigation={false} />
        ) : error || !data ? (
          <div className="page-error">
            <div className="empty-icon">
              <CircleAlert size={30} />
            </div>
            <h2>{t('Không thể mở không gian làm việc', 'Unable to open workspace')}</h2>
            <p>
              {error
                ? translateMessage(error, locale)
                : t('Chưa tải được dữ liệu.', 'Data has not loaded yet.')}
            </p>
            <div>
              <button className="button button-primary" onClick={() => void load()}>
                {t('Thử lại', 'Try again')}
              </button>
              {mode === 'demo' && (
                <button className="button button-secondary" onClick={() => setModal('reset')}>
                  {t('Khôi phục dữ liệu Demo', 'Restore Demo data')}
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="inbox-layout">
            <ConversationList
              data={data}
              conversations={conversations}
              filters={filters}
              onFilters={(patch) => setFilters((old) => ({ ...old, ...patch }))}
              onView={setView}
              selectedId={selectedId}
              onSelect={selectConversation}
              onClear={() => setFilters({ ...initialFilters, view: filters.view })}
              categoryTree={categoryTree}
              categoryCatalogLoading={categoryCatalogLoading}
              categoryCatalogError={categoryCatalogError}
            />
            {selected && customer ? (
              <>
                <ConversationWorkspace
                  key={`${selected.id}:${workspaceEpoch}`}
                  conversation={selected}
                  customer={customer}
                  detailsOpen={detailsOpen}
                  busy={busy}
                  mode={mode}
                  canManage={canManageInbox}
                  canMessage={canMessage}
                  canTagQuickTags={canTagQuickTags}
                  canCreateQuote={canCreateQuote}
                  assistant={assistantControls}
                  onToggleDetails={() => setDetailsOpen(!detailsOpen)}
                  onBack={() => setMobileChat(false)}
                  onSelectConversation={(id) => {
                    setFilters({ ...initialFilters, view: 'all' })
                    selectConversation(id)
                  }}
                  onUpdate={updateConversation}
                  onSend={send}
                  onNotify={notify}
                  onCreateQuote={() => setModal(`quotation:${selected.id}`)}
                  onCreateDraft={(suggestion) => {
                    setSalesSuggestion(suggestion)
                    setSalesConversationId(selected.id)
                  }}
                />
                {detailsOpen && (
                  <>
                    <div className="details-overlay" onClick={() => setDetailsOpen(false)} />
                    <CustomerDetails
                      key={customer.id}
                      customer={customer}
                      conversation={selected}
                      onUpdateConversation={updateConversation}
                      onUpdateCustomer={updateCustomer}
                      onOpenSales={() => {
                        setSalesSuggestion(null)
                        setSalesConversationId(selected.id)
                      }}
                      onClose={() => setDetailsOpen(false)}
                      onNotify={notify}
                      busy={busy}
                      mode={mode}
                      canManageConversation={canManageInbox}
                      canEditCustomer={canEditCustomer}
                      canCreateOrder={canCreateOrder}
                    />
                  </>
                )}
                {salesConversationId === selected.id && (
                  <ConversationSales
                    conversation={selected}
                    customer={customer}
                    suggestion={salesSuggestion}
                    onNotify={notify}
                    onClose={() => {
                      setSalesSuggestion(null)
                      setSalesConversationId(null)
                    }}
                  />
                )}
              </>
            ) : (
              <main className="no-selection">
                <div className="empty-icon">
                  <Inbox size={34} />
                </div>
                <h2>{t('Sẵn sàng hỗ trợ khách hàng', 'Your next great conversation')}</h2>
                <p>
                  {t(
                    'Chọn một hội thoại để bắt đầu hỗ trợ khách hàng.',
                    'Select a conversation to start helping your customers.',
                  )}
                </p>
                {selectedId && (
                  <button
                    className="button button-secondary"
                    onClick={() => selectConversation(conversations[0]?.id || 'conv-001')}
                  >
                    {t('Mở hội thoại đầu tiên', 'Open first conversation')}
                  </button>
                )}
              </main>
            )}
          </div>
        )}
      </div>
      <div className="toast-container" aria-live="polite" aria-atomic="false">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`toast toast-${toast.kind}`}
            role={toast.kind === 'error' ? 'alert' : 'status'}
          >
            {toast.kind === 'success' ? <CheckCircle2 size={18} /> : <CircleAlert size={18} />}
            <span>{translateMessage(toast.text, locale)}</span>
            <button
              aria-label={t('Đóng thông báo', 'Dismiss notification')}
              className="icon-button"
              onClick={() => setToasts((old) => old.filter((item) => item.id !== toast.id))}
            >
              <X size={14} />
            </button>
          </div>
        ))}
      </div>
      {busy && (
        <div className="saving-indicator">
          <LoaderCircle size={12} className="spin" /> {t('Đang lưu', 'Saving')}
        </div>
      )}
      {modal &&
        (modal === `quotation:${selected?.id}` && selected && customer ? (
          <Suspense fallback={<LoadingSkeleton showInboxNavigation={false} />}>
            <QuotationBuilder
              key={selected.id}
              customer={customer}
              conversation={selected}
              onClose={() => setModal(null)}
              onNotify={notify}
            />
          </Suspense>
        ) : modal === 'connections' ? (
          <Suspense fallback={<LoadingSkeleton showInboxNavigation={false} />}>
            <ChannelConnections
              mode={mode}
              onClose={() => setModal(null)}
              onOpenIntegrations={
                canAccessModule('Admin', access) ? () => setModal('Settings') : undefined
              }
              onSynced={setData}
              onNotify={notify}
            />
          </Suspense>
        ) : (
          <Modal
            title={
              modal === 'help'
                ? t('Chào mừng đến với không gian làm việc', 'Welcome to your workspace')
                : modal === 'reset'
                  ? t('Đặt lại không gian Demo?', 'Reset Demo workspace?')
                  : modal === 'Settings'
                    ? t('Cài đặt không gian làm việc', 'Workspace settings')
                    : `${label(modal)} · SmartSales Suite`
            }
            wide={modal === 'Settings'}
            className={modal === 'Settings' ? 'integration-settings-modal' : ''}
            onClose={() => {
              if (!busy) setModal(null)
            }}
          >
            {modal === 'help' ? (
              <div className="help-content">
                <div className="help-symbol">
                  <Zap size={26} />
                </div>
                <h3>{t('Mọi hội thoại. Một không gian.', 'Every conversation. One workspace.')}</h3>
                <p>
                  {t(
                    'Gom tin nhắn từ sàn và mạng xã hội. Mở Nguồn tin nhắn để liên kết hoặc thử nhập mẫu; tạo đơn ngay trong hội thoại của khách.',
                    'Bring marketplace and social messages together. Open Message sources to connect or import samples, then create orders inside customer conversations.',
                  )}
                </p>
                <div className="help-item">
                  <Command size={16} />
                  <span>
                    <kbd>/</kbd> {t('Tìm kiếm hội thoại', 'Search conversations')} <br />
                    <kbd>Ctrl + Enter</kbd> {t('Gửi tin nhắn', 'Send message')}
                  </span>
                </div>
                <div className="mode-explanation">
                  <strong>
                    {mode === 'demo'
                      ? t('Bạn đang ở chế độ Demo', 'You are in Demo Mode')
                      : t('Bạn đang ở chế độ trực tiếp', 'You are in Live Mode')}
                  </strong>
                  <p>
                    {mode === 'demo'
                      ? t(
                          'Dữ liệu được lưu trên trình duyệt này. Kênh liên lạc, trạng thái gửi và Trợ lý AI đều là mô phỏng; không gửi tin đến khách hàng thực.',
                          'Data is saved in this browser. Channels, delivery status and AI Copilot are simulated; no messages are sent to real customers.',
                        )
                      : t(
                          'Dữ liệu được tải từ API đã cấu hình. Kết nối nhà cung cấp kênh phải được xác minh tại backend.',
                          'Data comes from the configured API. Channel provider connections must be verified by the backend.',
                        )}
                  </p>
                </div>
                <button className="button button-primary" onClick={() => setModal(null)}>
                  {t('Bắt đầu sử dụng', 'Let’s get started')} <Check size={15} />
                </button>
              </div>
            ) : modal === 'reset' ? (
              <div className="modal-body">
                <p>
                  {error || !data
                    ? t(
                        'Khôi phục toàn bộ dữ liệu Demo để sửa lỗi: hồ sơ khách hàng, hội thoại, đơn hàng, tồn kho, vận đơn và ticket sẽ trở về dữ liệu mẫu. Mọi thay đổi Demo sẽ bị xóa.',
                        'Recover all Demo data: customers, conversations, orders, stock, shipments and tickets will return to seed data. All Demo changes will be deleted.',
                      )
                    : t(
                        'Khôi phục 15 hội thoại ban đầu sẽ xóa tin nhắn, ghi chú hội thoại và bản nháp Demo. Hồ sơ khách hàng, đơn hàng, vận đơn và ticket được giữ nguyên.',
                        'Restoring the original 15 conversations deletes Demo messages, conversation notes and drafts. Customer profiles, orders, shipments and tickets are preserved.',
                      )}
                </p>
                <div className="modal-actions">
                  <button
                    className="button button-secondary"
                    disabled={busy}
                    onClick={() => setModal(null)}
                  >
                    {t('Hủy', 'Cancel')}
                  </button>
                  <button
                    className="button button-danger"
                    disabled={busy}
                    onClick={() => void reset()}
                  >
                    <RotateCcw size={14} />
                    {t('Đặt lại dữ liệu Demo', 'Reset Demo data')}
                  </button>
                </div>
              </div>
            ) : modal === 'Settings' ? (
              <div className="modal-body">
                <IntegrationSettingsPanel onManageChannels={() => setModal('connections')} />
                {mode === 'demo' && (
                  <button className="button button-secondary" onClick={() => setModal('reset')}>
                    <RotateCcw size={14} /> {t('Đặt lại dữ liệu Demo', 'Reset Demo data')}
                  </button>
                )}
              </div>
            ) : (
              <div className="modal-body module-preview">
                <div className="empty-icon">
                  <MessageSquare size={28} />
                </div>
                <h3>
                  {t(`${label(modal)} nằm trong kế hoạch phát triển`, `${modal} is on the roadmap`)}
                </h3>
                <p>
                  {t(
                    'Phân hệ này sẽ được triển khai trong các giai đoạn tiếp theo. Hộp thư đa kênh hiện đã sẵn sàng để trải nghiệm ở chế độ Demo.',
                    'This module is planned for upcoming sprints. Omnichannel Inbox is available to explore in Demo Mode.',
                  )}
                </p>
                <button className="button button-primary" onClick={() => setModal(null)}>
                  {t('Quay lại hộp thư', 'Back to Inbox')}
                </button>
              </div>
            )}
          </Modal>
        ))}
    </div>
  )
}
