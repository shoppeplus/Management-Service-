import { AlertCircle, Check, CheckCheck, Clock3, LockKeyhole, Sparkles } from 'lucide-react'
import type { Customer, Message } from '../../../types/inbox'
import { formatTime } from '../../../lib/inbox'
import { Avatar } from '../../shared'
import { useI18n } from '../../../i18n'
import { AttachmentPreview } from './AttachmentPreview'

export function MessageBubble({ message, customer }: { message: Message; customer: Customer }) {
  const { locale, t } = useI18n()
  return (
    <article className={`message-row message-${message.type}`}>
      {message.type === 'incoming' && <Avatar customer={customer} size="small" />}
      <div className="message-content">
        {message.type === 'note' && (
          <span className="note-label">
            <LockKeyhole size={11} /> {t('Ghi chú nội bộ', 'Internal note')} ·{' '}
            {message.authorName || 'Linh Nguyễn'}
          </span>
        )}
        {message.type === 'incoming' && <span className="message-author">{customer.name}</span>}
        {message.type === 'outgoing' && message.origin === 'ai' && (
          <span className="message-author ai-message-label">
            <Sparkles size={12} />
            {t('Trợ lý AI đã gửi', 'AI assistant sent')} · {formatTime(message.sentAt, locale)} -{' '}
            {new Date(message.sentAt).toLocaleDateString(locale === 'vi' ? 'vi-VN' : 'en-GB', {
              day: '2-digit',
              month: '2-digit',
            })}
          </span>
        )}
        <div className="message-bubble">
          {message.text && <p>{message.text}</p>}
          {message.attachments?.map((a) => (
            <AttachmentPreview key={a.id} attachment={a} />
          ))}
        </div>
        <span className="message-time">
          <time dateTime={message.sentAt}>{formatTime(message.sentAt, locale)}</time>
          {message.type === 'outgoing' && (
            <span
              aria-label={
                message.deliveryStatus === 'pending'
                  ? t('Đang chờ xác nhận gửi', 'Sending')
                  : message.deliveryStatus === 'failed'
                    ? t('Gửi thất bại hoặc chưa xác nhận', 'Failed or not confirmed')
                    : message.delivery === 'read'
                      ? t('Đã xem', 'read')
                      : message.delivery === 'delivered'
                        ? t('Đã nhận', 'delivered')
                        : t('Đã gửi', 'sent')
              }
              title={
                message.deliveryStatus === 'pending'
                  ? t('Đang chờ xác nhận gửi', 'Sending')
                  : message.deliveryStatus === 'failed'
                    ? t('Gửi thất bại hoặc chưa xác nhận', 'Failed or not confirmed')
                    : message.delivery === 'read'
                      ? t('Đã xem', 'read')
                      : message.delivery === 'delivered'
                        ? t('Đã nhận', 'delivered')
                        : t('Đã gửi', 'sent')
              }
            >
              {message.deliveryStatus === 'pending' ? (
                <Clock3 size={13} />
              ) : message.deliveryStatus === 'failed' ? (
                <AlertCircle size={13} className="text-red-600" />
              ) : message.delivery === 'read' ? (
                <CheckCheck size={13} className="read-receipt" />
              ) : message.delivery === 'delivered' ? (
                <CheckCheck size={13} />
              ) : (
                <Check size={13} />
              )}
            </span>
          )}
        </span>
      </div>
      {message.type === 'outgoing' && <span className="message-agent-avatar">LN</span>}
    </article>
  )
}
