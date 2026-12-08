import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import type { InboxData, InboxView } from '../../../types/inbox'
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
import { useI18n } from '../../../i18n'
import { MODULE_ROUTES } from '../../../lib/routes'
import { canAccessModule, isAdministrator, useAppAccess } from '../../../lib/access'
import { InboxPageWorkspace } from './InboxPageWorkspace'
import { InboxPageOverlays } from './InboxPageOverlays'
import { useInboxActions } from './useInboxActions'
import { useInboxAssistantSync } from './useInboxAssistantSync'
import { useInboxKeyboardShortcuts } from './useInboxKeyboardShortcuts'
import { useInboxPolling } from './useInboxPolling'

const initialFilters: InboxFilters = {
  search: '',
  status: 'all',
  channel: 'all',
  assignee: 'all',
  view: 'all',
  tenure: 'all',
  potentialStatus: 'all',
}
type Toast = { id: number; text: string; kind: 'success' | 'error' }
const errorText = (error: unknown) =>
  error instanceof Error ? error.message : 'Không thể thực hiện thao tác. Vui lòng thử lại.'

export default function InboxPage() {
  const navigate = useNavigate()
  const { t } = useI18n()
  const access = useAppAccess()
  const canManageInbox = access.permissions.includes('inbox.manage')
  const canMessage = access.permissions.includes('inbox.message')
  const canEditCustomer = access.permissions.includes('customers.manage')
  const canRatePotential =
    access.permissions.includes('inbox.message') || access.permissions.includes('crm.manage')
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
  const [workspaceEpoch, setWorkspaceEpoch] = useState(0)
  const resolvedEscalationIds = useRef(new Set<string>())
  const [modal, setModal] = useState<string | null>(null)
  const [toasts, setToasts] = useState<Toast[]>([])
  const toastCounter = useRef(0)
  const pendingMutation = useRef(false)
  const snapshotRevision = useRef(0)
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
  useInboxPolling({
    data,
    loading,
    selectedId,
    pendingMutation,
    snapshotRevision,
    notify,
    setData,
    setError,
  })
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
  useInboxKeyboardShortcuts(setDetailsOpen)
  useEffect(() => {
    const id = params.get('conversation')
    if (id) {
      setSelectedId(id)
      setMobileChat(true)
    }
  }, [params])
  useEffect(() => {
    setSalesConversationId(null)
  }, [selectedId])
  const conversations = useMemo(
    () => (data ? filterConversations(data, filters, categoryTree) : []),
    [categoryTree, data, filters],
  )
  const selected = data?.conversations.find((c) => c.id === selectedId)
  const customer = data?.customers.find((c) => c.id === selected?.customerId)
  const assistantSync = useInboxAssistantSync({
    selected,
    mode,
    notify,
    translate: t,
    setData,
    resolvedEscalationIds,
    pendingMutation,
    snapshotRevision,
  })
  const actions = useInboxActions({
    selected,
    selectedId,
    customer,
    mode,
    canConfigureAssistant: isAdministrator(access),
    translate: t,
    notify,
    setData,
    pendingMutation,
    snapshotRevision,
    revisions,
    resolvedEscalationIds,
    assistantSync,
  })
  const {
    busy,
    assistantControls,
    updateConversation,
    updateCustomer,
    updateCustomerPotential,
    send,
    runMutation,
  } = actions
  const selectConversation = (id: string) => {
    setSalesConversationId(null)
    setSelectedId(id)
    setMobileChat(true)
    setParams({ conversation: id }, { replace: true })
    const c = data?.conversations.find((item) => item.id === id)
    if (c?.unread && canManageInbox && !pendingMutation.current) {
      snapshotRevision.current += 1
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
    <>
      <InboxPageWorkspace
        adminNavigation={isAdministrator(access)}
        mobileChat={mobileChat}
        workspaceEpoch={workspaceEpoch}
        mode={mode}
        onModule={moduleClick}
        onHelp={() => setModal('help')}
        onRetry={() => void load()}
        onOpenReset={() => setModal('reset')}
        filters={filters}
        onChannel={(channel) => {
          setFilters((old) => ({ ...old, channel }))
          setMobileChat(false)
        }}
        canManageConnections={canManageInbox}
        onConnections={() => {
          if (!pendingMutation.current) setModal('connections')
        }}
        loading={loading}
        error={error}
        data={data}
        conversations={conversations}
        onFilters={(patch) => setFilters((old) => ({ ...old, ...patch }))}
        onView={setView}
        selectedId={selectedId}
        onSelect={selectConversation}
        onClear={() => setFilters({ ...initialFilters, view: filters.view })}
        categoryTree={categoryTree}
        categoryCatalogLoading={categoryCatalogLoading}
        categoryCatalogError={categoryCatalogError}
        selected={selected}
        customer={customer}
        detailsOpen={detailsOpen}
        busy={busy}
        canManageInbox={canManageInbox}
        canMessage={canMessage}
        canTagQuickTags={canTagQuickTags}
        canCreateQuote={canCreateQuote}
        assistant={assistantControls}
        onToggleDetails={() => setDetailsOpen(!detailsOpen)}
        onBack={() => setMobileChat(false)}
        onSelectRelatedConversation={(id) => {
          setFilters({ ...initialFilters, view: 'all' })
          selectConversation(id)
        }}
        onUpdateConversation={updateConversation}
        onSend={send}
        onNotify={notify}
        onCreateQuote={() => setModal(`quotation:${selected?.id}`)}
        onUpdateCustomer={updateCustomer}
        onUpdateCustomerPotential={updateCustomerPotential}
        onOpenSales={() => {
          if (selected) setSalesConversationId(selected.id)
        }}
        onCloseDetails={() => setDetailsOpen(false)}
        canEditCustomer={canEditCustomer}
        canRatePotential={canRatePotential}
        canCreateOrder={canCreateOrder}
        salesConversationId={salesConversationId}
        onCloseSales={() => setSalesConversationId(null)}
      />
      <InboxPageOverlays
        toasts={toasts}
        onDismissToast={(id) => setToasts((old) => old.filter((item) => item.id !== id))}
        busy={busy}
        modal={modal}
        onSetModal={setModal}
        error={error}
        data={data}
        selected={selected}
        customer={customer}
        mode={mode}
        onReset={() => void reset()}
        onNotify={notify}
        setData={setData}
      />
    </>
  )
}
