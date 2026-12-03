export interface FeatureFlagEnv {
  MODE?: string
  VITEST?: boolean | string
  VITE_AI_ASSISTANT_ENABLED?: string
  VITE_V1_1_ENABLED?: string
}

export function resolveFeatureFlags(env: FeatureFlagEnv) {
  const isTestEnv = env.MODE === 'test' || env.VITEST === true || env.VITEST === 'true'
  const v11Enabled =
    env.VITE_V1_1_ENABLED !== undefined ? env.VITE_V1_1_ENABLED === 'true' : isTestEnv
  const aiAssistantEnabled =
    env.VITE_AI_ASSISTANT_ENABLED !== undefined
      ? env.VITE_AI_ASSISTANT_ENABLED === 'true'
      : true
  return {
    aiAssistantEnabled,
    leaderPlansEnabled: v11Enabled,
  }
}

const flags = resolveFeatureFlags(import.meta.env)
export const AI_ASSISTANT_ENABLED = flags.aiAssistantEnabled
export const LEADER_PLANS_ENABLED = flags.leaderPlansEnabled
