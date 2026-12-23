import { execFileSync } from 'node:child_process'
import { createHash, randomUUID } from 'node:crypto'
import { once } from 'node:events'
import {
  createReadStream,
  existsSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { basename, dirname, join, resolve } from 'node:path'
import { performance } from 'node:perf_hooks'

async function digest(file) {
  const hash = createHash('sha256')
  for await (const chunk of createReadStream(file)) hash.update(chunk)
  return hash.digest('hex')
}

export async function localPort() {
  const server = createServer()
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const { port } = server.address()
  server.close()
  await once(server, 'close')
  return port
}

// Only the test owns these data directories. Never take a target URL or PGDATA as input.
export function recoveryCluster(bin) {
  const tmp = resolve(tmpdir())
  const root = mkdtempSync(join(tmp, 'smartsales-recovery-'))
  const source = join(root, 'source')
  const restored = join(root, 'restored')
  const archive = join(root, 'backup.tar')
  const password = randomUUID()
  const options = { windowsHide: true, timeout: 120000 }
  const pg = (command, ...args) =>
    execFileSync(
      join(bin, command + (process.platform === 'win32' ? '.exe' : '')),
      args,
      command === 'pg_ctl' ? { ...options, stdio: 'ignore' } : options,
    )
  let active
  async function start(dir) {
    const port = await localPort()
    pg(
      'pg_ctl',
      '-D',
      dir,
      '-w',
      '-l',
      join(root, 'server.log'),
      '-o',
      '-h 127.0.0.1 -p ' + port,
      'start',
    )
    active = dir
    return 'postgres://postgres:' + password + '@127.0.0.1:' + port + '/postgres'
  }
  function stop() {
    if (active) pg('pg_ctl', '-D', active, '-w', '-m', 'fast', 'stop')
    active = undefined
  }
  return {
    async init() {
      const file = join(root, 'password')
      writeFileSync(file, password + '\n', { mode: 0o600, flag: 'wx' })
      pg(
        'initdb',
        '-D',
        source,
        '-U',
        'postgres',
        '-A',
        'scram-sha-256',
        '--pwfile=' + file,
        '-E',
        'UTF8',
        '--locale=C',
      )
      return start(source)
    },
    async backup() {
      if (active !== source) throw new Error('Expected a running disposable source')
      const begin = performance.now()
      stop()
      execFileSync('tar', ['-cf', archive, '-C', source, '.'], options)
      const checksum = await digest(archive)
      console.log('Offline backup', {
        bytes: statSync(archive).size,
        ms: Math.round(performance.now() - begin),
        checksum,
      })
      return checksum
    },
    async restore(checksum) {
      const begin = performance.now()
      if (active || (await digest(archive)) !== checksum)
        throw new Error('Unsafe restore or checksum mismatch')
      mkdirSync(restored, { mode: 0o700 })
      execFileSync('tar', ['-xf', archive, '-C', restored], options)
      const url = await start(restored)
      console.log('Restore to ready (ms)', Math.round(performance.now() - begin))
      return url
    },
    dispose() {
      stop()
      // pg_ctl can finish before Windows releases the last log or data file handle.
      // Keep disposal synchronous for callers that use it in a finally block.
      for (let attempt = 0; ; attempt++) {
        if (
          dirname(root) !== tmp ||
          !basename(root).startsWith('smartsales-recovery-') ||
          [source, restored].some((dir) => existsSync(join(dir, 'postmaster.pid')))
        )
          throw new Error('Refusing to clean up unexpected or running cluster')
        try {
          rmSync(root, { recursive: true, force: true })
          return
        } catch (error) {
          if (attempt >= 5 || !['EPERM', 'EBUSY', 'ENOTEMPTY'].includes(error.code)) throw error
          Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 100 * 2 ** attempt)
        }
      }
    },
  }
}
