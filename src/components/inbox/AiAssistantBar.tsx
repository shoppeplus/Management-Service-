import { AlertCircle, Bot, Check, ChevronDown, LoaderCircle, Sparkles, X } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useI18n } from '../../i18n'
import { AI_MODE_LABELS } from './aiModeLabels'
import { AiBusinessSettingsSection } from './AiAssistantSections'
import './inbox-assistant.css'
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
    <div className="dropdown-anchor ai-support-anchor" ref={anchorRef}>
      <button
        ref={triggerRef}
        type="button"
        className={`icon-button ai-support-button ${open ? 'is-open' : ''}`}
        aria-label="AI Support"
        title={t('Trợ lý AI Support', 'AI Support assistant')}
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={togglePopover}
      >
        <Sparkles size={15} />
        <span className="ai-support-label">AI Support</span>
        <span className={`ai-status-dot ${statusTone}`} aria-hidden="true" />
        {assistant.escalations.length > 0 && (
          <span className="ai-escalation-count">{assistant.escalations.length}</span>
        )}
        <ChevronDown size={13} className="ai-support-chevron" aria-hidden="true" />
      </button>

      {open && (
        <div
          ref={popoverRef}
          className="ai-assistant-popover"
          role="dialog"
          aria-label="AI Support"
          tabIndex={-1}
        >
          <div className="ai-popover-header">
            <div className="ai-popover-title">
              <Sparkles size={15} />
              <strong>AI Support</strong>
              <span className="ai-context-pill">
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
              className="icon-button ai-popover-close"
              aria-label={t('Đóng AI Support', 'Close AI Support')}
              onClick={() => closePopover(true)}
            >
              <X size={15} />
            </button>
          </div>

          <div className="ai-assistant-content">
            {conversation.sourceUrl && /^https?:\/\//i.test(conversation.sourceUrl) && (
              <div className="ai-assistant-meta">
                <a href={conversation.sourceUrl} target="_blank" rel="noreferrer">
                  {t('Nguồn quảng cáo', 'Ad source')}
                </a>
              </div>
            )}

            <div className="ai-conversation-controls">
              <div>
                <strong>
                  {t('Trợ lý AI trong hội thoại', 'AI assistant for this conversation')}
                </strong>
                <span>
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
              <div className="ai-suggestion-section">
                <button
                  type="button"
                  className="button button-secondary ai-suggestion-button"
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
                  <small className="ai-suggestion-help">{suggestionDisabledReason}</small>
                ) : suggestionApplied ? (
                  <small className="ai-suggestion-help" role="status">
                    {t(
                      'Đã thêm vào ô trả lời. Vui lòng kiểm tra trước khi gửi.',
                      'Added to the reply box. Review it before sending.',
                    )}
                  </small>
                ) : null}
              </div>
            )}

            {assistant.escalations.length > 0 && (
              <section
                className="ai-escalations"
                aria-label={t('Bàn giao cần tiếp nhận', 'Escalations needing attention')}
              >
                <h3>
                  {t('Bàn giao cần tiếp nhận', 'Escalations needing attention')} (
                  {assistant.escalations.length})
                </h3>
                <div className="ai-escalations-list">
                  {assistant.escalations.map((escalation) => (
                    <div key={escalation.id} className="ai-escalation-item">
                      <button
                        type="button"
                        className="ai-escalation-open"
                        onClick={() => {
                          onSelectConversation(escalation.conversationId)
                          closePopover(false)
                        }}
                      >
                        <span>
                          <strong>
                            {escalation.category || t('Chưa phân loại', 'Uncategorized')}
                          </strong>
                          <small>{escalation.reason}</small>
                        </span>
                        <span className="ai-escalation-status">
                          {escalation.status === 'waiting_leader'
                            ? t('Chờ Leader', 'Waiting for leader')
                            : t('Chờ Member', 'Waiting for member')}
                        </span>
                      </button>
                      <button
                        type="button"
                        className="ai-escalation-resolve"
                        aria-label={t('Đánh dấu đã xử lý', 'Mark as handled')}
                        title={t('Đánh dấu đã xử lý', 'Mark as handled')}
                        disabled={resolvingEscalationId !== null}
                        onClick={() => void resolveEscalation(escalation.id)}
                      >
                        {resolvingEscalationId === escalation.id ? (
                          <LoaderCircle size={13} className="spin" />
                        ) : (
                          <Check size={13} />
                        )}
                        <span>{t('Đã xử lý', 'Handled')}</span>
                      </button>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {error && (
              <p className="ai-assistant-error" role="alert">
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
