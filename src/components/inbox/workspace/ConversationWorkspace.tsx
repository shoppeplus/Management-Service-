import { MessageComposer } from './MessageComposer'
import { useRef, useState } from 'react'

import { useI18n } from '../../../i18n'
import type { WorkspaceProps } from './workspaceTypes'
import { ConversationHeader } from './ConversationHeader'
import { MessageList } from './MessageList'

export function ConversationWorkspace(props: WorkspaceProps) {
  const { t } = useI18n()
  const conversation = props.conversation
  const [assistantSuggestion, setAssistantSuggestion] = useState<{
    id: number
    text: string
  } | null>(null)
  const assistantSuggestionId = useRef(0)
  const applyAssistantSuggestion = (text: string) => {
    setAssistantSuggestion({ id: ++assistantSuggestionId.current, text })
  }
  return (
    <main
      className="conversation-workspace"
      aria-label={t('Không gian hội thoại', 'Conversation workspace')}
    >
      <ConversationHeader {...props} onInsertSuggestion={applyAssistantSuggestion} />
      <div className="conversation-context">
        <span>
          <span className={`status-dot status-${conversation.status}`} />
          {conversation.subject}
        </span>
        <span className="conversation-reference">#{conversation.id.replace('conv-', 'SS-')}</span>
      </div>
      <MessageList conversation={conversation} customer={props.customer} />
      <div className="workspace-bottom">
        {(props.canManage || props.canMessage || props.canCreateQuote) && (
          <MessageComposer
            key={conversation.id}
            conversation={conversation}
            mode={props.mode}
            busy={props.busy}
            onSend={props.onSend}
            onNotify={props.onNotify}
            onCreateQuote={props.onCreateQuote}
            canManage={props.canManage}
            canMessage={props.canMessage}
            canTagQuickTags={props.canTagQuickTags}
            canCreateQuote={props.canCreateQuote}
            onUpdateConversation={props.onUpdate}
            assistantSuggestion={assistantSuggestion}
            onAssistantSuggestionUsed={() => setAssistantSuggestion(null)}
          />
        )}
      </div>
    </main>
  )
}
