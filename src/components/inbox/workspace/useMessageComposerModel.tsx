import { useEffect, useRef, useState } from 'react'
import type {
  Attachment,
  Conversation,
  ConversationPatch,
  SendMessageInput,
} from '../../../types/inbox'
import { draftNamespace, readDraft, saveDraft } from '../../../lib/drafts'
import { useI18n } from '../../../i18n'
import { findSlashReplyRange } from '../../../lib/inboxReplies'

export function useMessageComposerModel({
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
  const { t, label } = useI18n()
  const draftKey = `${draftNamespace(mode, import.meta.env.VITE_API_BASE_URL)}${conversation.id}`
  const [type, setType] = useState<'outgoing' | 'note'>(canMessage ? 'outgoing' : 'note')
  const [replyText, setReplyText] = useState(() => readDraft(`${draftKey}:outgoing`))
  const [noteText, setNoteText] = useState(() => readDraft(`${draftKey}:note`))
  const text = type === 'outgoing' ? replyText : noteText
  const setText = type === 'outgoing' ? setReplyText : setNoteText
  const canEdit = type === 'outgoing' ? canMessage : canManage
  const canCompose = canMessage || canManage
  const [replyAttachments, setReplyAttachments] = useState<Attachment[]>([])
  const [noteAttachments, setNoteAttachments] = useState<Attachment[]>([])
  const attachments = type === 'outgoing' ? replyAttachments : noteAttachments
  const setAttachments = type === 'outgoing' ? setReplyAttachments : setNoteAttachments
  const [quick, setQuick] = useState(false)
  const [slashRange, setSlashRange] = useState<ReturnType<typeof findSlashReplyRange>>(null)
  const [readingFiles, setReadingFiles] = useState(false)
  const [sending, setSending] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const textarea = useRef<HTMLTextAreaElement>(null)
  useEffect(() => {
    saveDraft(`${draftKey}:outgoing`, replyText)
    saveDraft(`${draftKey}:note`, noteText)
  }, [replyText, noteText, draftKey])
  useEffect(() => {
    if (!assistantSuggestion) return
    const currentReply = replyText.trimEnd()
    const nextReply = currentReply
      ? `${currentReply}\n\n${assistantSuggestion.text}`
      : assistantSuggestion.text
    if (nextReply.length > 10000) {
      onNotify(
        t(
          'Gợi ý vượt giới hạn nội dung ô trả lời.',
          'The suggestion exceeds the reply length limit.',
        ),
        'error',
      )
    } else {
      setType('outgoing')
      setReplyText(nextReply)
      setSlashRange(null)
      textarea.current?.focus()
    }
    onAssistantSuggestionUsed()
  }, [assistantSuggestion, onAssistantSuggestionUsed, onNotify, replyText, t])
  const attachFiles = async (files: FileList | null) => {
    if (!files?.length) return
    if (attachments.length + files.length > 4) {
      onNotify(t('Tối đa 4 tệp trong một tin nhắn.', 'Attach up to 4 files per message.'), 'error')
      return
    }
    const supported = [
      'image/png',
      'image/jpeg',
      'image/webp',
      'image/gif',
      'application/pdf',
      'text/plain',
    ]
    if (Array.from(files).some((f) => f.size > 1024 * 1024 || !supported.includes(f.type))) {
      onNotify(
        t(
          'Chọn ảnh, PDF hoặc TXT; mỗi tệp tối đa 1 MB.',
          'Choose images, PDFs or TXT files, up to 1 MB each.',
        ),
        'error',
      )
      return
    }
    setReadingFiles(true)
    try {
      const loaded = await Promise.all(
        Array.from(files).map(
          (file) =>
            new Promise<Attachment>((resolve, reject) => {
              const reader = new FileReader()
              reader.onload = () =>
                resolve({
                  id: crypto.randomUUID(),
                  name: file.name,
                  size: file.size,
                  type: file.type,
                  url: String(reader.result),
                })
              reader.onerror = () =>
                reject(
                  new Error(t('Không thể đọc tệp đính kèm.', 'Unable to read the attachment.')),
                )
              reader.readAsDataURL(file)
            }),
        ),
      )
      setAttachments((previous) => [...previous, ...loaded])
    } catch {
      onNotify(t('Không thể đọc tệp đính kèm.', 'Unable to read the attachment.'), 'error')
    } finally {
      setReadingFiles(false)
      if (input.current) input.current.value = ''
    }
  }
  const retry = useRef<{ draftKey: string; text: string; id: string } | null>(null)
  const send = async () => {
    if (
      sending ||
      busy ||
      readingFiles ||
      (!text.trim() && !attachments.length) ||
      (conversation.status === 'closed' && type === 'outgoing') ||
      (type === 'outgoing' && !canMessage) ||
      (type === 'note' && !canManage)
    )
      return
    setSending(true)
    try {
      const messenger =
        mode === 'live' && conversation.channel === 'messenger' && type === 'outgoing'
      const key = draftKey + ':delivery'
      let requestId: string | undefined
      if (messenger) {
        const previous = retry.current
        const cached = readDraft(key)
        if (previous?.draftKey === draftKey && previous.text === text.trim())
          requestId = previous.id
        else if (cached.length > 36 && cached.slice(36) === text.trim())
          requestId = cached.slice(0, 36)
        else requestId = crypto.randomUUID()
        retry.current = { draftKey, text: text.trim(), id: requestId }
        saveDraft(key, requestId + text.trim())
      }
      await onSend({ text: text.trim(), type, attachments, ...(requestId ? { requestId } : {}) })
      if (messenger) {
        saveDraft(key, '')
        retry.current = null
      }
      setText('')
      setAttachments([])
      setSlashRange(null)
      textarea.current?.focus()
    } catch (error) {
      if (
        error instanceof Error &&
        'code' in error &&
        [
          'FACEBOOK_API_FAILED',
          'FACEBOOK_REAUTH_REQUIRED',
          'FACEBOOK_PAGE_NOT_FOUND',
          'FACEBOOK_CREDENTIALS_UNREADABLE',
          'MESSAGE_REJECTED',
        ].includes(String(error.code))
      ) {
        retry.current = null
        saveDraft(draftKey + ':delivery', '')
      }
    } finally {
      setSending(false)
    }
  }
  const disabled =
    busy ||
    sending ||
    readingFiles ||
    (conversation.status === 'closed' && type === 'outgoing') ||
    (type === 'outgoing' && !canMessage) ||
    (type === 'note' && !canManage)
  return {
    conversation,
    busy,
    onCreateQuote,
    canManage,
    canMessage,
    canTagQuickTags,
    canCreateQuote,
    onUpdateConversation,
    t,
    label,
    type,
    setType,
    text,
    setText,
    canEdit,
    canCompose,
    attachments,
    setAttachments,
    quick,
    setQuick,
    slashRange,
    setSlashRange,
    readingFiles,
    sending,
    input,
    textarea,
    attachFiles,
    send,
    disabled,
  }
}
export type MessageComposerViewState = ReturnType<typeof useMessageComposerModel>
