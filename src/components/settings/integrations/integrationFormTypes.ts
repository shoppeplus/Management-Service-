import { type IntegrationProvider } from '../../../services/integrationSettings'

import { type MarketplaceDraft } from '../MarketplaceCredentialForm'

export type IntegrationTarget = Exclude<IntegrationProvider, 'tiktok'> | 'channels' | 'future'

export type CredentialProvider = Exclude<IntegrationProvider, 'tiktok'>

export type CredentialDrafts = {
  geminiKey: string
  geminiModel: string
  telegramToken: string
  shopee: MarketplaceDraft
  lazada: MarketplaceDraft
  tiktokshop: MarketplaceDraft
}

export type Props = {
  onManageChannels?: () => void
}
