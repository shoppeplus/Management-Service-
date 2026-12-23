// @vitest-environment jsdom
import { it, expect } from 'vitest'
import { resolveAppMode } from './appMode'
import { resolveOperation } from './routes'
import type { ModuleManifest } from '../types/moduleManifest'
it('fails closed on invalid live configuration and unknown paths', () => {
  expect(() => resolveAppMode({ MODE: 'production', VITE_APP_MODE: 'liv' })).toThrow(
    /VITE_APP_MODE/,
  )
  expect(resolveAppMode({ MODE: 'production', VITE_APP_MODE: 'live' })).toBe('live')
  expect(resolveAppMode({ MODE: 'demo', VITE_APP_MODE: 'live' })).toBe('demo')
  expect(resolveOperation('/orders-extra')).toBeUndefined()
  expect(resolveOperation('/administer')).toBeUndefined()
  expect(resolveOperation('/admin/employees/a')?.name).toBe('Admin')
  expect(resolveOperation('/inventory/counts')?.name).toBe('Inventory')
  expect(resolveOperation('/unmapped')).toBeUndefined()
})
it('checks actual eager manifest routes against the access map', () => {
  const manifests = import.meta.glob<{ manifest: ModuleManifest }>(
    '../modules/*/manifest.{ts,tsx}',
    { eager: true },
  )
  const paths = new Set<string>()
  for (const { manifest } of Object.values(manifests)) {
    for (const route of manifest.routes) {
      expect(paths.has(route.path)).toBe(false)
      paths.add(route.path)
      expect(route.moduleAccess, route.path).toBeTruthy()
      if (route.layout === 'operations') {
        const mapped = resolveOperation(route.path)
        expect(mapped, route.path).toBeDefined()
        expect(mapped?.name).toBe(route.moduleAccess)
      }
    }
  }
  expect(paths.has('/inbox')).toBe(true)
})
