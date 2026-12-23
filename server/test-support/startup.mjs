import { createInterface } from 'node:readline'

// Use the runner's cancellation deadline for the whole startup, including cold imports.
export async function waitForStartup(child, port, signal) {
  const expected = 'Inventory API: http://127.0.0.1:' + port + '/api/v1'
  child.stderr.resume()
  const lines = createInterface({ input: child.stdout, crlfDelay: Infinity })
  try {
    await new Promise((resolve, reject) => {
      function finish(error) {
        lines.off('line', check)
        child.off('error', finish)
        child.off('close', exited)
        signal.removeEventListener('abort', cancel)
        if (error) reject(error)
        else resolve()
      }
      function check(line) {
        if (line === expected) finish()
      }
      function exited(code, reason) {
        finish(new Error('Server exited before listen (' + (code ?? reason) + ')'))
      }
      function cancel() {
        finish(signal.reason)
      }
      signal.throwIfAborted()
      lines.on('line', check)
      child.once('error', finish)
      child.once('close', exited)
      signal.addEventListener('abort', cancel)
    })
  } finally {
    lines.close()
  }
}

export async function stopServer(child) {
  if (!child?.pid || child.exitCode !== null || child.signalCode !== null) return
  const closed = new Promise((resolve) => child.once('close', resolve))
  child.kill('SIGTERM')
  const force = setTimeout(() => child.kill('SIGKILL'), 3000)
  try {
    await closed
  } finally {
    clearTimeout(force)
  }
}
