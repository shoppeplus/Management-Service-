import { CircleAlert, Inbox } from 'lucide-react'
import { ChannelBar, MainSidebar } from '../../../components/Navigation'
import { ConversationList } from '../../../components/ConversationList'
import { ConversationWorkspace } from '../../../components/ConversationWorkspace'
import ConversationSales from '../../../components/ConversationSales'
import CustomerDetails from '../../../components/CustomerDetails'
import { LoadingSkeleton } from '../../../components/LoadingSkeleton'
import { useI18n, translateMessage } from '../../../i18n'
import type { AssistantControls } from '../types'
import type {
  Conversation,
  ConversationPatch,
  Customer,
  CustomerPatch,
  CustomerPotentialStatus,
  InboxData,
  InboxView,
  SendMessageInput,
} from '../../../types/inbox'
import type { InboxFilters } from '../../../lib/inbox'
import { productCategoryTreeFromProducts } from '../../../lib/productCategories'
import { INBOX_SHELL } from '../../../components/inboxListClasses'

type Props = {
  adminNavigation: boolean
  mobileChat: boolean
  workspaceEpoch: number
  mode: 'demo' | 'live'
  onModule: (name: string) => void
  onHelp: () => void
  onRetry: () => void
  onOpenReset: () => void
  filters: InboxFilters
  onChannel: (channel: InboxFilters['channel']) => void
  canManageConnections: boolean
  onConnections: () => void
  loading: boolean
  error: string
  data: InboxData | null
  conversations: Conversation[]
  onFilters: (patch: Partial<InboxFilters>) => void
  onView: (view: InboxView) => void
  selectedId: string | null
  onSelect: (id: string) => void
  onClear: () => void
  categoryTree: ReturnType<typeof productCategoryTreeFromProducts>
  categoryCatalogLoading: boolean
  categoryCatalogError: string
  selected?: Conversation
  customer?: Customer
  detailsOpen: boolean
  busy: boolean
  canManageInbox: boolean
  canMessage: boolean
  canTagQuickTags: boolean
  canCreateQuote: boolean
  assistant: AssistantControls
  onToggleDetails: () => void
  onBack: () => void
  onSelectRelatedConversation: (id: string) => void
  onUpdateConversation: (patch: ConversationPatch) => Promise<void>
  onSend: (input: SendMessageInput) => Promise<void>
  onNotify: (text: string, kind?: 'success' | 'error') => void
  onCreateQuote: () => void
  onUpdateCustomer: (patch: CustomerPatch) => Promise<void>
  onUpdateCustomerPotential: (status: CustomerPotentialStatus) => Promise<void>
  onOpenSales: () => void
  onCloseDetails: () => void
  canEditCustomer: boolean
  canRatePotential: boolean
  canCreateOrder: boolean
  salesConversationId: string | null
  onCloseSales: () => void
}

export function InboxPageWorkspace({
  adminNavigation,
  mobileChat,
  workspaceEpoch,
  mode,
  onModule,
  onHelp,
  onRetry,
  onOpenReset,
  filters,
  onChannel,
  canManageConnections,
  onConnections,
  loading,
  error,
  data,
  conversations,
  onFilters,
  onView,
  selectedId,
  onSelect,
  onClear,
  categoryTree,
  categoryCatalogLoading,
  categoryCatalogError,
  selected,
  customer,
  detailsOpen,
  busy,
  canManageInbox,
  canMessage,
  canTagQuickTags,
  canCreateQuote,
  assistant,
  onToggleDetails,
  onBack,
  onSelectRelatedConversation,
  onUpdateConversation,
  onSend,
  onNotify,
  onCreateQuote,
  onUpdateCustomer,
  onUpdateCustomerPotential,
  onOpenSales,
  onCloseDetails,
  canEditCustomer,
  canRatePotential,
  canCreateOrder,
  salesConversationId,
  onCloseSales,
}: Props) {
  const { t, locale } = useI18n()
  return (
    <div
      className={`app-shell ${adminNavigation ? 'admin-navigation' : ''} ${detailsOpen ? 'details-visible' : ''} ${mobileChat ? 'show-mobile-chat' : ''}`}
    >
      <MainSidebar onModule={onModule} onHelp={onHelp} mode={mode} />
      <div className="main-area">
        <ChannelBar
          channel={filters.channel}
          onChannel={onChannel}
          mode={mode}
          canManageConnections={canManageConnections}
          onConnections={onConnections}
        />
        {loading ? (
          <LoadingSkeleton showInboxNavigation={false} />
        ) : error || !data ? (
          <div className={INBOX_SHELL.pageError}>
            <div className={INBOX_SHELL.emptyIcon}>
              <CircleAlert size={30} />
            </div>
            <h2>{t('Không thể mở không gian làm việc', 'Unable to open workspace')}</h2>
            <p>
              {error
                ? translateMessage(error, locale)
                : t('Chưa tải được dữ liệu.', 'Data has not loaded yet.')}
            </p>
            <div>
              <button className="button button-primary" onClick={onRetry}>
                {t('Thử lại', 'Try again')}
              </button>
              {mode === 'demo' && (
                <button className="button button-secondary" onClick={onOpenReset}>
                  {t('Khôi phục dữ liệu Demo', 'Restore Demo data')}
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className={INBOX_SHELL.layout(detailsOpen)}>
            <ConversationList
              data={data}
              conversations={conversations}
              filters={filters}
              onFilters={onFilters}
              onView={onView}
              selectedId={selectedId}
              onSelect={onSelect}
              onClear={onClear}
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
                  newCustomerWindowDays={data.newCustomerWindowDays}
                  detailsOpen={detailsOpen}
                  busy={busy}
                  mode={mode}
                  canManage={canManageInbox}
                  canMessage={canMessage}
                  canTagQuickTags={canTagQuickTags}
                  canCreateQuote={canCreateQuote}
                  assistant={assistant}
                  onToggleDetails={onToggleDetails}
                  onBack={onBack}
                  onSelectConversation={onSelectRelatedConversation}
                  onUpdate={onUpdateConversation}
                  onSend={onSend}
                  onNotify={onNotify}
                  onCreateQuote={onCreateQuote}
                />
                {detailsOpen && (
                  <>
                    <div className={INBOX_SHELL.detailsOverlay} onClick={onCloseDetails} />
                    <CustomerDetails
                      key={customer.id}
                      customer={customer}
                      newCustomerWindowDays={data.newCustomerWindowDays}
                      conversation={selected}
                      onUpdateConversation={onUpdateConversation}
                      onUpdateCustomer={onUpdateCustomer}
                      onUpdateCustomerPotential={onUpdateCustomerPotential}
                      onOpenSales={onOpenSales}
                      onClose={onCloseDetails}
                      onNotify={onNotify}
                      busy={busy}
                      mode={mode}
                      canManageConversation={canManageInbox}
                      canEditCustomer={canEditCustomer}
                      canRatePotential={canRatePotential}
                      canCreateOrder={canCreateOrder}
                    />
                  </>
                )}
                {salesConversationId === selected.id && (
                  <ConversationSales
                    conversation={selected}
                    customer={customer}
                    onNotify={onNotify}
                    onClose={onCloseSales}
                  />
                )}
              </>
            ) : (
              <main className={INBOX_SHELL.noSelection}>
                <div className={INBOX_SHELL.emptyIcon}>
                  <Inbox size={34} />
                </div>
                <h2 className={INBOX_SHELL.emptyHeading}>
                  {t('Sẵn sàng hỗ trợ khách hàng', 'Your next great conversation')}
                </h2>
                <p className={INBOX_SHELL.emptyBody}>
                  {t(
                    'Chọn một hội thoại để bắt đầu hỗ trợ khách hàng.',
                    'Select a conversation to start helping your customers.',
                  )}
                </p>
                {conversations.length > 0 && (
                  <button
                    className="button button-secondary"
                    onClick={() => onSelect(conversations[0].id)}
                  >
                    {t('Mở hội thoại đầu tiên', 'Open first conversation')}
                  </button>
                )}
              </main>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
