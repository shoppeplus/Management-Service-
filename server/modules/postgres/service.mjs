import { Worker, MessageChannel, receiveMessageOnPort } from 'node:worker_threads'
import { postgresQuery } from './sql.mjs'

// The protected HTTP entrypoints and repository callbacks are synchronous.
// Each handle owns one worker and one physical connection, including during BEGIN/COMMIT.
export function postgresOptions(connectionString) {
  if (!URL.canParse(connectionString)) throw new Error('Invalid PostgreSQL configuration')
  const url = new URL(connectionString)
  const local = ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname)
  if (
    !['postgres:', 'postgresql:'].includes(url.protocol) ||
    !url.hostname ||
    url.pathname.length < 2 ||
    [...url.searchParams.keys()].some((name) => name !== 'sslmode') ||
    (url.search &&
      (url.searchParams.getAll('sslmode').length !== 1 ||
        url.searchParams.get('sslmode') !== 'verify-full'))
  )
    throw new Error('PostgreSQL requires an explicit database and verified TLS')
  return { connectionString, tls: !local || url.search !== '' }
}
/** @deprecated Use `openPostgresPool()` from `./pool.mjs` for non-blocking async PostgreSQL access. */
export function openPostgres(connectionString) {
  const config = postgresOptions(connectionString)
  const { port1, port2 } = new MessageChannel()
  const signal = new Int32Array(new SharedArrayBuffer(4))
  const worker = new Worker(new URL('./worker.mjs', import.meta.url), {
    workerData: { ...config, port: port2, signal },
    transferList: [port2],
  })
  let closed = false
  let active = false
  function stop() {
    closed = true
    port1.close()
    void worker.terminate()
  }
  worker.on('error', stop)
  function receive() {
    if (Atomics.wait(signal, 0, 0, 30000) === 'timed-out') {
      stop()
      throw new Error('PostgreSQL worker timed out')
    }
    const reply = receiveMessageOnPort(port1)?.message
    if (!reply) {
      stop()
      throw new Error('PostgreSQL worker stopped')
    }
    if (reply.error) throw Object.assign(new Error(reply.error), { code: reply.code })
    return reply.value
  }
  function call(kind, sql, values = []) {
    if (closed) throw new Error('PostgreSQL connection closed')
    Atomics.store(signal, 0, 0)
    port1.postMessage({ kind, sql, values })
    return receive()
  }
  try {
    receive()
  } catch (error) {
    stop()
    throw error
  }
  return {
    get isTransaction() {
      return active
    },
    prepare(source) {
      const sql = postgresQuery(source)
      return {
        run: (...values) => call('run', sql, values),
        get: (...values) => call('get', sql, values),
        all: (...values) => call('all', sql, values),
      }
    },
    tenantWriter(tenantId) {
      return { exec: (sql) => this.exec(sql, tenantId) }
    },
    exec(sql, tenantId) {
      if (sql.startsWith('BEGIN') && active) throw new Error('Nested transaction')
      call('exec', sql, sql === 'BEGIN IMMEDIATE' && tenantId ? [tenantId] : [])
      active = sql.startsWith('BEGIN')
    },
    close() {
      if (closed) return
      try {
        call('close')
      } finally {
        stop()
      }
    },
  }
}
