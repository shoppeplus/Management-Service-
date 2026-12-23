// @vitest-environment jsdom
import { it, expect, vi, afterEach } from 'vitest'
import { createApiOperationsService } from './apiService'
import { createDemoInboxService } from '../../services/inboxService'
import { createOperationsDemoData } from './data'
import { assertOperationsData } from './validation'

it('keeps invalid snapshot recovery instructions specific to the adapter', async () => {
  const inbox = createDemoInboxService()
  const references = await inbox.load()
  vi.stubGlobal('fetch', async () => Response.json({}))
  const error = await createApiOperationsService('/api', inbox)
    .loadSnapshot()
    .catch((cause: unknown) => cause)
  expect(error).toHaveProperty('vi', expect.stringMatching(/^(?!.*Demo).*API/))
  expect(error).toHaveProperty('en', expect.stringMatching(/^(?!.*Demo).*API/))
  expect(() => assertOperationsData({}, references)).toThrow(/^.*Demo(?!.*API)/)
})

const rating = {
  firstInboundAt: null,
  tenure: 'unknown',
  daysSinceFirstInbound: null,
  potentialStatus: 'potential',
  potentialUpdatedBy: 'staff-1',
  potentialUpdatedAt: '2026-01-01T00:00:00Z',
}

it.each(['potential', 'non_potential'] as const)(
  'CRM-07 refreshes the live snapshot after a compact %s acknowledgement',
  async (potentialStatus) => {
    const inbox = createDemoInboxService()
    const data = createOperationsDemoData(await inbox.load())
    const profile = data.customerProfiles[0]
    profile.potentialStatus = potentialStatus
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(Response.json({ ...rating, potentialStatus }))
      .mockResolvedValueOnce(Response.json(data))
    vi.stubGlobal('fetch', fetch)
    const service = createApiOperationsService('https://example.test/api/', inbox)
    await expect(
      service.updateCustomerPotential(profile.customerId, potentialStatus),
    ).resolves.toEqual(data)
    expect(fetch).toHaveBeenCalledTimes(2)
    expect(fetch).toHaveBeenNthCalledWith(
      1,
      `https://example.test/api/operations/customers/${profile.customerId}/potential`,
      expect.objectContaining({ method: 'PATCH', body: JSON.stringify({ potentialStatus }) }),
    )
    expect(fetch).toHaveBeenNthCalledWith(
      2,
      'https://example.test/api/operations',
      expect.objectContaining({ method: 'GET' }),
    )
  },
)

it('CRM-07 reports a saved rating if the refresh fails without retrying PATCH', async () => {
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(Response.json(rating))
    .mockResolvedValueOnce(new Response(null, { status: 503 }))
  vi.stubGlobal('fetch', fetch)
  const service = createApiOperationsService('https://example.test/api', createDemoInboxService())
  await expect(service.updateCustomerPotential('CUS-001', 'potential')).rejects.toThrow(
    'Đã lưu đánh giá',
  )
  expect(fetch.mock.calls.map(([, options]) => options.method)).toEqual(['PATCH', 'GET'])
})

it('CRM-07 rejects an invalid rating acknowledgement without refreshing', async () => {
  const fetch = vi.fn().mockResolvedValueOnce(Response.json({ potentialStatus: 'potential' }))
  vi.stubGlobal('fetch', fetch)
  const service = createApiOperationsService('https://example.test/api', createDemoInboxService())
  await expect(service.updateCustomerPotential('CUS-001', 'potential')).rejects.toThrow(
    'phân loại khách hàng không hợp lệ',
  )
  expect(fetch).toHaveBeenCalledTimes(1)
})

it('CRM-07 rejects a rating that differs from the selection', async () => {
  const fetch = vi.fn().mockResolvedValueOnce(Response.json(rating))
  vi.stubGlobal('fetch', fetch)
  const service = createApiOperationsService('https://example.test/api', createDemoInboxService())
  await expect(service.updateCustomerPotential('CUS-001', 'non_potential')).rejects.toThrow(
    'khác với lựa chọn',
  )
  expect(fetch).toHaveBeenCalledTimes(1)
})

it.each([1, 47, 365])('reads the updated snapshot after saving a %i-day window', async (days) => {
  const inbox = createDemoInboxService()
  const data = { ...createOperationsDemoData(await inbox.load()), newCustomerWindowDays: days }
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ newCustomerWindowDays: days }))
    .mockResolvedValueOnce(Response.json(data))
  vi.stubGlobal('fetch', fetch)
  const service = createApiOperationsService('https://example.test/api/', inbox)
  await expect(service.updateNewCustomerWindowDays(days)).resolves.toEqual(data)
  expect(fetch).toHaveBeenNthCalledWith(
    1,
    'https://example.test/api/operations/customer-classification-settings',
    expect.objectContaining({
      method: 'PATCH',
      body: JSON.stringify({ newCustomerWindowDays: days }),
    }),
  )
  expect(fetch).toHaveBeenNthCalledWith(
    2,
    'https://example.test/api/operations',
    expect.objectContaining({ method: 'GET' }),
  )
})

it('distinguishes a committed change from a failed refresh without repeating the write', async () => {
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ newCustomerWindowDays: 48 }))
    .mockResolvedValueOnce(new Response('{}', { status: 503 }))
  vi.stubGlobal('fetch', fetch)
  const service = createApiOperationsService('https://example.test/api', createDemoInboxService())
  await expect(service.updateNewCustomerWindowDays(48)).rejects.toThrow('Đã lưu')
  expect(fetch).toHaveBeenCalledTimes(2)
})

it('rejects a mismatched classification acknowledgement', async () => {
  const fetch = vi.fn().mockResolvedValueOnce(Response.json({ newCustomerWindowDays: 14 }))
  vi.stubGlobal('fetch', fetch)
  const service = createApiOperationsService('https://example.test/api', createDemoInboxService())
  await expect(service.updateNewCustomerWindowDays(48)).rejects.toThrow('ngưỡng')
  expect(fetch).toHaveBeenCalledTimes(1)
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})
it('starts both reads before the first resolves and validates against a single inbox', async () => {
  const adapter = createDemoInboxService()
  const inbox = await adapter.load()
  let release!: () => void
  const pause = new Promise<void>((resolve) => {
    release = resolve
  })
  const load = vi.spyOn(adapter, 'load').mockImplementation(async () => {
    await pause
    return inbox
  })
  const operations = createOperationsDemoData(inbox)
  const fetch = vi.fn(async () => Response.json(operations))
  vi.stubGlobal('fetch', fetch)
  const pending = createApiOperationsService('https://example.test/api', adapter).loadSnapshot()
  expect(load).toHaveBeenCalledTimes(1)
  expect(fetch).toHaveBeenCalledTimes(1)
  release()
  expect(await pending).toEqual({ inbox, operations })
  expect(load).toHaveBeenCalledTimes(1)
})
it.each([401, 500, 0])(
  'fails the entire live snapshot without storing demo data on %s',
  async (status) => {
    const adapter = createDemoInboxService()
    const inbox = await adapter.load()
    vi.spyOn(adapter, 'load').mockResolvedValue(inbox)
    const write = vi.spyOn(Storage.prototype, 'setItem')
    vi.stubGlobal('fetch', async () => {
      if (!status) throw new TypeError('offline')
      return new Response('{}', { status })
    })
    await expect(
      createApiOperationsService('https://example.test/api', adapter).loadSnapshot(),
    ).rejects.toThrow()
    expect(write).not.toHaveBeenCalled()
  },
)
