import { MessageComposer } from './MessageComposer'
import { useRef, useState } from 'react'

import { useI18n } from '../../../i18n'
import type { WorkspaceProps } from './workspaceTypes'
import { ConversationHeader } from './ConversationHeader'
import { MessageList } from './MessageList'
import { INBOX_WS } from '../../inboxWorkspaceClasses'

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
      className={INBOX_WS.workspace}
      aria-label={t('Không gian hội thoại', 'Conversation workspace')}
    >
      <ConversationHeader {...props} onInsertSuggestion={applyAssistantSuggestion} />
      <div className={INBOX_WS.contextBar}>
        <span>
          <span className={INBOX_WS.statusDot} />
          {conversation.subject}
        </span>
        <span className={INBOX_WS.reference}>
          #
          {conversation.id.startsWith('conv-')
            ? conversation.id.replace('conv-', 'SS-')
            : conversation.id.length > 16
              ? conversation.id.slice(0, 8).toUpperCase()
              : conversation.id}
        </span>
      </div>
      <MessageList conversation={conversation} customer={props.customer} />
      <div className={INBOX_WS.bottom}>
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
