import { AlertCircle, Check, ChevronDown, LoaderCircle } from 'lucide-react'
import { useState } from 'react'
import { useI18n } from '../../i18n'
import { AI_MODE_LABELS } from './aiModeLabels'
import {
  aiEscalationItemClass,
  aiEscalationResolveClass,
  aiGlobalSettingsClass,
} from './assistantClasses'
import type {
  AssistantControls,
  AssistantEscalation,
  AssistantMode,
} from '../../types/inboxAssistant'

export function AiEscalationsSection({
  escalations,
  resolvingId,
  onSelect,
  onResolve,
}: {
  escalations: AssistantEscalation[]
  resolvingId: string | null
  onSelect: (conversationId: string) => void
  onResolve: (escalationId: string) => void
}) {
  const { t } = useI18n()
  if (!escalations.length) return null
  return (
    <section
      className="grid gap-[7px]"
      aria-label={t('Bàn giao cần tiếp nhận', 'Escalations needing attention')}
    >
      <h3 className="m-0 text-[12px] font-semibold text-[#34394a]">
        {t('Bàn giao cần tiếp nhận', 'Escalations needing attention')} ({escalations.length})
      </h3>
      <div className="grid max-h-[136px] gap-[6px] overflow-y-auto">
        {escalations.map((escalation) => (
          <div key={escalation.id} className={aiEscalationItemClass}>
            <button
              type="button"
              className="flex min-w-0 flex-1 cursor-pointer items-center justify-between gap-[10px] border-0 bg-transparent py-2 text-left text-[12px] text-[#34394a]"
              onClick={() => onSelect(escalation.conversationId)}
            >
              <span className="grid min-w-0 gap-[2px]">
                <strong>{escalation.category || t('Chưa phân loại', 'Uncategorized')}</strong>
                <small className="text-[11px] text-[#73798a]">{escalation.reason}</small>
              </span>
              <span className="shrink-0 text-[11px] font-medium text-[#73798a]">
                {escalation.status === 'waiting_leader'
                  ? t('Chờ Leader', 'Waiting for leader')
                  : t('Chờ Member', 'Waiting for member')}
              </span>
            </button>
            <button
              type="button"
              className={aiEscalationResolveClass}
              aria-label={t('Đánh dấu đã xử lý', 'Mark as handled')}
              title={t('Đánh dấu đã xử lý', 'Mark as handled')}
              disabled={resolvingId !== null}
              onClick={() => onResolve(escalation.id)}
            >
              {resolvingId === escalation.id ? (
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
  )
}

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
      className={aiGlobalSettingsClass}
      aria-label={t('Cài đặt AI doanh nghiệp', 'Business AI settings')}
    >
      <button
        type="button"
        className="flex w-full cursor-pointer items-center justify-between gap-2 border-0 bg-transparent p-0 text-left text-[#34394a]"
        aria-expanded={showSettings}
        onClick={() => setShowSettings((current) => !current)}
      >
        <span className="grid gap-[3px]">
          <strong className="text-[12px] font-semibold text-[#34394a]">
            {t('Cài đặt AI doanh nghiệp', 'Business AI settings')}
          </strong>
          <small className="text-[11px] text-[#73798a]">
            {isDirty
              ? t('Có thay đổi chưa lưu', 'Unsaved changes')
              : t(AI_MODE_LABELS[savedMode].vi, AI_MODE_LABELS[savedMode].en)}
          </small>
        </span>
        <ChevronDown size={14} className={showSettings ? 'rotate-180' : ''} aria-hidden="true" />
      </button>

      {showSettings && (
        <div className="grid gap-2">
          <label className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-[10px] text-[12px] text-[#596073]">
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
          <p className="m-0 text-[11px] leading-[1.4] text-[#73798a]">
            {mode === 'auto_reply'
              ? t(
                  'Gemini tự động trả lời khi hội thoại đã bật AI và Inbox đang mở.',
                  'Gemini auto-replies only when AI is enabled for a conversation and the Inbox is open.',
                )
              : t('AI đang tắt.', 'AI is off.')}
          </p>

          <button
            type="button"
            className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-[7px] border border-dashed border-[#dcdde6] bg-[#fafbfe] px-2 py-[6px] text-[11px] font-medium text-[#4e5568] hover:border-[#c2b3e8] hover:bg-[#f6f3fd]"
            aria-expanded={showKnowledge}
            onClick={() => setShowKnowledge((current) => !current)}
          >
            <span>{t('Kho tri thức đã xác minh', 'Verified knowledge base')}</span>
            <span className="inline-flex items-center gap-1 text-[#73798a]">
              {knowledgeBase.trim()
                ? `${knowledgeBase.trim().length} ${t('ký tự', 'chars')}`
                : t('Trống', 'Empty')}
              <ChevronDown
                size={13}
                className={showKnowledge ? 'rotate-180' : ''}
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
            <p className="m-0 flex items-center gap-[6px] text-[11px] leading-[1.4] text-[#9a6715]">
              <AlertCircle size={14} />
              {t(
                'Cần lưu Gemini API key trong Cài đặt tích hợp trước khi bật AI.',
                'Save a Gemini API key in Integration Settings before enabling AI.',
              )}
            </p>
          )}

          <button
            type="button"
            className="button button-secondary min-h-[30px] justify-self-end px-[10px] py-[5px] text-[12px]"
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
