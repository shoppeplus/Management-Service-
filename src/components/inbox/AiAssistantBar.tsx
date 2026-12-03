import { AlertCircle, Bot, Check, ChevronDown, Sparkles } from 'lucide-react'
import { useEffect, useState } from 'react'
import { APP_MODE } from '../../services/inboxService'
import { useI18n } from '../../i18n'
import { Modal } from '../shared'
import './inbox-assistant.css'
import type {
  AssistantMode,
  AssistantSuggestion,
  AssistantControls,
  ConversationForAssistant,
} from '../../modules/inbox/types'

interface AiAssistantBarProps {
  assistant: AssistantControls
  conversation: ConversationForAssistant
  onSelectConversation: (conversationId: string) => void
  onUseSuggestion: (reply: string) => void
  onCreateDraft?: (suggestion: AssistantSuggestion) => void
}

const modeLabels: Record<AssistantMode, { vi: string; en: string }> = {
  off: { vi: 'Tắt', en: 'Off' },
  copilot: { vi: 'Copilot', en: 'Copilot' },
  auto_reply: { vi: 'Tự động trả lời', en: 'Auto-reply' },
}

export function AiAssistantBar({
  assistant,
  conversation,
  onSelectConversation,
  onUseSuggestion,
  onCreateDraft,
}: AiAssistantBarProps) {
  const { t } = useI18n()
  const [open, setOpen] = useState(false)
  const [suggestion, setSuggestion] = useState<AssistantSuggestion | null>(null)
  const [generating, setGenerating] = useState(false)
  const [savingSettings, setSavingSettings] = useState(false)
  const [error, setError] = useState('')
  const [mode, setMode] = useState<AssistantMode>(assistant.settings?.mode ?? 'off')
  const [knowledgeBase, setKnowledgeBase] = useState(assistant.settings?.knowledgeBase ?? '')

  useEffect(() => {
    setMode(assistant.settings?.mode ?? 'off')
    setKnowledgeBase(assistant.settings?.knowledgeBase ?? '')
  }, [assistant.settings])

  const conversationSettings = assistant.conversationSettings
  const handoverTag = conversation.tags.some((tag) => tag.toLowerCase() === 'ngắt chuỗi')
  const paused = Boolean(conversationSettings?.paused || handoverTag)
  const isEnabled = Boolean(conversationSettings?.enabled)

  const generate = async () => {
    setError('')
    setGenerating(true)
    try {
      setSuggestion(await assistant.onGenerate())
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : t('Không thể tạo gợi ý AI.', 'Unable to generate an AI suggestion.'),
      )
    } finally {
      setGenerating(false)
    }
  }

  const openAssistant = () => {
    setOpen(true)
    setSuggestion(null)
    setError('')
    if (APP_MODE === 'demo') void generate()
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

  return (
    <>
      <button
        type="button"
        className="icon-button ai-copilot-button"
        aria-label="AI Copilot"
        title={t('Trợ lý AI Copilot', 'AI Copilot assistant')}
        onClick={openAssistant}
      >
        <Sparkles size={16} />
        <span>AI Copilot</span>
        {assistant.escalations.length > 0 && (
          <span className="ai-escalation-count">{assistant.escalations.length}</span>
        )}
      </button>
      {open && (
        <Modal title="AI Copilot" onClose={() => setOpen(false)} className="ai-assistant-modal">
          <div className="ai-assistant-content">
            {APP_MODE === 'demo' && (
              <p className="ai-demo-note">Demo · rule-based sample analysis</p>
            )}
            <div className="ai-assistant-context">
              <Bot size={16} />
              <span>
                {conversation.channel}
                {conversation.shopId ? ` · Shop ${conversation.shopId}` : ''}
              </span>
              {conversation.sourceUrl && /^https?:\/\//i.test(conversation.sourceUrl) && (
                <a href={conversation.sourceUrl} target="_blank" rel="noreferrer">
                  {t('Nguồn quảng cáo', 'Ad source')}
                </a>
              )}
              <ChevronDown size={14} />
              <span>
                {assistant.settings
                  ? modeLabels[assistant.settings.mode].vi
                  : t('Đang tải…', 'Loading…')}
              </span>
            </div>

            {assistant.escalations.length > 0 && (
              <section
                className="ai-escalations"
                aria-label={t('Bàn giao cần tiếp nhận', 'Escalations needing attention')}
              >
                <h3>{t('Bàn giao cần tiếp nhận', 'Escalations needing attention')}</h3>
                {assistant.escalations.map((escalation) => (
                  <button
                    key={escalation.id}
                    type="button"
                    className="ai-escalation-item"
                    onClick={() => {
                      onSelectConversation(escalation.conversationId)
                      setOpen(false)
                    }}
                  >
                    <span>
                      <strong>{escalation.category || t('Chưa phân loại', 'Uncategorized')}</strong>
                      <small>{escalation.reason}</small>
                    </span>
                    <span className="ai-escalation-status">
                      {escalation.status === 'waiting_leader'
                        ? t('Chờ Leader', 'Waiting for leader')
                        : t('Chờ Member', 'Waiting for member')}
                    </span>
                  </button>
                ))}
              </section>
            )}

            {assistant.canConfigure && (
              <section
                className="ai-global-settings"
                aria-label={t('Cài đặt AI doanh nghiệp', 'Business AI settings')}
              >
                <h3>{t('Cài đặt AI doanh nghiệp', 'Business AI settings')}</h3>
                <label>
                  {t('Chế độ', 'Mode')}
                  <select
                    value={mode}
                    onChange={(event) => setMode(event.target.value as AssistantMode)}
                  >
                    {(Object.keys(modeLabels) as AssistantMode[]).map((value) => (
                      <option key={value} value={value}>
                        {t(modeLabels[value].vi, modeLabels[value].en)}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  {t('Kho tri thức đã xác minh', 'Verified knowledge base')}
                  <textarea
                    value={knowledgeBase}
                    maxLength={12000}
                    rows={3}
                    onChange={(event) => setKnowledgeBase(event.target.value)}
                    placeholder={t(
                      'Chỉ nhập thông tin đã được doanh nghiệp xác minh.',
                      'Enter only business-verified information.',
                    )}
                  />
                </label>
                {assistant.settings && !assistant.settings.geminiConfigured && mode !== 'off' && (
                  <p className="ai-assistant-warning">
                    <AlertCircle size={14} />
                    {t(
                      'Cần lưu Gemini API key trong Cài đặt tích hợp trước khi bật AI.',
                      'Save a Gemini API key in Integration Settings before enabling AI.',
                    )}
                  </p>
                )}
                <button
                  type="button"
                  className="button button-secondary"
                  disabled={savingSettings || assistant.loading}
                  onClick={() => void saveSettings()}
                >
                  {savingSettings
                    ? t('Đang lưu…', 'Saving…')
                    : t('Lưu cài đặt AI', 'Save AI settings')}
                </button>
              </section>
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

            {suggestion && (
              <section className="ai-suggestion" aria-label={t('Gợi ý trả lời', 'Suggested reply')}>
                <div className="ai-suggestion-heading">
                  <Sparkles size={15} />
                  <strong>{t('Gợi ý trả lời', 'Suggested reply')}</strong>
                </div>
                <p>{suggestion.reply}</p>
                {suggestion.handoff && (
                  <p className="ai-assistant-warning">
                    <AlertCircle size={14} />
                    {suggestion.handoffReason ||
                      t('Cần nhân viên tiếp nhận.', 'A teammate should take over.')}
                  </p>
                )}
                {(suggestion.extraction.items.length > 0 ||
                  suggestion.extraction.phone ||
                  suggestion.extraction.address) && (
                  <div className="ai-extraction">
                    <strong>
                      {t('Thông tin đơn hàng nhận diện được', 'Order details detected')}
                    </strong>
                    {suggestion.extraction.phone && <span>{suggestion.extraction.phone}</span>}
                    {suggestion.extraction.address && <span>{suggestion.extraction.address}</span>}
                    {suggestion.extraction.items.map((item) => {
                      const product = suggestion.products.find(
                        (candidate) => candidate.id === item.productId,
                      )
                      return (
                        <span key={item.productId}>
                          {product?.name ?? item.productId} × {item.quantity}
                        </span>
                      )
                    })}
                    {onCreateDraft && (
                      <button
                        type="button"
                        className="button button-secondary"
                        onClick={() => onCreateDraft(suggestion)}
                      >
                        {t('Tạo đơn nháp', 'Create draft order')}
                      </button>
                    )}
                  </div>
                )}
                {suggestion.products.length > 0 && (
                  <ul className="ai-grounded-products">
                    {suggestion.products.map((product) => (
                      <li key={product.id}>
                        {product.name} · {product.price.toLocaleString('vi-VN')}₫ ·{' '}
                        {t('Tồn khả dụng', 'Available')}: {product.available}
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            )}

            {error && (
              <p className="ai-assistant-error" role="alert">
                <AlertCircle size={14} />
                {error}
              </p>
            )}
            <div className="ai-assistant-actions">
              <button
                type="button"
                className="button button-secondary"
                disabled={
                  generating ||
                  assistant.loading ||
                  !conversationSettings?.enabled ||
                  paused ||
                  assistant.settings?.mode === 'off'
                }
                onClick={() => void generate()}
              >
                {generating ? t('Đang tạo…', 'Generating…') : t('Tạo gợi ý', 'Generate suggestion')}
              </button>
              {suggestion && (
                <button
                  type="button"
                  className="button button-primary"
                  disabled={suggestion.handoff}
                  onClick={() => {
                    onUseSuggestion(suggestion.reply)
                    setOpen(false)
                  }}
                >
                  <Check size={15} />
                  {t('Dùng gợi ý trả lời', 'Use suggested reply')}
                </button>
              )}
            </div>
          </div>
        </Modal>
      )}
    </>
  )
}
