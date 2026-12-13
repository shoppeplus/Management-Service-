import { describe, expect, it } from 'vitest'
import { createDemoInboxService } from '../../services/inboxService'
import { createOperationsDemoData } from './data'
import { assertOperationsData } from './validation'

describe('Operations snapshot marketplace compatibility', () => {
  it('accepts masked marketplace phone numbers', async () => {
    const inbox = await createDemoInboxService().load()
    const data = createOperationsDemoData(inbox)
    data.orders[0].recipientPhone = '(+84)******89'
    expect(() => assertOperationsData(data, inbox)).not.toThrow()
  })

  it('accepts product metadata at the inventory schema limits', async () => {
    const inbox = await createDemoInboxService().load()
    const data = createOperationsDemoData(inbox)
    data.products[0] = {
      ...data.products[0],
      unit: 'u'.repeat(200),
      category: 'c'.repeat(200),
      subCategory: 's'.repeat(200),
      description: 'd'.repeat(4000),
    }
    expect(() => assertOperationsData(data, inbox)).not.toThrow()
  })

  it('accepts repeated product IDs for separate marketplace variants', async () => {
    const inbox = await createDemoInboxService().load()
    const data = createOperationsDemoData(inbox)
    const order = data.orders[0]
    const firstLine = order.items[0]
    order.items = [...order.items, { ...firstLine, quantity: 1 }]
    order.subtotal += firstLine.unitPrice
    order.total = order.subtotal - order.discount + order.shippingFee

    expect(() => assertOperationsData(data, inbox)).not.toThrow()
  })

  it('does not reject dangling audit references in an otherwise valid snapshot', async () => {
    const inbox = await createDemoInboxService().load()
    const data = createOperationsDemoData(inbox)
    data.auditEvents[0].entityId = 'event-from-outside-snapshot'

    expect(() => assertOperationsData(data, inbox)).not.toThrow()
  })
})
