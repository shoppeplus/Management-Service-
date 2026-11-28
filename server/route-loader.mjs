import { existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

/**
 * Auto-discovers backend feature route files matching `server/modules/<feature>/*.routes.mjs`.
 * Each route module may export `handleRoute(ctx)` returning `true` (or Promise<boolean>) when handled.
 */
export async function loadModuleRoutes(
  modulesDir = fileURLToPath(new URL('./modules/', import.meta.url)),
) {
  if (!existsSync(modulesDir)) return []
  const handlers = []
  const entries = readdirSync(modulesDir, { withFileTypes: true }).sort((a, b) =>
    a.name.localeCompare(b.name),
  )
  for (const entry of entries) {
    if (!entry.isDirectory()) continue
    const featureDir = join(modulesDir, entry.name)
    const files = readdirSync(featureDir)
      .filter((name) => name.endsWith('.routes.mjs'))
      .sort()
    for (const file of files) {
      const mod = await import(pathToFileURL(join(featureDir, file)).href)
      if (typeof mod.handleRoute === 'function') {
        handlers.push({
          module: entry.name,
          file,
          handleRoute: mod.handleRoute,
        })
      }
    }
  }
  return handlers
}
