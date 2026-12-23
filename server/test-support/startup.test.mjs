import { EventEmitter } from 'node:events'
import { PassThrough } from 'node:stream'
import { expect, it, vi } from 'vitest'
import { waitForStartup, stopServer } from './startup.mjs'

function server() {
  return Object.assign(new EventEmitter(), {
    stdout: new PassThrough(),
    stderr: new PassThrough(),
  })
}

it('only accepts the full listening banner on the requested port across chunks', async () => {
  const child = server()
  const ready = waitForStartup(child, 3210, new AbortController().signal)
  child.stdout.write('Inventory API: http://127.0.0.1:32101/api/v1\n')
  expect(child.listenerCount('close')).toBe(1)
  child.stdout.write('Inventory AP')
  child.stdout.write('I: http://127.0.0.1:3210/api/v1\r\n')
  child.emit('close', 1)
  await ready
  expect(child.listenerCount('error')).toBe(0)
})

it('reports early exit and releases listeners on cancellation', async () => {
  const controller = new AbortController()
  const child = server()
  const exited = waitForStartup(child, 3210, controller.signal)
  child.emit('close', 7)
  await expect(exited).rejects.toThrow('before listen (7)')
  const pending = waitForStartup(child, 3210, controller.signal)
  controller.abort(new Error('deadline'))
  await expect(pending).rejects.toThrow('deadline')
  expect(child.listenerCount('close')).toBe(0)
  expect(child.stdout.listenerCount('data')).toBe(0)
})

it('waits for close even if graceful termination takes too long', async () => {
  vi.useFakeTimers()
  try {
    const child = Object.assign(server(), {
      pid: 1,
      exitCode: null,
      signalCode: null,
      kill: vi.fn(),
    })
    const stopped = stopServer(child)
    expect(child.kill).toHaveBeenCalledWith('SIGTERM')
    vi.advanceTimersByTime(3000)
    expect(child.kill).toHaveBeenCalledWith('SIGKILL')
    child.emit('close')
    await stopped
    expect(vi.getTimerCount()).toBe(0)
  } finally {
    vi.useRealTimers()
  }
})
