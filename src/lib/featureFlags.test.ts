import { describe, expect, it } from 'vitest'
import { resolveFeatureFlags } from './featureFlags'

describe('resolveFeatureFlags', () => {
  it('keeps leader plans disabled but shows the AI assistant by default', () => {
    expect(resolveFeatureFlags({ MODE: 'production' })).toEqual({
      aiAssistantEnabled: true,
      leaderPlansEnabled: false,
    })
    expect(resolveFeatureFlags({ MODE: 'development' })).toEqual({
      aiAssistantEnabled: true,
      leaderPlansEnabled: false,
    })
  })

  it('allows enabling AI Assistant or full Ver 1.1 scope via environment flags', () => {
    expect(
      resolveFeatureFlags({ MODE: 'production', VITE_AI_ASSISTANT_ENABLED: 'true' }),
    ).toEqual({
      aiAssistantEnabled: true,
      leaderPlansEnabled: false,
    })
    expect(resolveFeatureFlags({ MODE: 'production', VITE_V1_1_ENABLED: 'true' })).toEqual({
      aiAssistantEnabled: true,
      leaderPlansEnabled: true,
    })
  })

  it('respects explicit false overrides even in test environments', () => {
    expect(
      resolveFeatureFlags({
        MODE: 'test',
        VITEST: true,
        VITE_V1_1_ENABLED: 'false',
        VITE_AI_ASSISTANT_ENABLED: 'false',
      }),
    ).toEqual({
      aiAssistantEnabled: false,
      leaderPlansEnabled: false,
    })
  })
})
