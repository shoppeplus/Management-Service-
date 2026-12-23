import { FileText, ImagePlus, Smile, X } from 'lucide-react'
import { QUICK_REPLIES } from '../../../lib/inboxReplies'
import type { MessageComposerViewState } from './useMessageComposerModel'
import { INBOX_COMPOSER } from '../../inboxWorkspaceClasses'

export function renderIconButton(model: MessageComposerViewState) {
  const { t, setText, quick, setQuick, setSlashRange, input, textarea, disabled } = model
  return (
    <>
      <button
        className="icon-button"
        title={t('Đính kèm ảnh', 'Attach image')}
        aria-label={t('Đính kèm một ảnh', 'Attach an image')}
        disabled={disabled}
        onClick={() => {
          if (input.current) {
            input.current.accept = 'image/png,image/jpeg,image/webp,image/gif'
            input.current.click()
          }
        }}
      >
        <ImagePlus size={17} />
      </button>
      <button
        className="icon-button"
        title={t('Chèn biểu tượng cười', 'Insert smile')}
        aria-label={t('Chèn biểu tượng cảm xúc cười', 'Insert smile emoji')}
        disabled={disabled}
        onClick={() => {
          setText((value) => `${value} 😊`)
          textarea.current?.focus()
        }}
      >
        <Smile size={17} />
      </button>
      <span className={INBOX_COMPOSER.toolSeparator} />
      <div className={INBOX_COMPOSER.quickReplyAnchor}>
        <button
          className={`icon-button ${quick ? 'selected' : ''}`}
          aria-label={t('Mẫu trả lời nhanh', 'Quick replies')}
          title={t('Mẫu trả lời nhanh', 'Quick replies')}
          aria-expanded={quick}
          disabled={disabled}
          onClick={() => setQuick(!quick)}
        >
          <FileText size={17} />
        </button>
        {quick && (
          <div className={INBOX_COMPOSER.quickReplies}>
            <div>
              <strong>{t('Mẫu trả lời nhanh', 'Quick replies')}</strong>
              <button
                className="icon-button"
                onClick={() => setQuick(false)}
                aria-label={t('Đóng mẫu trả lời nhanh', 'Close quick replies')}
              >
                <X size={14} />
              </button>
            </div>
            {QUICK_REPLIES.map((reply) => (
              <button
                key={reply.id}
                onClick={() => {
                  setText(t(reply.text, reply.englishText))
                  setQuick(false)
                  setSlashRange(null)
                  textarea.current?.focus()
                }}
              >
                <strong>{t(reply.title, reply.englishTitle)}</strong>
                <span>{t(reply.text, reply.englishText)}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </>
  )
}
