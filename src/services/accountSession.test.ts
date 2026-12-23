import { afterEach, expect, it, vi } from 'vitest'
import { createInventoryService } from './inventory'

afterEach(() => vi.unstubAllGlobals())

function setup() {
  const fetch = vi.fn(async () =>
    Response.json({
      actor: { userId: 'u', tenantId: 't', role: 'staff' },
      user: { id: 'u', name: 'Staff', email: null, role: 'staff' },
      tenant: { id: 't', name: 'Tenant' },
      permissions: ['read'],
    }),
  )
  vi.stubGlobal('fetch', fetch)
  return { fetch, service: createInventoryService() }
}

it('shares only the exact verified access snapshot with the account menu', async () => {
  const { fetch, service } = setup()
  const session = await service.checkSession()
  expect(await service.checkSession(session.permissions)).toEqual(session)
  expect(fetch).toHaveBeenCalledTimes(1)
  await service.checkSession([...session.permissions])
  await service.checkSession()
  expect(fetch).toHaveBeenCalledTimes(3)
})

it('never reuses the previous account after logout or a 401', async () => {
  const { fetch, service } = setup()
  const first = await service.checkSession()
  await service.logout()
  const second = await service.checkSession(first.permissions)
  expect(fetch).toHaveBeenCalledTimes(3)
  fetch.mockResolvedValueOnce(Response.json({}, { status: 401 }))
  await expect(service.listUsers()).rejects.toMatchObject({ status: 401 })
  await service.checkSession(second.permissions)
  expect(fetch).toHaveBeenCalledTimes(5)
})
