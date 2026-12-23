import { QuickTagBar } from '../QuickTagBar'
import { SlashReplyMenu } from '../SlashReplyMenu'
import { findSlashReplyRange } from '../../../lib/inboxReplies'
import type { MessageComposerViewState } from './useMessageComposerModel'
import { INBOX_COMPOSER } from '../../inboxWorkspaceClasses'

export function renderComposerInputArea(model: MessageComposerViewState) {
  const {
    conversation,
    busy,
    canTagQuickTags,
    onUpdateConversation,
    t,
    type,
    text,
    setText,
    slashRange,
    setSlashRange,
    textarea,
    send,
    disabled,
  } = model
  return (
    <div className={INBOX_COMPOSER.inputArea}>
      {canTagQuickTags && (
        <QuickTagBar
          tags={conversation.tags}
          disabled={busy}
          onToggle={(tag) => {
            const exists = conversation.tags.some(
              (current) => current.toLowerCase() === tag.toLowerCase(),
            )
            void onUpdateConversation({
              tags: exists
                ? conversation.tags.filter((current) => current.toLowerCase() !== tag.toLowerCase())
                : [...conversation.tags, tag],
            }).catch(() => {})
          }}
        />
      )}
      <textarea
        ref={textarea}
        className={INBOX_COMPOSER.textarea}
        aria-label={
          type === 'note'
            ? t('Ghi chú nội bộ', 'Internal note')
            : t('Tin nhắn trả lời', 'Reply message')
        }
        placeholder={
          conversation.status === 'closed' && type === 'outgoing'
            ? t('Mở lại hội thoại để trả lời…', 'Reopen this conversation to reply…')
            : type === 'note'
              ? t('Thêm ghi chú cho nhóm của bạn…', 'Add a note for your team…')
              : t('Nhập nội dung trả lời…', 'Write a thoughtful reply…')
        }
        value={text}
        disabled={disabled}
        maxLength={10000}
        onChange={(e) => {
          setText(e.target.value)
          setSlashRange(findSlashReplyRange(e.target.value, e.target.selectionStart))
        }}
        onKeyDown={(e) => {
          if (e.key === 'Escape' && slashRange) {
            setSlashRange(null)
            return
          }
          if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
            e.preventDefault()
            void send()
          }
        }}
      />
      <SlashReplyMenu
        visible={type === 'outgoing' && slashRange !== null}
        query={slashRange?.query ?? ''}
        onSelect={(selectedText) => {
          if (slashRange) {
            const next = text.slice(0, slashRange.start) + selectedText + text.slice(slashRange.end)
            setText(next)
          } else {
            setText(selectedText)
          }
          setSlashRange(null)
          textarea.current?.focus()
        }}
      />
    </div>
  )
}
