import type { InboxService } from '../../types/inbox'
import {
  MAX_NEW_CUSTOMER_WINDOW_DAYS,
  MIN_NEW_CUSTOMER_WINDOW_DAYS,
} from '../../lib/customerClassification'
import { assertKeys, cleanText } from './validation'
import { reject } from '../../lib/operationErrors'
import type { CustomerProfile, OperationsData, OperationsService } from './types'
import { createDemoContext, OPERATIONS_STORAGE_KEY } from './demoContext'
import type { DemoContext, OperationsStorage } from './demoContext'
import { demoOrders } from './demoOrders'
import { demoShipments } from './demoShipments'
import { demoTickets } from './demoTickets'

export { OPERATIONS_STORAGE_KEY }
export type { DemoContext, OperationsStorage }

export function createDemoOperationsService(
  options: { storage?: OperationsStorage; inboxService?: InboxService; now?: () => Date } = {},
): OperationsService {
  const context = createDemoContext(options)
  const { inbox, id, stamp, actor, mutate, audit, requireCustomer, validateAgent } = context
  const profileFor = (data: OperationsData, customerId: string) =>
    data.customerProfiles.find((profile) => profile.customerId === customerId) ??
    reject('Không tìm thấy hồ sơ chăm sóc khách hàng.', 'Customer care profile not found.')
  return {
    ...demoOrders(context),
    ...demoShipments(context),
    ...demoTickets(context),
    load: context.load,
    reset: context.reset,
    updateCustomerProfile(customerId, patch) {
      return mutate((data, references) => {
        requireCustomer(references, customerId)
        assertKeys(patch, ['status', 'ownerId', 'source', 'tags'])
        const profile = profileFor(data, customerId)
        const updated: CustomerProfile = { ...profile, ...patch, updatedAt: stamp() }
        validateAgent(references, updated.ownerId)
        if (!['lead', 'active', 'inactive'].includes(updated.status))
          reject('Trạng thái khách hàng không hợp lệ.', 'Invalid customer lifecycle status.')
        if (patch.tags !== undefined) {
          if (!Array.isArray(patch.tags) || patch.tags.length > 10)
            reject('Mỗi hồ sơ có tối đa 10 nhãn.', 'A customer profile can have up to 10 tags.')
          updated.tags = patch.tags.map((tag) => cleanText(tag, 1, 40, 'Nhãn / Tag'))
          if (new Set(updated.tags.map((tag) => tag.toLowerCase())).size !== updated.tags.length)
            reject('Nhãn khách hàng bị trùng.', 'Customer tags must be unique.')
        }
        Object.assign(profile, updated)
        audit(
          data,
          references,
          'customer',
          customerId,
          'customer.profile.updated',
          'Cập nhật phân loại và người phụ trách khách hàng.',
        )
      })
    },
    async updateCustomerPotential(customerId, status) {
      if (!['unrated', 'potential', 'non_potential'].includes(status))
        reject('Trạng thái tiềm năng không hợp lệ.', 'Invalid customer potential status.')
      const classification = await inbox.updateCustomerPotential(customerId, status)
      return mutate((data, references) => {
        requireCustomer(references, customerId)
        const profile = profileFor(data, customerId)
        Object.assign(profile, classification, { updatedAt: stamp() })
        audit(
          data,
          references,
          'customer',
          customerId,
          'customer.potential.updated',
          'Cập nhật đánh giá tiềm năng khách hàng.',
        )
      })
    },
    async updateNewCustomerWindowDays(days) {
      if (
        !Number.isSafeInteger(days) ||
        days < MIN_NEW_CUSTOMER_WINDOW_DAYS ||
        days > MAX_NEW_CUSTOMER_WINDOW_DAYS
      )
        reject(
          'Ngưỡng khách mới phải từ 1 đến 365 ngày.',
          'The new-customer window must be between 1 and 365 days.',
        )
      await inbox.updateNewCustomerWindowDays(days)
      return mutate((data) => {
        data.newCustomerWindowDays = days
      })
    },
    addCustomerNote(customerId, text) {
      return mutate((data, references) => {
        requireCustomer(references, customerId)
        const profile = profileFor(data, customerId)
        profile.notes.push({
          id: id('customer-note'),
          text: cleanText(text, 1, 5000, 'Ghi chú / Note'),
          createdAt: stamp(),
          authorId: actor(references),
        })
        profile.updatedAt = stamp()
        audit(
          data,
          references,
          'customer',
          customerId,
          'customer.note.created',
          'Thêm ghi chú chăm sóc khách hàng.',
        )
      })
    },
  }
}
