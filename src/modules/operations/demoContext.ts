import { inboxService as defaultInboxService } from '../../services/inboxService'
import type { InboxData, InboxService } from '../../types/inbox'
import { CURRENT_AGENT_ID } from '../../lib/inbox'
import { createOperationsDemoData, demoProductMetadata } from './data'
import { assertOperationsData, isRecord } from './validation'
import { reject } from '../../lib/operationErrors'
import type { AuditEvent, OperationsData, Order, ShipmentStatus } from './types'

export const OPERATIONS_STORAGE_KEY = 'smartsales.operations.demo.v1'
export type OperationsStorage = Pick<Storage, 'getItem' | 'setItem'>
const clone = <T>(value: T): T => structuredClone(value)

export function createDemoContext(
  options: { storage?: OperationsStorage; inboxService?: InboxService; now?: () => Date } = {},
) {
  const inbox = options.inboxService ?? defaultInboxService
  const now = options.now ?? (() => new Date())
  let memory: OperationsData | undefined
  let queue = Promise.resolve()
  const stamp = () => now().toISOString()
  const id = (prefix: string) => `${prefix}-${crypto.randomUUID()}`
  const actor = (references: InboxData) =>
    references.agents.find((agent) => agent.id === CURRENT_AGENT_ID)?.id ??
    references.agents[0]?.id ??
    reject(
      'Chưa có nhân viên thực hiện thao tác.',
      'No teammate is available to perform this action.',
    )
  const read = (references: InboxData) => {
    let stored: string | null = null
    try {
      stored = options.storage?.getItem(OPERATIONS_STORAGE_KEY) ?? null
    } catch {
      reject('Không thể đọc bộ nhớ dữ liệu vận hành.', 'Unable to read operations storage.')
    }
    let data: OperationsData
    if (stored) {
      let parsed: unknown
      try {
        parsed = JSON.parse(stored)
      } catch {
        reject(
          'Dữ liệu vận hành đã lưu bị lỗi. Hãy khôi phục dữ liệu Demo.',
          'Saved operations data is corrupted. Restore Demo data.',
        )
      }
      const upgraded = isRecord(parsed)
        ? {
            ...parsed,
            newCustomerWindowDays: references.newCustomerWindowDays,
            customerProfiles: Array.isArray(parsed.customerProfiles)
              ? parsed.customerProfiles.map((profile) => {
                  if (!isRecord(profile)) return profile
                  const customer = references.customers.find(
                    (item) => item.id === profile.customerId,
                  )
                  return customer
                    ? {
                        ...profile,
                        firstInboundAt: customer.firstInboundAt,
                        tenure: customer.tenure,
                        daysSinceFirstInbound: customer.daysSinceFirstInbound,
                        potentialStatus: customer.potentialStatus,
                        potentialUpdatedBy: customer.potentialUpdatedBy,
                        potentialUpdatedAt: customer.potentialUpdatedAt,
                      }
                    : profile
                })
              : parsed.customerProfiles,
          }
        : parsed
      assertOperationsData(upgraded, references)
      data = clone(upgraded)
    } else data = clone(memory ?? createOperationsDemoData(references))
    // Existing Demo catalogs gain illustrations without changing stock, prices or custom metadata.
    for (const product of data.products) {
      if (!Object.hasOwn(demoProductMetadata, product.id)) continue
      const metadata = demoProductMetadata[product.id]
      if (!metadata) continue
      product.imageUrl ??= metadata.imageUrl
      product.description ??= metadata.description
      product.unit ??= metadata.unit
      product.category ??= metadata.category
    }
    // Newly created canonical customers are enriched without changing existing CRM profiles.
    for (const customer of references.customers) {
      if (!data.customerProfiles.some((profile) => profile.customerId === customer.id)) {
        data.customerProfiles.push({
          customerId: customer.id,
          firstInboundAt: customer.firstInboundAt,
          tenure: customer.tenure,
          daysSinceFirstInbound: customer.daysSinceFirstInbound,
          potentialStatus: customer.potentialStatus,
          potentialUpdatedBy: customer.potentialUpdatedBy,
          potentialUpdatedAt: customer.potentialUpdatedAt,
          status: 'lead',
          ownerId: null,
          source: 'manual',
          tags: [],
          notes: [],
          createdAt: stamp(),
          updatedAt: stamp(),
        })
      }
    }
    data.newCustomerWindowDays = references.newCustomerWindowDays
    for (const profile of data.customerProfiles) {
      const customer = references.customers.find((item) => item.id === profile.customerId)
      if (!customer) continue
      Object.assign(profile, {
        firstInboundAt: customer.firstInboundAt,
        tenure: customer.tenure,
        daysSinceFirstInbound: customer.daysSinceFirstInbound,
        potentialStatus: customer.potentialStatus,
        potentialUpdatedBy: customer.potentialUpdatedBy,
        potentialUpdatedAt: customer.potentialUpdatedAt,
      })
    }
    assertOperationsData(data, references)
    return data
  }
  const commit = (data: OperationsData) => {
    try {
      options.storage?.setItem(OPERATIONS_STORAGE_KEY, JSON.stringify(data))
    } catch {
      reject(
        'Không thể lưu dữ liệu vận hành. Bộ nhớ trình duyệt có thể đã đầy.',
        'Unable to save operations data. Browser storage may be full.',
      )
    }
    memory = clone(data)
  }
  const mutate = (action: (data: OperationsData, references: InboxData) => void) => {
    const work = queue.then(async () => {
      const references = await inbox.load()
      const next = read(references)
      action(next, references)
      assertOperationsData(next, references)
      commit(next)
      return clone(next)
    })
    queue = work.then(
      () => {},
      () => {},
    )
    return work
  }
  const audit = (
    data: OperationsData,
    references: InboxData,
    entity: AuditEvent['entity'],
    entityId: string,
    action: string,
    description: string,
  ) => {
    data.auditEvents.push({
      id: id('audit'),
      entity,
      entityId,
      action,
      description,
      createdAt: stamp(),
      actorId: actor(references),
    })
  }
  const requireOrder = (data: OperationsData, orderId: string) =>
    data.orders.find((order) => order.id === orderId) ??
    reject('Không tìm thấy đơn hàng.', 'Order not found.')
  const requireTicket = (data: OperationsData, ticketId: string) =>
    data.tickets.find((ticket) => ticket.id === ticketId) ??
    reject('Không tìm thấy yêu cầu chăm sóc.', 'Support ticket not found.')
  const requireCustomer = (references: InboxData, customerId: string) =>
    references.customers.find((customer) => customer.id === customerId) ??
    reject('Không tìm thấy khách hàng.', 'Customer not found.')
  const validateAgent = (references: InboxData, agentId: string | null) => {
    if (agentId !== null && !references.agents.some((agent) => agent.id === agentId))
      reject('Nhân viên được chọn không tồn tại.', 'The selected teammate does not exist.')
  }
  const restock = (data: OperationsData, order: Order) => {
    for (const line of order.items)
      data.products.find((product) => product.id === line.productId)!.stock += line.quantity
  }
  const shipmentEvent = (
    data: OperationsData,
    shipmentId: string,
    status: ShipmentStatus,
    description: string,
    actualDeliveredAt?: string,
  ) => {
    const shipment = data.shipments.find((item) => item.id === shipmentId)!
    shipment.status = status
    shipment.updatedAt = stamp()
    shipment.events.push({
      id: id('tracking'),
      status,
      description,
      createdAt: stamp(),
      actualDeliveredAt: actualDeliveredAt ?? null,
    })
  }
  return {
    inbox,
    id,
    stamp,
    actor,
    now,
    mutate,
    audit,
    requireOrder,
    requireCustomer,
    validateAgent,
    requireTicket,
    shipmentEvent,
    restock,
    async load(prefetchedInbox?: InboxData) {
      await queue
      const references = prefetchedInbox ?? (await inbox.load())
      return clone(read(references))
    },
    async reset() {
      const work = queue.then(async () => {
        const references = await inbox.load()
        const next = createOperationsDemoData(references)
        assertOperationsData(next, references)
        commit(next)
        return clone(next)
      })
      queue = work.then(
        () => {},
        () => {},
      )
      return work
    },
  }
}

export type DemoContext = ReturnType<typeof createDemoContext>
