import { AlertCircle, Bot, Check, ChevronDown, LoaderCircle, Sparkles, X } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useI18n } from '../../i18n'
import { AI_MODE_LABELS } from './aiModeLabels'
import { AiBusinessSettingsSection, AiEscalationsSection } from './AiAssistantSections'
import {
  aiConversationControlsClass,
  aiPopoverClass,
  aiStatusDotTone,
  aiSupportButtonBaseClass,
  aiSupportButtonOpenClass,
} from './assistantClasses'
import type {
  AssistantControls,
  AssistantMode,
  ConversationForAssistant,
} from '../../types/inboxAssistant'

interface AiAssistantBarProps {
  assistant: AssistantControls
  conversation: ConversationForAssistant
  canMessage: boolean
  onSelectConversation: (conversationId: string) => void
  onInsertSuggestion: (text: string) => void
  onBeforeOpen?: () => void
}

export function AiAssistantBar({
  assistant,
  conversation,
  canMessage,
  onSelectConversation,
  onInsertSuggestion,
  onBeforeOpen,
}: AiAssistantBarProps) {
  const { t } = useI18n()
  const [open, setOpen] = useState(false)
  const [savingSettings, setSavingSettings] = useState(false)
  const [generatingSuggestion, setGeneratingSuggestion] = useState(false)
  const [suggestionApplied, setSuggestionApplied] = useState(false)
  const [resolvingEscalationId, setResolvingEscalationId] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [mode, setMode] = useState<AssistantMode>(assistant.settings?.mode ?? 'off')
  const [knowledgeBase, setKnowledgeBase] = useState(assistant.settings?.knowledgeBase ?? '')
  const anchorRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const popoverRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    setMode(assistant.settings?.mode ?? 'off')
    setKnowledgeBase(assistant.settings?.knowledgeBase ?? '')
  }, [assistant.settings])

  useEffect(() => {
    setError('')
    setSuggestionApplied(false)
  }, [conversation.id])

  const closePopover = useCallback((restoreFocus = false) => {
    setOpen(false)
    if (restoreFocus) triggerRef.current?.focus()
  }, [])

  useEffect(() => {
    if (!open) return
    popoverRef.current?.focus()
    const onPointerDown = (event: PointerEvent) => {
      if (!anchorRef.current?.contains(event.target as Node)) setOpen(false)
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation()
        closePopover(true)
      }
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open, closePopover])

  const conversationSettings = assistant.conversationSettings
  const handoverTag = conversation.tags.some((tag) => tag.toLowerCase() === 'ngắt chuỗi')
  const paused = Boolean(conversationSettings?.paused || handoverTag)
  const isEnabled = Boolean(conversationSettings?.enabled)
  const globalMode = assistant.settings?.mode ?? 'off'
  const statusTone =
    globalMode === 'off' || !isEnabled ? 'is-off' : paused ? 'is-paused' : 'is-active'
  const suggestionDisabledReason = assistant.loading
    ? t('Đang tải trạng thái AI…', 'Loading AI status…')
    : !assistant.settings
      ? t('Không thể tải cài đặt AI.', 'AI settings could not be loaded.')
      : globalMode === 'off'
        ? t('Hãy bật AI toàn doanh nghiệp trước.', 'Enable business-wide AI first.')
        : !conversationSettings
          ? t('Không thể tải trạng thái hội thoại.', 'Conversation AI status could not be loaded.')
          : !isEnabled
            ? t('Hãy bật AI cho hội thoại này trước.', 'Enable AI for this conversation first.')
            : paused
              ? t(
                  'AI đang tạm dừng khi nhân viên tiếp quản.',
                  'AI is paused while a teammate has taken over.',
                )
              : !assistant.settings.geminiConfigured
                ? t('Cần cấu hình Gemini trước.', 'Configure Gemini first.')
                : ''

  const togglePopover = () => {
    if (open) {
      closePopover(false)
      return
    }
    onBeforeOpen?.()
    setOpen(true)
    setError('')
  }

  const saveSettings = async () => {
    setError('')
    setSavingSettings(true)
    try {
      await assistant.onUpdateSettings(mode, knowledgeBase)
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : t('Không thể lưu cài đặt AI.', 'Unable to save AI settings.'),
      )
    } finally {
      setSavingSettings(false)
    }
  }

  const toggleConversation = async () => {
    setError('')
    try {
      await assistant.onSetEnabled(paused ? true : !isEnabled)
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : t('Không thể đổi trạng thái AI.', 'Unable to update AI status.'),
      )
    }
  }

  const resolveEscalation = async (escalationId: string) => {
    setError('')
    setResolvingEscalationId(escalationId)
    try {
      await assistant.onResolveEscalation(escalationId)
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : t('Không thể cập nhật bàn giao.', 'Unable to update the handoff.'),
      )
    } finally {
      setResolvingEscalationId(null)
    }
  }

  const suggestReply = async () => {
    setError('')
    setGeneratingSuggestion(true)
    setSuggestionApplied(false)
    try {
      const suggestion = await assistant.onSuggestReply()
      onInsertSuggestion(suggestion)
      setSuggestionApplied(true)
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : t('Không thể tạo gợi ý trả lời.', 'Unable to generate a reply suggestion.'),
      )
    } finally {
      setGeneratingSuggestion(false)
    }
  }

  return (
    <div className="dropdown-anchor relative" ref={anchorRef}>
      <button
        ref={triggerRef}
        type="button"
        className={`${aiSupportButtonBaseClass} ${open ? aiSupportButtonOpenClass : ''}`}
        aria-label="AI Support"
        title={t('Trợ lý AI Support', 'AI Support assistant')}
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={togglePopover}
      >
        <Sparkles size={15} />
        <span className="max-[640px]:hidden">AI Support</span>
        <span
          className={`h-[6px] w-[6px] shrink-0 rounded-full ${aiStatusDotTone[statusTone] ?? 'bg-[#a1a6b8]'}`}
          aria-hidden="true"
        />
        {assistant.escalations.length > 0 && (
          <span className="inline-grid h-4 min-w-4 place-items-center rounded-full bg-[#bd3946] px-1 text-[10px] leading-none text-white">
            {assistant.escalations.length}
          </span>
        )}
        <ChevronDown
          size={13}
          className={`opacity-72 transition-transform duration-150 ${open ? 'rotate-180' : ''}`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          ref={popoverRef}
          className={aiPopoverClass}
          role="dialog"
          aria-label="AI Support"
          tabIndex={-1}
        >
          <div className="sticky top-0 z-[2] flex items-center justify-between gap-2 border-b border-[#efedf6] bg-white/96 px-[13px] py-[11px] backdrop-blur-[8px]">
            <div className="flex min-w-0 flex-wrap items-center gap-[6px] text-[13px] text-[#2f3344] [&>svg]:shrink-0 [&>svg]:text-[#6841c6]">
              <Sparkles size={15} />
              <strong>AI Support</strong>
              <span className="inline-flex items-center gap-1 rounded-full bg-[#f4f1fc] px-[7px] py-[2px] text-[11px] font-medium text-[#5939ae]">
                <Bot size={12} />
                {conversation.channel}
                {conversation.shopId ? ` · #${conversation.shopId}` : ''}
                {' · '}
                {assistant.settings
                  ? t(
                      AI_MODE_LABELS[assistant.settings.mode].vi,
                      AI_MODE_LABELS[assistant.settings.mode].en,
                    )
                  : t('Đang tải…', 'Loading…')}
              </span>
            </div>
            <button
              type="button"
              className="icon-button h-[26px] w-[26px] shrink-0"
              aria-label={t('Đóng AI Support', 'Close AI Support')}
              onClick={() => closePopover(true)}
            >
              <X size={15} />
            </button>
          </div>

          <div className="grid gap-[11px] px-[13px] pt-3 pb-[13px]">
            {conversation.sourceUrl && /^https?:\/\//i.test(conversation.sourceUrl) && (
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <a
                  className="font-medium text-[#5939ae] no-underline hover:underline"
                  href={conversation.sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                >
                  {t('Nguồn quảng cáo', 'Ad source')}
                </a>
              </div>
            )}

            <div className={aiConversationControlsClass}>
              <div className="grid gap-[2px]">
                <strong className="text-[12px] text-[#2f3344]">
                  {t('Trợ lý AI trong hội thoại', 'AI assistant for this conversation')}
                </strong>
                <span className="text-[11px] leading-[1.4] text-[#73798a]">
                  {handoverTag
                    ? t(
                        'Tạm dừng: hãy gỡ tag Ngắt chuỗi để tiếp tục.',
                        'Paused: remove the Human handover tag to resume.',
                      )
                    : paused
                      ? t(
                          'Nhân viên đang tiếp quản hội thoại.',
                          'A teammate has taken over this conversation.',
                        )
                      : isEnabled
                        ? t('Đang bật cho hội thoại này.', 'Enabled for this conversation.')
                        : t('Đang tắt cho hội thoại này.', 'Disabled for this conversation.')}
                </span>
              </div>
              <button
                type="button"
                className={`button ${isEnabled && !paused ? 'button-secondary' : 'button-primary'}`}
                disabled={assistant.loading || assistant.settings?.mode === 'off' || handoverTag}
                aria-pressed={isEnabled && !paused}
                onClick={() => void toggleConversation()}
              >
                {paused
                  ? t('Tiếp tục AI', 'Resume AI')
                  : isEnabled
                    ? t('Tắt AI', 'Turn AI off')
                    : t('Bật AI', 'Turn AI on')}
              </button>
            </div>

            {canMessage && (
              <div className="grid justify-items-start gap-[5px]">
                <button
                  type="button"
                  className="button button-secondary inline-flex min-h-[30px] items-center gap-[6px] px-[10px] py-[5px] text-[12px]"
                  disabled={Boolean(suggestionDisabledReason) || generatingSuggestion}
                  onClick={() => void suggestReply()}
                >
                  {generatingSuggestion ? (
                    <LoaderCircle size={14} className="spin" />
                  ) : suggestionApplied ? (
                    <Check size={14} />
                  ) : (
                    <Sparkles size={14} />
                  )}
                  {generatingSuggestion
                    ? t('Đang tạo gợi ý…', 'Generating suggestion…')
                    : suggestionApplied
                      ? t('Đã chèn gợi ý', 'Suggestion inserted')
                      : t('Gợi ý trả lời', 'Suggest a reply')}
                </button>
                {suggestionDisabledReason ? (
                  <small className="text-[11px] leading-[1.4] text-[#73798a]">
                    {suggestionDisabledReason}
                  </small>
                ) : suggestionApplied ? (
                  <small className="text-[11px] leading-[1.4] text-[#73798a]" role="status">
                    {t(
                      'Đã thêm vào ô trả lời. Vui lòng kiểm tra trước khi gửi.',
                      'Added to the reply box. Review it before sending.',
                    )}
                  </small>
                ) : null}
              </div>
            )}

            <AiEscalationsSection
              escalations={assistant.escalations}
              resolvingId={resolvingEscalationId}
              onSelect={(conversationId) => {
                onSelectConversation(conversationId)
                closePopover(false)
              }}
              onResolve={(escalationId) => void resolveEscalation(escalationId)}
            />

            {error && (
              <p
                className="m-0 flex items-center gap-[6px] text-[11px] leading-[1.4] text-[#b3323b]"
                role="alert"
              >
                <AlertCircle size={14} />
                {error}
              </p>
            )}

            {assistant.canConfigure && (
              <AiBusinessSettingsSection
                assistant={assistant}
                mode={mode}
                knowledgeBase={knowledgeBase}
                savingSettings={savingSettings}
                onModeChange={setMode}
                onKnowledgeBaseChange={setKnowledgeBase}
                onSave={() => void saveSettings()}
              />
            )}
          </div>
        </div>
      )}
    </div>
  )
}
