import { useEffect, useMemo, useState } from 'react'
import {
  ChevronDown,
  ChevronRight,
  Clock3,
  ExternalLink,
  History,
  Plus,
  ShieldCheck,
  X,
} from 'lucide-react'
import type { Conversation, ConversationPatch, Customer, CustomerPatch } from '../types/inbox'
import type { CustomerPotentialStatus } from '../lib/customerClassification'
import { extractCustomerProfileCandidates } from '../lib/customerProfileExtraction'
import { useI18n } from '../i18n'
import EditCustomerModal from './EditCustomerModal'
import { errorText } from './customerEditError'
import CustomerProfileSection from './CustomerProfileSection'
import { CD } from './customerDetailsClasses'

interface Props {
  customer: Customer
  newCustomerWindowDays: number
  conversation: Conversation
  onUpdateConversation: (patch: ConversationPatch) => Promise<void>
  onUpdateCustomer: (patch: CustomerPatch) => Promise<void>
  onUpdateCustomerPotential: (status: CustomerPotentialStatus) => Promise<void>
  onOpenSales: () => void
  onClose: () => void
  onNotify: (message: string, kind?: 'success' | 'error') => void
  busy: boolean
  mode: 'demo' | 'live'
  canManageConversation: boolean
  canEditCustomer: boolean
  canRatePotential: boolean
  canCreateOrder: boolean
}

const dateLabel = (date: string, locale: 'vi' | 'en') =>
  new Intl.DateTimeFormat(locale === 'vi' ? 'vi-VN' : 'en-GB', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(date))
export default function CustomerDetails({
  customer,
  newCustomerWindowDays,
  conversation,
  onUpdateConversation,
  onUpdateCustomer,
  onUpdateCustomerPotential,
  onOpenSales,
  onClose,
  onNotify,
  busy,
  mode,
  canManageConversation,
  canEditCustomer,
  canRatePotential,
  canCreateOrder,
}: Props) {
  const { t, label, locale } = useI18n()
  const [editing, setEditing] = useState(false)
  const [extracting, setExtracting] = useState(false)
  const [tag, setTag] = useState('')
  const [historyOpen, setHistoryOpen] = useState(false)
  const [now, setNow] = useState(() => Date.now())
  const profileCandidates = useMemo(
    () => extractCustomerProfileCandidates(conversation.messages),
    [conversation.messages],
  )
  useEffect(() => {
    const interval = window.setInterval(() => {
      if (!document.hidden) setNow(Date.now())
    }, 60_000)
    return () => window.clearInterval(interval)
  }, [])
  const update = async (patch: ConversationPatch) => {
    try {
      await onUpdateConversation(patch)
    } catch (error) {
      onNotify(errorText(error, locale), 'error')
    }
  }
  const done = conversation.status === 'resolved' || conversation.status === 'closed'
  const remaining = new Date(conversation.dueAt).getTime() - now
  const duration = Math.max(0, Math.ceil(Math.abs(remaining) / 60_000))
  const durationLabel =
    duration >= 60
      ? t(
          `${Math.floor(duration / 60)} giờ ${duration % 60} phút`,
          `${Math.floor(duration / 60)}h ${duration % 60}m`,
        )
      : t(`${duration} phút`, `${duration}m`)
  const addTag = async (event: React.FormEvent) => {
    event.preventDefault()
    const value = tag.trim().replace(/^#/, '')
    if (!value) return
    if (conversation.tags.some((existing) => existing.toLowerCase() === value.toLowerCase())) {
      onNotify(t('Nhãn này đã tồn tại.', 'This tag already exists.'), 'error')
      return
    }
    if (conversation.tags.length >= 10) {
      onNotify(
        t('Tối đa 10 nhãn cho mỗi hội thoại.', 'A conversation can have up to 10 tags.'),
        'error',
      )
      return
    }
    try {
      await onUpdateConversation({ tags: [...conversation.tags, value] })
      setTag('')
    } catch (error) {
      onNotify(errorText(error, locale), 'error')
    }
  }
  const localDate = (() => {
    const value = new Date(conversation.dueAt)
    return new Date(value.getTime() - value.getTimezoneOffset() * 60_000).toISOString().slice(0, 16)
  })()
  return (
    <aside className={CD.aside} aria-label={t('Thông tin khách hàng', 'Customer details')}>
      <div className={CD.panelHeading}>
        <h2>{t('Thông tin khách hàng', 'Customer details')}</h2>
        <button
          className="icon-button"
          aria-label={t('Ẩn thông tin khách hàng', 'Hide customer details')}
          title={t('Ẩn thông tin khách hàng', 'Hide customer details')}
          onClick={onClose}
        >
          <X size={17} />
        </button>
      </div>
      <div className={CD.scroll}>
        <section className={CD.section}>
          <h3 className={CD.sectionHeading}>{t('Hội thoại', 'Conversation')}</h3>
          <div className={CD.detailRow}>
            <span>{t('Loại', 'Type')}</span>
            <span>{t('Hỗ trợ khách hàng', 'Customer support')}</span>
          </div>
          <div className={CD.detailRow}>
            <label htmlFor="detail-status">{t('Trạng thái', 'Status')}</label>
            {canManageConversation ? (
              <select
                id="detail-status"
                disabled={busy}
                value={conversation.status}
                onChange={(event) =>
                  update({ status: event.target.value as Conversation['status'] })
                }
              >
                {['open', 'pending', 'resolved', 'closed'].map((status) => (
                  <option key={status} value={status}>
                    {label(status[0].toUpperCase() + status.slice(1))}
                  </option>
                ))}
              </select>
            ) : (
              <span>
                {label(conversation.status[0].toUpperCase() + conversation.status.slice(1))}
              </span>
            )}
          </div>
          <div className={CD.detailRow}>
            <label htmlFor="detail-priority">{t('Ưu tiên', 'Priority')}</label>
            {canManageConversation ? (
              <select
                id="detail-priority"
                disabled={busy}
                value={conversation.priority}
                onChange={(event) =>
                  update({ priority: event.target.value as Conversation['priority'] })
                }
              >
                {['low', 'normal', 'high', 'urgent'].map((priority) => (
                  <option key={priority} value={priority}>
                    {label(priority[0].toUpperCase() + priority.slice(1))}
                  </option>
                ))}
              </select>
            ) : (
              <span>
                {label(conversation.priority[0].toUpperCase() + conversation.priority.slice(1))}
              </span>
            )}
          </div>
          <div className={CD.detailRow}>
            <label htmlFor="detail-due">{t('Hạn xử lý', 'Due date')}</label>
            {canManageConversation ? (
              <input
                id="detail-due"
                className={CD.dueDateInput}
                aria-label={t('Hạn xử lý hội thoại', 'Conversation due date')}
                type="datetime-local"
                value={localDate}
                disabled={busy}
                onChange={(event) => {
                  if (event.target.value)
                    update({ dueAt: new Date(event.target.value).toISOString() })
                }}
              />
            ) : (
              <span>{dateLabel(conversation.dueAt, locale)}</span>
            )}
          </div>
          {conversation.sourceUrl && /^https?:\/\//.test(conversation.sourceUrl) && (
            <div className={CD.detailRow}>
              <span>{t('Nguồn', 'Source')}</span>
              <a
                className={CD.sourceLink}
                href={conversation.sourceUrl}
                target="_blank"
                rel="noreferrer"
              >
                {t('Xem nguồn', 'View source')} <ExternalLink size={12} />
              </a>
            </div>
          )}
          <div
            className={CD.slaCard(done ? 'resolved' : remaining < 0 ? 'overdue' : 'ok')}
            title={`${t('Hạn chót', 'Deadline')}: ${dateLabel(conversation.dueAt, locale)}`}
          >
            <div className={CD.slaHeader(!done && remaining < 0)}>
              <ShieldCheck size={15} />
              <strong>
                {done
                  ? t('Đã hoàn tất SLA', 'SLA completed')
                  : remaining < 0
                    ? t('SLA quá hạn', 'SLA overdue')
                    : t('SLA phản hồi', 'Response SLA')}
                <span>
                  {done
                    ? t('Hội thoại đã xử lý', 'Conversation resolved')
                    : remaining < 0
                      ? t(`Quá hạn ${durationLabel}`, `Overdue by ${durationLabel}`)
                      : t(`Còn ${durationLabel}`, `${durationLabel} remaining`)}
                </span>
              </strong>
              <span className={CD.slaIndicator(!done && remaining < 0)} />
            </div>
            {mode === 'demo' && (
              <small>
                {t(
                  'Demo · hạn phản hồi theo dữ liệu mẫu',
                  'Demo · response deadline from sample data',
                )}
              </small>
            )}
          </div>
        </section>
        <CustomerProfileSection
          customer={customer}
          newCustomerWindowDays={newCustomerWindowDays}
          onUpdateCustomerPotential={onUpdateCustomerPotential}
          onOpenSales={onOpenSales}
          busy={busy}
          canEditCustomer={canEditCustomer}
          canRatePotential={canRatePotential}
          canCreateOrder={canCreateOrder}
          onEdit={(extract) => {
            setExtracting(extract)
            setEditing(true)
          }}
        />
        <section className={CD.section}>
          <h3 className={CD.sectionHeading}>
            {t('Nhãn', 'Tags')} <span>{conversation.tags.length}</span>
          </h3>
          <div className={CD.tagList}>
            {conversation.tags.map((value) => (
              <span className={CD.tag} key={value}>
                {value}
                {canManageConversation && (
                  <button
                    className={CD.tagRemove}
                    aria-label={t(`Xóa nhãn ${value}`, `Remove tag ${value}`)}
                    disabled={busy}
                    onClick={() =>
                      update({ tags: conversation.tags.filter((item) => item !== value) })
                    }
                  >
                    <X size={11} />
                  </button>
                )}
              </span>
            ))}
            {conversation.tags.length === 0 && (
              <span className={CD.muted}>{t('Chưa có nhãn', 'No tags yet')}</span>
            )}
          </div>
          {canManageConversation && (
            <form className={CD.tagForm} onSubmit={addTag}>
              <input
                className={CD.tagInput}
                aria-label={t('Nhãn mới', 'New tag')}
                placeholder={t('Thêm nhãn…', 'Add a tag…')}
                value={tag}
                maxLength={30}
                disabled={busy}
                onChange={(event) => setTag(event.target.value)}
              />
              <button
                className="icon-button"
                aria-label={t('Thêm nhãn', 'Add tag')}
                title={t('Thêm nhãn', 'Add tag')}
                disabled={busy || !tag.trim()}
              >
                <Plus size={15} />
              </button>
            </form>
          )}
        </section>
        <section className={CD.section}>
          <button
            className={CD.historyToggle}
            aria-expanded={historyOpen}
            onClick={() => setHistoryOpen(!historyOpen)}
          >
            <span>
              <History size={14} /> {t('Lịch sử tương tác', 'Interaction history')}
            </span>
            {historyOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
          </button>
          {historyOpen && (
            <ol className={CD.interactionList}>
              {conversation.messages
                .slice(-5)
                .reverse()
                .map((message) => (
                  <li className={CD.interactionEvent} key={message.id}>
                    <Clock3 size={12} />
                    <div>
                      <strong>
                        {message.type === 'incoming'
                          ? t('Tin nhắn khách hàng', 'Customer message')
                          : message.type === 'note'
                            ? t('Ghi chú nội bộ', 'Internal note')
                            : t('Nhân viên phản hồi', 'Agent reply')}
                      </strong>
                      <span>{message.text.slice(0, 65) || t('Tệp đính kèm', 'Attachment')}</span>
                      <time dateTime={message.sentAt}>{dateLabel(message.sentAt, locale)}</time>
                    </div>
                  </li>
                ))}
            </ol>
          )}
        </section>
      </div>
      {editing && canEditCustomer && (
        <EditCustomerModal
          customer={customer}
          busy={busy}
          onClose={() => {
            setEditing(false)
            setExtracting(false)
          }}
          onSave={onUpdateCustomer}
          suggestions={extracting ? profileCandidates : {}}
          showSuggestions={extracting}
        />
      )}
    </aside>
  )
}
