import { AsyncLocalStorage } from 'node:async_hooks'
import pg from 'pg'
import { migrate } from './migrate.mjs'
import { postgresOptions } from './service.mjs'
import { postgresQuery } from './sql.mjs'

let parsersConfigured = false

function configureTypeParsers() {
  if (parsersConfigured) return
  const safeInteger = (value) => {
    const parsed = Number(value)
    if (!Number.isSafeInteger(parsed)) throw new RangeError('Invalid inventory integer')
    return parsed
  }
  pg.types.setTypeParser(20, safeInteger)
  pg.types.setTypeParser(1700, safeInteger)
  parsersConfigured = true
}

export function normalizePostgresError(error) {
  if (!error?.code) return error
  const code = error.code === '55P03' ? '40001' : error.code
  const message =
    code === '23514' && /immutable/.test(String(error.message ?? ''))
      ? 'Record is immutable'
      : 'PostgreSQL operation failed'
  return Object.assign(new Error(message), { code, cause: error })
}

function bindClient(executor, txStore = null) {
  return {
    prepare(source) {
      const sql = postgresQuery(source)
      const target = () => txStore?.getStore()?.client ?? executor
      return {
        async run(...values) {
          try {
            const result = await target().query(sql, values)
            return { changes: result.rowCount ?? 0 }
          } catch (error) {
            throw normalizePostgresError(error)
          }
        },
        async get(...values) {
          try {
            const result = await target().query(sql, values)
            return result.rows[0]
          } catch (error) {
            throw normalizePostgresError(error)
          }
        },
        async all(...values) {
          try {
            const result = await target().query(sql, values)
            return result.rows
          } catch (error) {
            throw normalizePostgresError(error)
          }
        },
      }
    },
  }
}

export async function openPostgresPool(
  connectionString,
  {
    max = 20,
    idleTimeoutMillis = 30000,
    connectionTimeoutMillis = 8000,
    runMigrations = true,
    poolFactory = (config) => new pg.Pool(config),
  } = {},
) {
  const config = postgresOptions(connectionString)
  configureTypeParsers()

  const pool = poolFactory({
    connectionString: config.connectionString,
    ssl: config.tls ? { rejectUnauthorized: true } : false,
    max,
    idleTimeoutMillis,
    connectionTimeoutMillis,
    statement_timeout: 15000,
    lock_timeout: 5000,
    idle_in_transaction_session_timeout: 25000,
  })
  pool.on?.('error', () => {
    /* Idle client errors surface on the next checked-out query. */
  })

  if (runMigrations) {
    const client = await pool.connect()
    try {
      await client.query("SET TIME ZONE 'UTC'")
      await migrate(client)
    } catch (error) {
      client.release(error)
      await pool.end()
      throw error
    }
    client.release()
  }

  let closed = false
  const txStore = new AsyncLocalStorage()
  const assertOpen = () => {
    if (closed) throw new Error('PostgreSQL pool closed')
  }

  const runTransaction = async (work, { tenantId, mode = 'immediate' } = {}) => {
    assertOpen()
    const active = txStore.getStore()
    if (active) return Promise.resolve().then(() => work(active.txHandle))
    const client = await pool.connect()
    let started = false
    try {
      await client.query("SET TIME ZONE 'UTC'")
      if (mode === 'immediate') {
        await client.query('BEGIN ISOLATION LEVEL READ COMMITTED')
        started = true
        if (tenantId) {
          await client.query("SELECT pg_advisory_xact_lock_shared(hashtext('smartsales:writer'))")
          await client.query(
            "SELECT pg_advisory_xact_lock(hashtext('smartsales:tenant'), hashtext($1))",
            [tenantId],
          )
        } else {
          await client.query("SELECT pg_advisory_xact_lock(hashtext('smartsales:writer'))")
        }
      } else {
        await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ')
        started = true
      }

      const txHandle = {
        isAsync: true,
        isTransaction: true,
        dialect: 'postgres',
        ...bindClient(client),
      }
      txHandle.transaction = (nestedWork) => Promise.resolve().then(() => nestedWork(txHandle))
      const result = await txStore.run({ client, txHandle }, () => work(txHandle))
      const commit = await client.query('COMMIT')
      started = false
      if (commit?.command && commit.command !== 'COMMIT') {
        throw new Error('PostgreSQL transaction aborted')
      }
      return result
    } catch (error) {
      if (started) {
        try {
          await client.query('ROLLBACK')
        } catch {
          /* Ignore rollback errors on broken connections. */
        }
      }
      throw error?.code && error?.message === 'Record is immutable'
        ? error
        : error?.name === 'DomainError'
          ? error
          : error?.code
            ? normalizePostgresError(error)
            : error
    } finally {
      client.release()
    }
  }

  const base = bindClient(
    {
      query: async (sql, values) => {
        assertOpen()
        return pool.query(sql, values)
      },
    },
    txStore,
  )

  return {
    isAsync: true,
    get isTransaction() {
      return Boolean(txStore.getStore())
    },
    dialect: 'postgres',
    ...base,
    transaction: runTransaction,
    tenantWriter(tenantId) {
      return {
        transaction: (work) => runTransaction(work, { tenantId, mode: 'immediate' }),
      }
    },
    stats() {
      return {
        totalCount: pool.totalCount ?? 0,
        idleCount: pool.idleCount ?? 0,
        waitingCount: pool.waitingCount ?? 0,
      }
    },
    async notify(channel, payload = '') {
      assertOpen()
      if (!/^[a-z][a-z0-9_]{0,62}$/.test(channel))
        throw new Error('Invalid PostgreSQL notification channel')
      await pool.query('SELECT pg_notify($1, $2)', [channel, String(payload).slice(0, 7500)])
    },
    async listen(channel, onMessage, onDisconnect) {
      assertOpen()
      if (!/^[a-z][a-z0-9_]{0,62}$/.test(channel))
        throw new Error('Invalid PostgreSQL notification channel')
      const client = await pool.connect()
      let released = false
      const handle = (message) => {
        if (message?.channel === channel) onMessage(message.payload ?? '')
      }
      const handleDisconnect = (error) => {
        if (released) return
        released = true
        client.off('notification', handle)
        client.off('error', handleDisconnect)
        client.off('end', handleDisconnect)
        try {
          client.release(error || true)
        } catch {
          // Ignore double-release errors on already-closed clients.
        }
        onDisconnect?.(error)
      }
      client.on('notification', handle)
      client.on('error', handleDisconnect)
      client.on('end', handleDisconnect)
      try {
        await client.query(`LISTEN ${channel}`)
      } catch (error) {
        handleDisconnect(error)
        throw error
      }
      return async () => {
        if (released) return
        released = true
        client.off('notification', handle)
        client.off('error', handleDisconnect)
        client.off('end', handleDisconnect)
        try {
          await client.query(`UNLISTEN ${channel}`)
          client.release()
        } catch (error) {
          client.release(error)
        }
      }
    },
    async close() {
      if (closed) return
      closed = true
      await pool.end()
    },
  }
}
