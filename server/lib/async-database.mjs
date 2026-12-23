import { AsyncLocalStorage } from 'node:async_hooks'

const asyncDbCache = new WeakMap()

/**
 * Strangler-Fig async database facade.
 * Wraps both synchronous SQLite/legacy handles and native async `pg.Pool` handles
 * behind one consistent Promise-based contract so backend modules can migrate
 * incrementally without blocking the Node.js event loop on PostgreSQL.
 */
export function createAsyncDatabase(db) {
  if (db?.isAsync) return db
  if (db && typeof db === 'object' && asyncDbCache.has(db)) return asyncDbCache.get(db)

  const txStore = new AsyncLocalStorage()
  let txQueue = Promise.resolve()

  const wrapPrepared = (target, resolveActive = false) => ({
    prepare(sql) {
      return {
        run: async (...values) => {
          const active = resolveActive ? txStore.getStore() : null
          return (active ? active.prepare(sql) : target.prepare(sql)).run(...values)
        },
        get: async (...values) => {
          const active = resolveActive ? txStore.getStore() : null
          return (active ? active.prepare(sql) : target.prepare(sql)).get(...values)
        },
        all: async (...values) => {
          const active = resolveActive ? txStore.getStore() : null
          return (active ? active.prepare(sql) : target.prepare(sql)).all(...values)
        },
      }
    },
  })

  const runTransaction = (work, { tenantId, mode = 'immediate' } = {}) => {
    const active = txStore.getStore()
    if (active) return Promise.resolve().then(() => work(active))

    const execute = async () => {
      const beginSql = mode === 'repeatable' ? 'BEGIN' : 'BEGIN IMMEDIATE'
      const writer =
        mode === 'immediate' && tenantId && typeof db.tenantWriter === 'function'
          ? db.tenantWriter(tenantId)
          : db
      writer.exec(beginSql)
      try {
        const txHandle = {
          isAsync: true,
          isTransaction: true,
          ...wrapPrepared(db),
        }
        const result = await txStore.run(txHandle, () => work(txHandle))
        db.exec('COMMIT')
        return result
      } catch (error) {
        try {
          db.exec('ROLLBACK')
        } catch {
          /* Ignore rollback errors when already aborted. */
        }
        throw error
      }
    }

    const next = txQueue.then(execute, execute)
    txQueue = next.catch(() => {})
    return next
  }

  const facade = {
    isAsync: true,
    ...(db?.isTransaction !== undefined ? { isTransaction: db.isTransaction } : {}),
    dialect: typeof db?.tenantWriter === 'function' ? 'postgres-sync-bridge' : 'sqlite',
    ...wrapPrepared(db, true),
    transaction: runTransaction,
    tenantWriter(tenantId) {
      return {
        transaction: (work) => runTransaction(work, { tenantId }),
      }
    },
    async close() {
      db.close()
    },
  }
  if (db && typeof db === 'object') asyncDbCache.set(db, facade)
  return facade
}
