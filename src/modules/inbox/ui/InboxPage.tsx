import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import type { InboxData, InboxView } from '../../../types/inbox'
import { APP_MODE, inboxService } from '../../../services/inboxService'
import { operationsService } from '../../operations/service'
import { filterConversations } from '../domain'
import type { InboxFilters } from '../domain'
import { useCatalogCategoryTree } from '../../../lib/useCatalogCategoryTree'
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

import { ToastHost, type NoticeHandler } from '../../../components/ToastHost'
const initialFilters: InboxFilters = {
  search: '',
  status: 'all',
  channel: 'all',
  assignee: 'all',
  view: 'all',
  tenure: 'all',
  potentialStatus: 'all',
}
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
  const {
    tree: categoryTree,
    loading: categoryCatalogLoading,
    error: categoryCatalogError,
  } = useCatalogCategoryTree()
  const [filters, setFilters] = useState<InboxFilters>(initialFilters)
  const [params, setParams] = useSearchParams()
  const requestedId = params.get('conversation')
  const selectedId =
    requestedId ?? (APP_MODE === 'demo' ? (data?.conversations[0]?.id ?? null) : null)
  const clearConversation = useCallback(() => {
    if (!params.has('conversation')) return
    const next = new URLSearchParams(params)
    next.delete('conversation')
    setParams(next, { replace: true })
  }, [params, setParams])
  const [detailsOpen, setDetailsOpen] = useState(() => window.innerWidth >= 1280)
  const [salesConversationId, setSalesConversationId] = useState<string | null>(null)
  const [workspaceEpoch, setWorkspaceEpoch] = useState(0)
  const resolvedEscalationIds = useRef(new Set<string>())
  const [modal, setModal] = useState<string | null>(null)
  const toastRef = useRef<NoticeHandler>(() => undefined)
  const pendingMutation = useRef(false)
  const snapshotRevision = useRef(0)
  const revisions = useRef(new Map<string, number>())
  const mode = APP_MODE
  const notify = useCallback<NoticeHandler>((text, kind) => toastRef.current(text, kind), [])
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
  useInboxKeyboardShortcuts(setDetailsOpen)
  useEffect(() => {
    setSalesConversationId(null)
  }, [selectedId])
  const conversations = useMemo(
    () => (data ? filterConversations(data, filters, categoryTree) : []),
    [categoryTree, data, filters],
  )
  const selected = data?.conversations.find((c) => c.id === selectedId)
  const customer = data?.customers.find((c) => c.id === selected?.customerId)
  useEffect(() => {
    if (requestedId === null || loading || error || !data || (selected && customer)) return
    clearConversation()
    notify(
      t(
        'Hội thoại không còn khả dụng. Vui lòng chọn hội thoại khác.',
        'This conversation is unavailable. Please select another one.',
      ),
      'error',
    )
  }, [requestedId, loading, error, data, selected, customer, clearConversation, notify, t])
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
    const c = data?.conversations.find((item) => item.id === id)
    if (!c || !data?.customers.some((item) => item.id === c.customerId)) return
    setSalesConversationId(null)
    const next = new URLSearchParams(params)
    next.set('conversation', id)
    setParams(next, { replace: true })
    if (c.unread && canManageInbox && !pendingMutation.current) {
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
    clearConversation()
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
        mobileChat={Boolean(requestedId && selected && customer)}
        workspaceEpoch={workspaceEpoch}
        mode={mode}
        onModule={moduleClick}
        onHelp={() => setModal('help')}
        onRetry={() => void load()}
        onOpenReset={() => setModal('reset')}
        filters={filters}
        onChannel={(channel) => {
          setFilters((old) => ({ ...old, channel }))
          clearConversation()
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
        onBack={clearConversation}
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
      <ToastHost notifyRef={toastRef} duration={5000} translate />
      <InboxPageOverlays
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
