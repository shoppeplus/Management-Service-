import { execFile } from 'node:child_process'
import { mkdtemp, rm, mkdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import process from 'node:process'
import { promisify } from 'node:util'
import { preview } from 'vite'

const run = promisify(execFile)
const chrome =
  process.env.CHROME_BIN ||
  (process.platform === 'win32'
    ? 'C:/Program Files/Google/Chrome/Application/chrome.exe'
    : 'google-chrome')
const target = resolve(process.argv[2] || 'dist/screenshots')
await mkdir(target, { recursive: true })
const server = await preview({
  configFile: false,
  envFile: false,
  preview: { host: '127.0.0.1', port: 4179, open: false },
})
const url = server.resolvedUrls.local[0]
try {
  for (const [path, marker] of [
    ['inbox', 'composer'],
    ['reports', 'dashboard-heading'],
    ['inventory', 'mx-auto my-10'],
    ['accounting', 'mx-auto my-10'],
    ['admin/employees', 'mx-auto my-10'],
  ]) {
    for (const size of ['1440,900', '390,844']) {
      const profile = await mkdtemp(join(tmpdir(), 'smartsales-browser-'))
      const key = path.replace('/', '-') + '-' + size.split(',')[0]
      try {
        const { stdout } = await run(
          chrome,
          [
            '--headless=new',
            '--no-first-run',
            '--disable-background-networking',
            '--disable-extensions',
            '--hide-scrollbars',
            '--disable-gpu',
            '--user-data-dir=' + profile,
            '--window-size=' + size,
            '--virtual-time-budget=7000',
            '--screenshot=' + join(target, key + '.png'),
            '--dump-dom',
            url + path,
          ],
          { maxBuffer: 1e7, windowsHide: true, timeout: 35000 },
        )
        const classes = Array.from(stdout.matchAll(/class="([^"]+)"/g), (row) => row[1])
        if (!classes.some((name) => name.includes(marker)))
          throw new Error(key + ' missing ' + marker + ' ' + classes.slice(0, 6).join(','))
        process.stdout.write(key + ' ' + marker + ' rendered\n')
      } finally {
        await rm(profile, { recursive: true, force: true, maxRetries: 5 })
      }
    }
  }
} finally {
  await server.close()
}
