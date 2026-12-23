import { FileText, Paperclip, Send } from 'lucide-react'
import type { MessageComposerViewState } from './useMessageComposerModel'
import { renderIconButton } from './renderIconButton'
import { INBOX_COMPOSER } from '../../inboxWorkspaceClasses'

export function renderComposerActions(model: MessageComposerViewState) {
  const {
    onCreateQuote,
    canMessage,
    canCreateQuote,
    t,
    type,
    text,
    canEdit,
    canCompose,
    attachments,
    setQuick,
    readingFiles,
    sending,
    input,
    attachFiles,
    send,
    disabled,
  } = model
  return (
    <div className={INBOX_COMPOSER.actions}>
      <div className={INBOX_COMPOSER.tools}>
        {canEdit && (
          <>
            <input
              ref={input}
              type="file"
              multiple
              accept="image/png,image/jpeg,image/webp,image/gif,application/pdf,text/plain"
              className="visually-hidden"
              aria-label={t('Đính kèm tệp', 'Attach files')}
              onChange={(e) => void attachFiles(e.target.files)}
            />
            <button
              className="icon-button"
              title={t('Đính kèm tệp · tối đa 1 MB', 'Attach file · 1 MB max')}
              aria-label={t('Đính kèm một tệp', 'Attach a file')}
              disabled={disabled}
              onClick={() => {
                if (input.current) {
                  input.current.accept =
                    'image/png,image/jpeg,image/webp,image/gif,application/pdf,text/plain'
                  input.current.click()
                }
              }}
            >
              <Paperclip size={17} />
            </button>
          </>
        )}
        {canMessage && renderIconButton(model)}
        {canCreateQuote && (
          <button
            className="icon-button"
            aria-label={t('Tạo báo giá PDF', 'Create PDF quotation')}
            title={t('Tạo báo giá PDF', 'Create PDF quotation')}
            aria-haspopup="dialog"
            onClick={() => {
              setQuick(false)
              onCreateQuote()
            }}
          >
            <FileText size={17} />
          </button>
        )}
      </div>
      {canCompose && (
        <button
          className={INBOX_COMPOSER.sendBtn(type === 'note')}
          disabled={disabled || (!text.trim() && !attachments.length)}
          onClick={() => void send()}
        >
          {sending
            ? t('Đang gửi…', 'Sending…')
            : readingFiles
              ? t('Đang đọc…', 'Reading…')
              : type === 'note'
                ? t('Thêm ghi chú', 'Add note')
                : t('Gửi', 'Send')}
          <Send size={14} />
        </button>
      )}
    </div>
  )
}
