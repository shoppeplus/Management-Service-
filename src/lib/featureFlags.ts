export interface FeatureFlagEnv {
  MODE?: string
  VITEST?: boolean | string
  VITE_AI_ASSISTANT_ENABLED?: string
  VITE_V1_1_ENABLED?: string
  VITE_ACCOUNTING_ENABLED?: string
}

export function resolveFeatureFlags(env: FeatureFlagEnv) {
  const isTestEnv = env.MODE === 'test' || env.VITEST === true || env.VITEST === 'true'
  const v11Enabled =
    env.VITE_V1_1_ENABLED !== undefined ? env.VITE_V1_1_ENABLED === 'true' : isTestEnv
  const aiAssistantEnabled =
    env.VITE_AI_ASSISTANT_ENABLED !== undefined ? env.VITE_AI_ASSISTANT_ENABLED === 'true' : true
  const accountingEnabled =
    env.VITE_ACCOUNTING_ENABLED !== undefined ? env.VITE_ACCOUNTING_ENABLED === 'true' : isTestEnv
  return {
    aiAssistantEnabled,
    leaderPlansEnabled: v11Enabled,
    accountingEnabled,
  }
}

const flags = resolveFeatureFlags(import.meta.env)
// The static Vercel build has no API. Local development can still use the warehouse server.
export const STANDALONE_DEMO =
  import.meta.env.MODE === 'demo' &&
  !import.meta.env.VITE_INVENTORY_API_BASE_URL &&
  !import.meta.env.VITE_API_BASE_URL
export const AI_ASSISTANT_ENABLED = flags.aiAssistantEnabled
export const LEADER_PLANS_ENABLED = flags.leaderPlansEnabled
export const ACCOUNTING_ENABLED = flags.accountingEnabled
