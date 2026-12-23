// @vitest-environment node
import { once } from 'node:events'
import { randomUUID } from 'node:crypto'
import { it, expect } from 'vitest'
import { createInventoryServer, hashToken } from '../../http.mjs'
import { fixture } from '../inventory/test-fixture.mjs'
it('checks account overrides and auto-loaded channel routes via HTTP', async () => {
  const cleanup = []
  const { db, inventory } = await fixture({ after: (fn) => cleanup.push(fn) })
  const origin = 'http://127.0.0.1:5173'
  const server = createInventoryServer({ db, inventory, allowedOrigins: [origin] })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  try {
    const tenant = 'tenant-a'
    db.prepare("INSERT INTO users(tenant_id,id,name,role) VALUES(?,?,?,'admin')").run(
      tenant,
      'tenant-a-admin',
      'Admin',
    )
    for (const role of ['manager', 'staff', 'viewer', 'admin', 'owner']) {
      const token = randomUUID()
      db.prepare(
        'INSERT INTO access_tokens(tenant_id,user_id,token_hash,created_at,expires_at) VALUES(?,?,?,?,?)',
      ).run(
        tenant,
        tenant + '-' + role,
        hashToken(token),
        new Date().toISOString(),
        new Date(Date.now() + 60000).toISOString(),
      )
      const call = (path, body) =>
        fetch('http://127.0.0.1:' + server.address().port + '/api/v1/' + path, {
          method: body ? 'PATCH' : 'GET',
          headers: {
            Origin: origin,
            Authorization: 'Bearer ' + token,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(body),
        })
      const patch = (id) =>
        call('auth/users/' + id + '/permissions', {
          overrides: [{ permission: 'document.post', granted: false }],
        })
      const elevated = ['owner', 'admin'].includes(role)
      expect((await patch('tenant-a-receiver')).status).toBe(elevated ? 200 : 403)
      expect((await patch('tenant-b-receiver')).status).toBe(elevated ? 404 : 403)
      expect((await patch('tenant-a-owner')).status).toBe(403)
      if (elevated) expect((await call('channel-distribution')).status).toBe(200)
    }
  } finally {
    server.closeAllConnections()
    server.close()
    for (const close of cleanup) close()
  }
})
