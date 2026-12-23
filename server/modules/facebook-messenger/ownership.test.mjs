import { randomBytes } from 'node:crypto'
import { it, expect, vi } from 'vitest'
import { openDatabase } from '../../database.mjs'
import { createFacebookGraphApi } from './graph-api.mjs'
import { createFacebookVault } from './crypto-vault.mjs'
import { createFacebookMessengerRepository } from './repository.mjs'

it('permits Page renewal but rejects another tenant and rolls back the entire batch', async () => {
  const db = openDatabase()
  try {
    for (const id of ['a', 'b'])
      db.prepare('INSERT INTO tenants(id,name,created_at) VALUES (?,?,?)').run(
        id,
        id,
        new Date().toISOString(),
      )
    const repository = createFacebookMessengerRepository(db)
    const api = createFacebookGraphApi({
      db,
      repository,
      vault: createFacebookVault(randomBytes(32).toString('base64')),
      now: () => new Date(),
    })
    const page = { id: '123', name: 'Example', access_token: randomBytes(32).toString('hex') }
    await api.savePages('a', [page])
    await api.savePages('a', [{ ...page, name: 'Renewed' }])
    await expect(api.savePages('b', [{ ...page, id: '456' }, page])).rejects.toMatchObject({
      code: 'FACEBOOK_PAGE_CONFLICT',
    })
    expect(await repository.listPages('b')).toEqual([])
    expect((await repository.listPages('a'))[0].account_name).toBe('Renewed')
  } finally {
    db.close()
  }
})

it('sends both OAuth grants in form bodies and blocks redirect forwarding', async () => {
  const fetchImpl = vi.fn(async () => Response.json({ ok: true }))
  const api = createFacebookGraphApi({ graphVersion: 'v27.0', fetchImpl })
  for (const params of [
    { client_secret: 'sample', code: 'temporary' },
    { client_secret: 'sample', fb_exchange_token: 'temporary' },
  ]) {
    await api.requestGraph('oauth/access_token', '', { params })
    const [url, options] = fetchImpl.mock.calls.at(-1)
    expect(url.search).toBe('')
    expect(options).toMatchObject({ method: 'POST', redirect: 'error', cache: 'no-store' })
    expect(Object.fromEntries(new URLSearchParams(options.body))).toEqual(params)
  }
})
