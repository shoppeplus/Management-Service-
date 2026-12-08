import { useChannelConnectionsModel } from './channels/connections/useChannelConnectionsModel'
import { renderConnectionsDialog } from './channels/connections/renderConnectionsDialog'
import type { Props } from './channels/connections/Props'

export default function ChannelConnections({
  mode,
  onClose,
  onOpenIntegrations,
  onSynced,
  onNotify,
}: Props) {
  const channelState = useChannelConnectionsModel({
    mode,
    onClose,
    onOpenIntegrations,
    onSynced,
    onNotify,
  })
  const model = {
    ...channelState,
    businessTabLabel: 'TikTok Business Messaging',
    shopTabLabel: 'TikTok Shop',
  }
  return renderConnectionsDialog(model)
}
