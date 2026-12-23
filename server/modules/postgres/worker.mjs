import { workerData } from 'node:worker_threads'
import pg from 'pg'
import { migrate } from './migrate.mjs'

const { port, signal, connectionString, tls } = workerData
const client = new pg.Client({
  connectionString,
  ssl: tls ? { rejectUnauthorized: true } : false,
  connectionTimeoutMillis: 8000,
  statement_timeout: 15000,
  lock_timeout: 5000,
  idle_in_transaction_session_timeout: 25000,
})
client.on('error', () => {
  /* Subsequent requests fail closed on this handle. */
})
const safeInteger = (value) => {
  const parsed = Number(value)
  if (!Number.isSafeInteger(parsed)) throw new RangeError('Invalid inventory integer')
  return parsed
}
pg.types.setTypeParser(20, safeInteger)
pg.types.setTypeParser(1700, safeInteger)
function reply(message) {
  port.postMessage(message)
  Atomics.store(signal, 0, 1)
  Atomics.notify(signal, 0)
}
function fail(error) {
  const code = error.code === '55P03' ? '40001' : error.code
  const message =
    code === '23514' && /immutable/.test(error.message)
      ? 'Record is immutable'
      : 'PostgreSQL operation failed'
  reply({ error: message, code })
}

async function handle({ kind, sql, values }) {
  if (kind === 'close') return client.end()
  if (kind === 'exec') {
    if (sql === 'BEGIN IMMEDIATE') {
      // A writer that waited must see the previous commit on its first business query.
      await client.query('BEGIN ISOLATION LEVEL READ COMMITTED')
      try {
        if (values.length) {
          // Always take the shared gate first. Migrations and unscoped writers take it exclusively.
          await client.query("SELECT pg_advisory_xact_lock_shared(hashtext('smartsales:writer'))")
          await client.query(
            "SELECT pg_advisory_xact_lock(hashtext('smartsales:tenant'), hashtext($1))",
            values,
          )
        } else {
          await client.query("SELECT pg_advisory_xact_lock(hashtext('smartsales:writer'))")
        }
      } catch (error) {
        await client.query('ROLLBACK')
        throw error
      }
    } else if (sql === 'BEGIN') await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ')
    else if (sql === 'COMMIT' || sql === 'ROLLBACK') {
      const result = await client.query(sql)
      if (result.command !== sql) throw new Error('PostgreSQL transaction aborted')
    } else throw new Error('Unsupported transaction command')
    return
  }
  const result = await client.query(sql, values)
  if (kind === 'run') return { changes: result.rowCount }
  return kind === 'get' ? result.rows[0] : result.rows
}

try {
  await client.connect()
  await client.query("SET TIME ZONE 'UTC'")
  await migrate(client)
  port.on('message', (request) => handle(request).then((value) => reply({ value }), fail))
  reply({ value: true })
} catch (error) {
  fail(error)
  await client.end()
}
