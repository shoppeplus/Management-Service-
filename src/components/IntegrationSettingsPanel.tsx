import './integration-settings.css'
import { useIntegrationSettingsPanelModel } from './settings/integrations/useIntegrationSettingsPanelModel'
import { renderIntegrationSettings } from './settings/integrations/renderIntegrationSettings'
import type { Props } from './settings/integrations/integrationFormTypes'

export default function IntegrationSettingsPanel({ onManageChannels }: Props) {
  const model = useIntegrationSettingsPanelModel({ onManageChannels })
  return renderIntegrationSettings(model)
}
