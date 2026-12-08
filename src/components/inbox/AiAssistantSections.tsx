import { AlertCircle, ChevronDown } from 'lucide-react'
import { useState } from 'react'
import { useI18n } from '../../i18n'
import { AI_MODE_LABELS } from './aiModeLabels'
import type { AssistantControls, AssistantMode } from '../../types/inboxAssistant'

export function AiBusinessSettingsSection({
  assistant,
  mode,
  knowledgeBase,
  savingSettings,
  onModeChange,
  onKnowledgeBaseChange,
  onSave,
}: {
  assistant: AssistantControls
  mode: AssistantMode
  knowledgeBase: string
  savingSettings: boolean
  onModeChange: (nextMode: AssistantMode) => void
  onKnowledgeBaseChange: (nextKnowledgeBase: string) => void
  onSave: () => void
}) {
  const { t } = useI18n()
  const [showSettings, setShowSettings] = useState(false)
  const [showKnowledge, setShowKnowledge] = useState(false)
  const savedMode = assistant.settings?.mode ?? 'off'
  const isDirty = mode !== savedMode || knowledgeBase !== (assistant.settings?.knowledgeBase ?? '')

  return (
    <section
      className="ai-global-settings"
      aria-label={t('Cài đặt AI doanh nghiệp', 'Business AI settings')}
    >
      <button
        type="button"
        className="ai-settings-toggle"
        aria-expanded={showSettings}
        onClick={() => setShowSettings((current) => !current)}
      >
        <span className="ai-settings-toggle-copy">
          <strong>{t('Cài đặt AI doanh nghiệp', 'Business AI settings')}</strong>
          <small>
            {isDirty
              ? t('Có thay đổi chưa lưu', 'Unsaved changes')
              : t(AI_MODE_LABELS[savedMode].vi, AI_MODE_LABELS[savedMode].en)}
          </small>
        </span>
        <ChevronDown size={14} className={showSettings ? 'is-rotated' : ''} aria-hidden="true" />
      </button>

      {showSettings && (
        <div className="ai-settings-content">
          <label className="ai-mode-row">
            <span>{t('Chế độ AI toàn doanh nghiệp', 'Business-wide AI mode')}</span>
            <select
              value={mode}
              onChange={(event) => onModeChange(event.target.value as AssistantMode)}
            >
              {(Object.keys(AI_MODE_LABELS) as AssistantMode[]).map((value) => (
                <option key={value} value={value}>
                  {t(AI_MODE_LABELS[value].vi, AI_MODE_LABELS[value].en)}
                </option>
              ))}
            </select>
          </label>
          <p className="ai-assistant-mode-note">
            {mode === 'auto_reply'
              ? t(
                  'Gemini tự động trả lời khi hội thoại đã bật AI và Inbox đang mở.',
                  'Gemini auto-replies only when AI is enabled for a conversation and the Inbox is open.',
                )
              : t('AI đang tắt.', 'AI is off.')}
          </p>

          <button
            type="button"
            className="ai-knowledge-toggle"
            aria-expanded={showKnowledge}
            onClick={() => setShowKnowledge((current) => !current)}
          >
            <span>{t('Kho tri thức đã xác minh', 'Verified knowledge base')}</span>
            <span className="ai-knowledge-meta">
              {knowledgeBase.trim()
                ? `${knowledgeBase.trim().length} ${t('ký tự', 'chars')}`
                : t('Trống', 'Empty')}
              <ChevronDown
                size={13}
                className={showKnowledge ? 'is-rotated' : ''}
                aria-hidden="true"
              />
            </span>
          </button>

          {showKnowledge && (
            <label>
              <textarea
                aria-label={t('Kho tri thức đã xác minh', 'Verified knowledge base')}
                value={knowledgeBase}
                maxLength={12000}
                rows={3}
                onChange={(event) => onKnowledgeBaseChange(event.target.value)}
                placeholder={t(
                  'Chỉ nhập thông tin đã được doanh nghiệp xác minh.',
                  'Enter only business-verified information.',
                )}
              />
            </label>
          )}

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
            className="button button-secondary ai-save-settings-btn"
            disabled={!isDirty || savingSettings || assistant.loading}
            onClick={onSave}
          >
            {savingSettings ? t('Đang lưu…', 'Saving…') : t('Lưu cài đặt AI', 'Save AI settings')}
          </button>
        </div>
      )}
    </section>
  )
}
