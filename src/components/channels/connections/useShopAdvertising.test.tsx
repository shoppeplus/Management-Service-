// @vitest-environment jsdom
import { expect, it, vi } from 'vitest'
import { renderHook } from '@testing-library/react'
import { useShopAdvertising } from './useShopAdvertising'
import { connectTikTokShopAccount } from '../../../lib/tiktokShops'
import { inboxService } from '../../../services/inboxService'

vi.mock('./useChannelOAuth', () => ({
  useChannelOAuth: () => ({
    adsTargetShopId: 'shop',
    embeddedShops: [{ shopId: 'shop', accountName: 'Test' }],
    adAccountList: [{ id: '1234', name: 'Ad' }],
    selectedAdAccountIds: ['1234'],
    setEmbeddedShops: vi.fn(),
    setAdsTargetShopId: vi.fn(),
    t: (viText: string) => viText,
  }),
}))
vi.mock('../../../lib/tiktokShops', () => ({
  connectTikTokShopAccount: vi.fn(() => ({ shops: [] })),
  listPublicTikTokShops: vi.fn(() => []),
}))
vi.mock('../../../services/inboxService', () => ({
  inboxService: { load: vi.fn(async () => ({ customers: [], conversations: [] })) },
}))

it('keeps demo shops and conversations out of live mode even with a stale selection', async () => {
  const onSynced = vi.fn()
  const { result } = renderHook(() =>
    useShopAdvertising({ mode: 'live', onSynced, onClose: vi.fn(), onNotify: vi.fn() }),
  )
  result.current.handleSaveTikTokAdsConnection()
  await Promise.resolve()
  expect(connectTikTokShopAccount).not.toHaveBeenCalled()
  expect(inboxService.load).not.toHaveBeenCalled()
  expect(onSynced).not.toHaveBeenCalled()
})
