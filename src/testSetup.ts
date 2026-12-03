import { configure } from '@testing-library/dom'

configure({ asyncUtilTimeout: 5000 })

function createMemoryStorage(): Storage {
  const values = new Map<string, string>()
  return {
    get length() {
      return values.size
    },
    clear: () => values.clear(),
    getItem: (key) => values.get(key) ?? null,
    key: (index) => [...values.keys()][index] ?? null,
    removeItem: (key) => {
      values.delete(key)
    },
    setItem: (key, value) => {
      values.set(key, String(value))
    },
  }
}

for (const name of ['localStorage', 'sessionStorage'] as const) {
  const current = (globalThis as Record<string, unknown>)[name] as Storage | undefined
  if (!current || typeof current.getItem !== 'function') {
    const store = createMemoryStorage()
    Object.defineProperty(globalThis, name, { configurable: true, value: store })
    if (typeof window !== 'undefined') {
      Object.defineProperty(window, name, { configurable: true, value: store })
    }
  }
}
