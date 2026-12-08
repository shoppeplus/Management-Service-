import { LockKeyhole, Paperclip, Send, StickyNote, X } from 'lucide-react'
import type { Conversation, ConversationPatch, SendMessageInput } from '../../../types/inbox'
import { CHANNELS } from '../../../lib/inbox'
import { ChannelIcon } from '../../shared'
import { useMessageComposerModel } from './useMessageComposerModel'
import { renderComposerInputArea } from './renderComposerInputArea'
import { renderComposerActions } from './renderComposerActions'

export function MessageComposer({
  conversation,
  mode,
  busy,
  onSend,
  onNotify,
  onCreateQuote,
  canManage,
  canMessage,
  canTagQuickTags,
  canCreateQuote,
  onUpdateConversation,
  assistantSuggestion,
  onAssistantSuggestionUsed,
}: {
  conversation: Conversation
  mode: 'demo' | 'live'
  busy: boolean
  onSend: (input: SendMessageInput) => Promise<void>
  onNotify: (message: string, kind?: 'success' | 'error') => void
  onCreateQuote: () => void
  canManage: boolean
  canMessage: boolean
  canTagQuickTags: boolean
  canCreateQuote: boolean
  onUpdateConversation: (patch: ConversationPatch) => Promise<void>
  assistantSuggestion: { id: number; text: string } | null
  onAssistantSuggestionUsed: () => void
}) {
  const model = useMessageComposerModel({
    conversation,
    mode,
    busy,
    onSend,
    onNotify,
    onCreateQuote,
    canManage,
    canMessage,
    canTagQuickTags,
    canCreateQuote,
    onUpdateConversation,
    assistantSuggestion,
    onAssistantSuggestionUsed,
  })
  const { t, label, type, setType, canEdit, canCompose, attachments, setAttachments } = model
  return (
    <div className={`composer ${type === 'note' ? 'composer-note' : ''}`}>
      {canCompose && (
        <div className="composer-tabs">
          {canMessage && (
            <button
              className={type === 'outgoing' ? 'active' : ''}
              onClick={() => setType('outgoing')}
            >
              <Send size={13} /> {t('Trả lời', 'Reply')}
            </button>
          )}
          {canManage && (
            <button className={type === 'note' ? 'active' : ''} onClick={() => setType('note')}>
              <StickyNote size={13} /> {t('Ghi chú', 'Note')}
            </button>
          )}
          <span className="composer-channel">
            {type === 'note' ? (
              <>
                <LockKeyhole size={11} />{' '}
                {t('Chỉ nội bộ nhóm xem được', 'Only visible to your team')}
              </>
            ) : (
              <>
                <ChannelIcon channel={conversation.channel} size={12} /> {t('qua', 'via')}{' '}
                {label(CHANNELS.find((c) => c.id === conversation.channel)?.label || '')}
              </>
            )}
          </span>
        </div>
      )}
      {canCompose && renderComposerInputArea(model)}
      {canCompose && attachments.length > 0 && (
        <div className="pending-attachments">
          {attachments.map((a) => (
            <span key={a.id}>
              <Paperclip size={12} />
              {a.name}
              {canEdit && (
                <button
                  aria-label={t(`Xóa ${a.name}`, `Remove ${a.name}`)}
                  className="icon-button"
                  onClick={() => setAttachments((items) => items.filter((i) => i.id !== a.id))}
                >
                  <X size={12} />
                </button>
              )}
            </span>
          ))}
        </div>
      )}
      {renderComposerActions(model)}
    </div>
  )
}
