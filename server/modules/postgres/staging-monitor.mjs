import { randomUUID } from 'node:crypto'
import { createWriteStream, mkdirSync } from 'node:fs'
import { performance } from 'node:perf_hooks'

const routes = new Set([
  'auth/login',
  'auth/logout',
  'auth/me',
  'health',
  'inventory/workspace',
  'inventory/commands',
  'inventory/snapshot',
  'inventory/exports/query',
  'accounting/journals',
  'orders',
  'customers',
  'operations/tickets',
  'team/scope',
  'jobs',
  'notifications',
])
const views = new Set(
  'overview orders documents fulfillment stock catalog lots purchasing settings channels counts reservations serials history returns'.split(
    ' ',
  ),
)

// Only allow fixed labels. A raw path or query can contain personal or session data.
export function monitor(record, clock = () => performance.now()) {
  return (request, response) => {
    const start = clock()
    const url = URL.parse(request.url, 'http://localhost')
    const path = url?.pathname.replace(/^\/api\/v1\//, '')
    const route = routes.has(path) ? path : 'other'
    const view = route === 'inventory/workspace' ? url.searchParams.get('view') : null
    const id = randomUUID()
    response.setHeader('X-Request-ID', id)
    function complete() {
      response.off('finish', complete)
      response.off('close', complete)
      const ms = Math.round((clock() - start) * 100) / 100
      record({
        at: new Date().toISOString(),
        id,
        method: request.method,
        route,
        view: views.has(view) ? view : null,
        status: response.writableFinished ? response.statusCode : 0,
        ms,
        slow: ms > 15000,
      })
    }
    response.once('finish', complete)
    response.once('close', complete)
  }
}

export function watchApi(server) {
  const dir = 'var/staging-logs'
  mkdirSync(dir, { recursive: true })
  const path = dir + '/api-' + Date.now() + '-' + randomUUID() + '.log'
  const log = createWriteStream(path, { flags: 'wx', mode: 0o600 })
  log.on('error', () =>
    console.error('Không ghi được log API. Kiểm tra quyền ghi và dung lượng đĩa.'),
  )
  let requests = 0,
    errors = 0,
    slow = 0
  const recent = []
  function summary() {
    if (!recent.length) return
    const times = recent.toSorted((a, b) => a - b)
    console.log('API', {
      requests,
      errors,
      slow,
      recent: times.length,
      p95ms: times[Math.ceil(times.length * 0.95) - 1],
      maxMs: times.at(-1),
    })
  }
  server.prependListener(
    'request',
    monitor((row) => {
      requests++
      recent[(requests - 1) % 1000] = row.ms
      if (row.slow) slow++
      if (row.status === 0 || row.status >= 400) errors++
      const line = JSON.stringify(row)
      if (!log.destroyed) log.write(line + '\n')
      if (row.slow || row.status === 0 || row.status >= 400) console.warn(line)
      if (requests % 50 === 0) summary()
    }),
  )
  server.once('close', () => {
    summary()
    log.end()
  })
  console.log('Log API', path)
}
