import { existsSync, readFileSync, watch, writeFileSync } from 'node:fs'
import { basename, dirname, resolve } from 'node:path'

export const REALTIME_CHANNEL = 'smartsales_realtime'

const hubs = new WeakMap()
const defaultDbPath = () => resolve(process.env.INVENTORY_DB_PATH || 'var/inventory.sqlite')
const signalPathFor = (dbPath) => `${dbPath}.realtime`

function createHub(db, dbPath = defaultDbPath()) {
  const listenersByTenant = new Map()
  let totalListeners = 0
  let stopBridge = null
  let bridgeStarting = false
  let bridgeRetryTimer = null

  const emitLocal = (tenantId, topic = 'inbox') => {
    const set = listenersByTenant.get(tenantId)
    if (!set?.size) return
    const event = { tenantId, topic, at: new Date().toISOString() }
    for (const listener of [...set]) {
      try {
        listener(event)
      } catch {
        // Isolate subscriber callback failures.
      }
    }
  }

  const emitAll = (topic = 'inbox') => {
    const at = new Date().toISOString()
    for (const [tenantId, set] of listenersByTenant) {
      const event = { tenantId, topic, at }
      for (const listener of [...set]) {
        try {
          listener(event)
        } catch {
          // Isolate subscriber callback failures.
        }
      }
    }
  }

  const schedulePostgresRetry = () => {
    if (totalListeners > 0 && !bridgeRetryTimer) {
      bridgeRetryTimer = setTimeout(() => {
        bridgeRetryTimer = null
        void startPostgresBridge()
      }, 5000)
      bridgeRetryTimer.unref?.()
    }
  }

  const startPostgresBridge = async () => {
    if (bridgeStarting || stopBridge || totalListeners === 0) return
    bridgeStarting = true
    try {
      const unlisten = await db.listen(
        REALTIME_CHANNEL,
        (raw) => {
          try {
            const parsed = JSON.parse(raw)
            if (typeof parsed?.tenantId === 'string' && parsed.tenantId) {
              emitLocal(parsed.tenantId, typeof parsed.topic === 'string' ? parsed.topic : 'inbox')
              return
            }
          } catch {
            // Fall through to broadcast if payload is plain text.
          }
          emitAll('inbox')
        },
        () => {
          stopBridge = null
          schedulePostgresRetry()
        },
      )
      if (totalListeners === 0) {
        await unlisten()
      } else {
        stopBridge = () => {
          void unlisten().catch(() => {})
        }
      }
    } catch {
      schedulePostgresRetry()
    } finally {
      bridgeStarting = false
    }
  }

  const startSqliteWalBridge = () => {
    if (stopBridge || !dbPath || dbPath === ':memory:') return
    const dir = dirname(dbPath)
    if (!existsSync(dir)) return
    const fileName = basename(dbPath)
    const signalFile = `${fileName}.realtime`
    const signalFullPath = signalPathFor(dbPath)
    const watched = new Set([fileName, `${fileName}-wal`, signalFile])
    let debounceTimer = null
    try {
      const watcher = watch(dir, (_eventType, changed) => {
        if (changed && !watched.has(String(changed))) return
        if (debounceTimer) clearTimeout(debounceTimer)
        debounceTimer = setTimeout(() => {
          debounceTimer = null
          try {
            if (existsSync(signalFullPath)) {
              const parsed = JSON.parse(readFileSync(signalFullPath, 'utf8'))
              if (typeof parsed?.tenantId === 'string' && parsed.tenantId) {
                emitLocal(
                  parsed.tenantId,
                  typeof parsed.topic === 'string' ? parsed.topic : 'inbox',
                )
                return
              }
            }
          } catch {
            // Fall back to waking active tenant listeners.
          }
          emitAll('inbox')
        }, 80)
        debounceTimer.unref?.()
      })
      watcher.on?.('error', () => {
        // Ignore transient OS filesystem watch errors.
      })
      watcher.unref?.()
      stopBridge = () => {
        if (debounceTimer) clearTimeout(debounceTimer)
        watcher.close()
      }
    } catch {
      // Directory watch unavailable on this filesystem.
    }
  }

  const ensureBridge = () => {
    if (stopBridge || totalListeners === 0) return
    if (typeof db?.listen === 'function') {
      void startPostgresBridge()
      return
    }
    startSqliteWalBridge()
  }

  const teardownBridgeIfIdle = () => {
    if (totalListeners > 0) return
    if (bridgeRetryTimer) {
      clearTimeout(bridgeRetryTimer)
      bridgeRetryTimer = null
    }
    if (stopBridge) {
      const stop = stopBridge
      stopBridge = null
      stop()
    }
  }

  return {
    publish(tenantId, topic = 'inbox') {
      emitLocal(tenantId, topic)
    },
    subscribe(tenantId, listener) {
      let set = listenersByTenant.get(tenantId)
      if (!set) {
        set = new Set()
        listenersByTenant.set(tenantId, set)
      }
      set.add(listener)
      totalListeners += 1
      ensureBridge()
      return () => {
        const current = listenersByTenant.get(tenantId)
        if (!current?.delete(listener)) return
        totalListeners = Math.max(0, totalListeners - 1)
        if (!current.size) listenersByTenant.delete(tenantId)
        teardownBridgeIfIdle()
      }
    },
    activeCount() {
      return totalListeners
    },
  }
}

export function getRealtimeHub(db, dbPath) {
  if (!db || typeof db !== 'object') return createHub(db, dbPath)
  let hub = hubs.get(db)
  if (!hub) {
    hub = createHub(db, dbPath)
    hubs.set(db, hub)
  }
  return hub
}

export async function notifyRealtimeChange(db, tenantId, topic = 'inbox') {
  if (!tenantId) return
  if (db && typeof db === 'object' && hubs.has(db)) {
    hubs.get(db).publish(tenantId, topic)
  }
  if (typeof db?.notify === 'function') {
    try {
      await db.notify(REALTIME_CHANNEL, JSON.stringify({ tenantId, topic }))
    } catch {
      // Realtime push is best-effort; never fail committed writes.
    }
    return
  }
  if (process.env.VITEST && !process.env.INVENTORY_DB_PATH) return
  const dbPath = defaultDbPath()
  if (dbPath && dbPath !== ':memory:' && existsSync(dirname(dbPath))) {
    try {
      writeFileSync(
        signalPathFor(dbPath),
        JSON.stringify({ tenantId, topic, at: new Date().toISOString() }),
      )
    } catch {
      // Best-effort local cross-process signal.
    }
  }
}
