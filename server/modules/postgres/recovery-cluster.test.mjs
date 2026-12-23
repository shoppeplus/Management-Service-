import { join } from 'node:path'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { existsSync, rmSync } from 'node:fs'
import { recoveryCluster } from './recovery-cluster.mjs'

vi.mock('node:fs', async (original) => ({
  ...(await original()),
  mkdtempSync: (prefix) => prefix + 'fixture',
  existsSync: vi.fn(() => false),
  rmSync: vi.fn(),
}))

beforeEach(() => {
  vi.spyOn(Atomics, 'wait').mockReturnValue('timed-out')
})

afterEach(() => {
  vi.resetAllMocks()
  vi.restoreAllMocks()
})

function fail(code) {
  return () => {
    throw Object.assign(new Error(code), { code })
  }
}

it('retries transient Windows cleanup failures against the same stopped cluster', () => {
  vi.mocked(rmSync).mockImplementationOnce(fail('EPERM')).mockImplementationOnce(fail('EBUSY'))
  const cluster = recoveryCluster('unused')
  cluster.dispose()
  expect(rmSync).toHaveBeenCalledTimes(3)
  expect(vi.mocked(Atomics.wait).mock.calls.map((call) => call[3])).toEqual([100, 200])
  const [root] = vi.mocked(rmSync).mock.calls[0]
  for (const [target] of vi.mocked(rmSync).mock.calls) expect(target).toBe(root)
  expect(existsSync).toHaveBeenCalledWith(join(root, 'source', 'postmaster.pid'))
  expect(existsSync).toHaveBeenCalledWith(join(root, 'restored', 'postmaster.pid'))
})

it('rechecks the PID guard before a retry', () => {
  vi.mocked(rmSync).mockImplementationOnce(() => {
    vi.mocked(existsSync).mockReturnValue(true)
    fail('EPERM')()
  })
  expect(() => recoveryCluster('unused').dispose()).toThrow(/Refusing/)
  expect(rmSync).toHaveBeenCalledTimes(1)
})

it('surfaces permanent errors and stops retrying', () => {
  vi.mocked(rmSync).mockImplementation(fail('EPERM'))
  expect(() => recoveryCluster('unused').dispose()).toThrow('EPERM')
  expect(vi.mocked(rmSync).mock.calls.length).toBeGreaterThan(1)
  expect(vi.mocked(rmSync).mock.calls.length).toBeLessThanOrEqual(6)
})

it('does not retry an unrelated error', () => {
  vi.mocked(rmSync).mockImplementation(fail('EINVAL'))
  expect(() => recoveryCluster('unused').dispose()).toThrow('EINVAL')
  expect(rmSync).toHaveBeenCalledTimes(1)
})
