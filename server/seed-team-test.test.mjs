// @vitest-environment node
import { it, expect } from 'vitest'
import { randomUUID } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

it('seeds only explicit test runs into fresh isolated directories without printing credentials', () => {
  const cwd = mkdtempSync(join(tmpdir(), 'seed-check-'))
  const secret = randomUUID() + 'Aa1!'
  const run = (mode, overrides = {}) =>
    spawnSync(process.execPath, ['--experimental-sqlite', resolve('server/seed-team-test.mjs')], {
      cwd,
      encoding: 'utf8',
      windowsHide: true,
      env: {
        SystemRoot: process.env.SystemRoot,
        TEMP: cwd,
        TMP: cwd,
        TMPDIR: cwd,
        NODE_ENV: mode,
        SEED_TEST_PASSWORD: secret,
        ...overrides,
      },
    })
  try {
    for (const mode of ['production', 'staging', 'development', ''])
      expect(run(mode).status).toBe(1)
    expect(run('test', { SEED_TEST_PASSWORD: '' }).status).toBe(1)
    expect(run('test', { INVENTORY_DB_PATH: 'live.db' }).status).toBe(1)
    expect(existsSync(join(cwd, 'live.db'))).toBe(false)
    const result = run('test')
    expect(result.status).toBe(0)
    expect(result.stdout + result.stderr).not.toContain(secret)
    expect(result.stdout).toContain('smartsales-team-')
    expect(existsSync(join(cwd, 'var'))).toBe(false)
  } finally {
    rmSync(cwd, { recursive: true, force: true })
  }
}, 20000)
