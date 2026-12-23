import { randomUUID } from 'node:crypto'
import { Client } from 'pg'

export function testTarget(url) {
  const target = new URL(url)
  if (
    !['postgres:', 'postgresql:'].includes(target.protocol) ||
    !['127.0.0.1', 'localhost', '[::1]'].includes(target.hostname) ||
    !/^\/smartsales_test_[a-z0-9]+$/.test(target.pathname) ||
    target.search ||
    target.hash
  )
    throw new Error('Use a disposable smartsales_test_* database on loopback')
  return target
}

// The writer advisory lock is database-wide, so separate schemas are insufficient.
export async function testDatabase(url, onTestFinished) {
  const target = testTarget(url)
  const admin = new Client({ connectionString: target.href, connectionTimeoutMillis: 8000 })
  const name = 'smartsales_test_' + randomUUID().replaceAll('-', '')
  try {
    await admin.connect()
    await admin.query('CREATE DATABASE ' + name)
  } catch (error) {
    await admin.end()
    throw error
  }
  onTestFinished(async () => {
    try {
      await admin.query('DROP DATABASE ' + name + ' WITH (FORCE)')
    } finally {
      await admin.end()
    }
  })
  target.pathname = '/' + name
  return target.href
}
