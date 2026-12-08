// @vitest-environment node
import { createHmac } from 'node:crypto'
import { spawn } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { once } from 'node:events'
import { createConnection, createServer } from 'node:net'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { openDatabase } from './database.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
const webhookPath = fileURLToPath(new URL('./facebook-webhook.mjs', import.meta.url))

async function getFreePort() {
  const server = createServer()
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const { port } = server.address()
  await new Promise((resolve, reject) =>
    server.close((error) => (error ? reject(error) : resolve())),
  )
  return port
}

async function startWebhook() {
  const directory = mkdtempSync(join(tmpdir(), 'smartsales-facebook-webhook-'))
  const dbPath = join(directory, 'inventory.sqlite')
  const port = await getFreePort()
  const appSecret = 'test-facebook-app-secret'
  const child = spawn(process.execPath, ['--experimental-sqlite', webhookPath], {
    cwd: root,
    env: {
      ...process.env,
      FACEBOOK_WEBHOOK_PORT: String(port),
      FACEBOOK_WEBHOOK_HOST: '127.0.0.1',
      FACEBOOK_WEBHOOK_VERIFY_TOKEN: 'test-verify-token',
      FACEBOOK_APP_SECRET: appSecret,
      INVENTORY_DB_PATH: dbPath,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  const output = { value: '' }

  try {
    await waitForServer(child, output)
  } catch (error) {
    child.kill('SIGTERM')
    rmSync(directory, { recursive: true, force: true })
    throw error
  }

  return {
    appSecret,
    baseUrl: `http://127.0.0.1:${port}/webhooks/facebook`,
    child,
    dbPath,
    directory,
  }
}

async function stopWebhook({ child, directory }) {
  if (child.exitCode === null) {
    child.kill('SIGTERM')
    await Promise.race([once(child, 'exit'), new Promise((resolve) => setTimeout(resolve, 3000))])
  }
  rmSync(directory, { recursive: true, force: true })
}

async function rawRequest(port, request) {
  return new Promise((resolve, reject) => {
    const socket = createConnection(port, '127.0.0.1')
    const chunks = []
    const timeout = setTimeout(() => {
      socket.destroy()
      reject(new Error('Malformed request timed out'))
    }, 5000)
    socket.on('connect', () => socket.write(request))
    socket.on('data', (chunk) => chunks.push(chunk))
    socket.on('error', (error) => {
      clearTimeout(timeout)
      reject(error)
    })
    socket.on('end', () => {
      clearTimeout(timeout)
      resolve(Buffer.concat(chunks).toString('utf8'))
    })
  })
}

function waitForServer(child, output) {
  let timeout
  const started = Promise.race([
    new Promise((resolve, reject) => {
      child.stdout.on('data', (chunk) => {
        output.value += String(chunk)
        if (output.value.includes('Facebook Messenger webhook:')) resolve()
      })
      child.stderr.on('data', (chunk) => {
        output.value += String(chunk)
      })
      child.once('error', reject)
      child.once('close', (code) =>
        reject(new Error(`Webhook server exited (${code}): ${output.value}`)),
      )
    }),
    new Promise((_, reject) => {
      timeout = setTimeout(
        () => reject(new Error(`Webhook server did not start: ${output.value}`)),
        5000,
      )
    }),
  ])
  return started.finally(() => clearTimeout(timeout))
}

describe('Facebook webhook tenant routing', () => {
  it('acknowledges and explicitly ignores entries mapped to multiple tenants', async () => {
    const webhook = await startWebhook()

    try {
      const db = openDatabase(webhook.dbPath)
      try {
        for (const tenantId of ['tenant-a', 'tenant-b']) {
          db.prepare('INSERT INTO tenants(id,name,created_at) VALUES(?,?,?)').run(
            tenantId,
            tenantId,
            '2026-01-01T00:00:00.000Z',
          )
          db.prepare(
            `INSERT INTO facebook_pages(
              tenant_id,page_id,account_name,ciphertext,nonce,auth_tag,created_at,updated_at
            ) VALUES(?,?,'Facebook Page','cipher','nonce','tag',?,?)`,
          ).run(tenantId, '123456789012345', '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z')
        }
      } finally {
        db.close()
      }

      const body = JSON.stringify({ object: 'page', entry: [{ id: '123456789012345' }] })
      const signature = createHmac('sha256', webhook.appSecret).update(body).digest('hex')
      const response = await fetch(webhook.baseUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Hub-Signature-256': `sha256=${signature}`,
        },
        body,
      })

      expect(response.status).toBe(202)
      expect(await response.text()).toBe('EVENT_RECEIVED_WITH_IGNORED_ENTRIES')
    } finally {
      await stopWebhook(webhook)
    }
  })

  it('accepts a valid uppercase SHA-256 signature', async () => {
    const webhook = await startWebhook()
    const body = JSON.stringify({ object: 'page', entry: [] })
    const signature = createHmac('sha256', webhook.appSecret).update(body).digest('hex')

    try {
      const response = await fetch(webhook.baseUrl, {
        method: 'POST',
        headers: { 'X-Hub-Signature-256': `SHA256=${signature.toUpperCase()}` },
        body,
      })

      expect(response.status).toBe(200)
      expect(await response.text()).toBe('EVENT_RECEIVED')
    } finally {
      await stopWebhook(webhook)
    }
  })

  it('returns 405 for unsupported HTTP methods', async () => {
    const webhook = await startWebhook()

    try {
      const response = await fetch(webhook.baseUrl, { method: 'PUT' })
      expect(response.status).toBe(405)
    } finally {
      await stopWebhook(webhook)
    }
  })

  it('returns 413 when the raw payload exceeds the configured limit', async () => {
    const webhook = await startWebhook()

    try {
      const response = await fetch(webhook.baseUrl, {
        method: 'POST',
        body: 'x'.repeat(1024 * 1024 + 1),
      })
      expect(response.status).toBe(413)
    } finally {
      await stopWebhook(webhook)
    }
  })

  it('returns 400 for a malformed request URL', async () => {
    const webhook = await startWebhook()
    const port = new URL(webhook.baseUrl).port

    try {
      const response = await rawRequest(
        Number(port),
        'GET http://[::1 HTTP/1.1\r\nHost: localhost\r\nConnection: close\r\n\r\n',
      )
      expect(response).toMatch(/^HTTP\/1\.1 400\b/)
    } finally {
      await stopWebhook(webhook)
    }
  })
})
