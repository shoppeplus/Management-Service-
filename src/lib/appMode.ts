export function resolveAppMode(env: {
  MODE?: string
  VITEST?: boolean | string
  VITE_APP_MODE?: string
}): 'live' | 'demo' {
  if (env.MODE === 'demo' || env.MODE === 'test' || env.VITEST === true) return 'demo'
  const mode = env.VITE_APP_MODE ?? 'demo'
  if (mode === 'live' || mode === 'demo') return mode
  throw new Error('VITE_APP_MODE phải là demo hoặc live.')
}
