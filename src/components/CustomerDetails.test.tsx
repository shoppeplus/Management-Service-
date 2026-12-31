// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Conversation, Customer } from '../types/inbox'
import CustomerDetails from './CustomerDetails'
import { Avatar } from './shared'

const customer: Customer = {
  id: 'CUS-001',
  name: 'Mai Anh Nguyen',
  phone: '',
  email: '',
  company: '',
  membership: 'Standard',
  location: '',
  avatarColor: '#eee',
  firstInboundAt: null,
  tenure: 'unknown',
  daysSinceFirstInbound: null,
  potentialStatus: 'unrated',
  potentialUpdatedBy: null,
  potentialUpdatedAt: null,
}

const conversation: Conversation = {
  id: 'conv-001',
  customerId: customer.id,
  channel: 'messenger',
  status: 'open',
  priority: 'normal',
  assigneeId: 'agent-1',
  teamId: null,
  subject: 'Hỗ trợ khách hàng',
  unread: 0,
  lastMessageAt: '2026-11-30T08:00:00.000Z',
  dueAt: '2026-11-30T09:00:00.000Z',
  sourceUrl: null,
  tags: [],
  mentioned: false,
  bot: false,
  messages: [
    {
      id: 'message-1',
      type: 'incoming',
      text: 'SĐT 090 123 4567, email mai@example.com',
      sentAt: '2026-11-30T08:00:00.000Z',
      delivery: 'sent',
    },
  ],
}

afterEach(cleanup)

function renderDetails(
  messages = conversation.messages,
  customerOverrides: Partial<Customer> = {},
) {
  const onOpenSales = vi.fn()
  const onUpdateCustomer = vi.fn().mockResolvedValue(undefined)
  const onUpdateCustomerPotential = vi.fn().mockResolvedValue(undefined)
  render(
    <CustomerDetails
      customer={{ ...customer, ...customerOverrides }}
      newCustomerWindowDays={14}
      conversation={{ ...conversation, messages }}
      onUpdateConversation={vi.fn().mockResolvedValue(undefined)}
      onUpdateCustomer={onUpdateCustomer}
      onUpdateCustomerPotential={onUpdateCustomerPotential}
      onOpenSales={onOpenSales}
      onClose={vi.fn()}
      onNotify={vi.fn()}
      busy={false}
      mode="demo"
      canManageConversation
      canEditCustomer
      canRatePotential
      canCreateOrder
    />,
  )
  return { onOpenSales, onUpdateCustomer, onUpdateCustomerPotential }
}

describe('Customer details quick actions', () => {
  it('places quick order in the customer details panel', async () => {
    const user = userEvent.setup()
    const { onOpenSales } = renderDetails()
    const details = screen.getByRole('complementary', { name: 'Thông tin khách hàng' })

    await user.click(within(details).getByRole('button', { name: 'Tạo đơn nhanh' }))

    expect(onOpenSales).toHaveBeenCalledOnce()
  })

  it('lets authorized inbox agents rate a customer without mixing tenure and potential', async () => {
    const user = userEvent.setup()
    const { onUpdateCustomerPotential } = renderDetails(conversation.messages, {
      id: 'fbmc-fc8ad48281ca1418ce582c279181cc67',
      potentialStatus: 'potential',
    })
    const details = screen.getByRole('complementary', { name: 'Thông tin khách hàng' })

    expect(within(details).getAllByText('Tiềm năng')).toHaveLength(1)
    expect(within(details).getByText('#...9181cc67').getAttribute('title')).toBe(
      'fbmc-fc8ad48281ca1418ce582c279181cc67',
    )
    expect(within(details).getByRole('group').querySelectorAll('button')).toHaveLength(2)

    await user.click(within(details).getByRole('button', { name: 'Tiềm năng' }))

    expect(onUpdateCustomerPotential).toHaveBeenCalledWith('unrated')
  })

  it('extracts customer contact details locally and asks for confirmation before saving', async () => {
    const user = userEvent.setup()
    const { onUpdateCustomer } = renderDetails()

    await user.click(screen.getByRole('button', { name: 'Tổng hợp từ chat' }))

    const dialog = screen.getByRole('dialog', { name: 'Chỉnh sửa thông tin khách hàng' })
    expect((within(dialog).getByLabelText('Số điện thoại') as HTMLInputElement).value).toBe(
      '090 123 4567',
    )
    expect((within(dialog).getByLabelText('Email') as HTMLInputElement).value).toBe(
      'mai@example.com',
    )

    await user.click(within(dialog).getByRole('button', { name: 'Lưu thay đổi' }))

    expect(onUpdateCustomer).toHaveBeenCalledWith(
      expect.objectContaining({ phone: '090 123 4567', email: 'mai@example.com' }),
    )
  })

  it('shows a phone-first unlabeled address in the editable confirmation form', async () => {
    const user = userEvent.setup()
    renderDetails([
      {
        id: 'message-address',
        type: 'incoming',
        text: '0357902068 Đồng Hòa Đông Sơn Thanh Hóa',
        sentAt: '2026-11-30T08:00:00.000Z',
        delivery: 'sent',
      },
    ])

    await user.click(screen.getByRole('button', { name: 'Tổng hợp từ chat' }))

    const dialog = screen.getByRole('dialog', { name: 'Chỉnh sửa thông tin khách hàng' })
    expect((within(dialog).getByLabelText('Địa chỉ') as HTMLInputElement).value).toBe(
      'Đồng Hòa Đông Sơn Thanh Hóa',
    )
  })

  it('positions channel badge absolutely without relative conflict and falls back on broken avatar image', () => {
    const { container } = render(
      <Avatar
        customer={{
          ...customer,
          name: 'Sỹ Hải',
          avatarUrl: 'https://platform-lookaside.fbsbx.com/avatar.jpg',
        }}
        channel="messenger"
      />,
    )
    const badge = container.querySelector('.channel-badge')
    expect(badge).not.toBeNull()
    expect(badge?.className).toContain('absolute')
    expect(badge?.className).not.toContain('relative')
    const img = container.querySelector('img')
    expect(img?.getAttribute('src')).toBe('https://platform-lookaside.fbsbx.com/avatar.jpg')
    fireEvent.error(img!)
    expect(container.querySelector('img')).toBeNull()
    expect(container.textContent).toContain('SH')
  })
})
