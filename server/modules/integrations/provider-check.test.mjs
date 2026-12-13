import { describe, expect, it } from 'vitest'
import { createProviderChecker } from './provider-check.mjs'

describe('integration provider registry', () => {
  it('rejects Telegram after its connector is removed', () => {
    const checker = createProviderChecker({
      fetchImpl: fetch,
      defaults: {},
      now: () => new Date(),
      tiktokBusinessEnabled: false,
    })

    expect(() => checker.providerName('telegram')).toThrowError(
      expect.objectContaining({ code: 'INTEGRATION_NOT_FOUND' }),
    )
  })
})
