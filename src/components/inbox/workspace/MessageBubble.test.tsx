// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import I18nProvider from '../../../i18n/I18nProvider'
import type { Customer, Message } from '../../../types/inbox'
import { MessageBubble } from './MessageBubble'

const customer: Customer = {
  id: 'customer-1',
  name: 'Customer',
  phone: '',
  email: '',
  company: '',
  membership: 'Standard',
  location: '',
  avatarColor: '#dedcf5',
  firstInboundAt: null,
  tenure: 'new',
  daysSinceFirstInbound: null,
  potentialStatus: 'unrated',
  potentialUpdatedBy: null,
  potentialUpdatedAt: null,
}

function renderMessage(deliveryStatus: 'pending' | 'failed') {
  const message: Message = {
    id: 'message-1',
    type: 'outgoing',
    text: 'Hello',
    sentAt: '2026-01-01T00:00:00.000Z',
    delivery: 'sent',
    deliveryStatus,
  }
  return render(
    <MemoryRouter>
      <I18nProvider>
        <MessageBubble message={message} customer={customer} />
      </I18nProvider>
    </MemoryRouter>,
  )
}

describe('MessageBubble delivery status', () => {
  afterEach(cleanup)

  it('announces when provider delivery is pending', () => {
    renderMessage('pending')
    expect(screen.getByLabelText('Đang chờ xác nhận gửi')).toBeTruthy()
  })

  it('announces when provider did not confirm delivery', () => {
    renderMessage('failed')
    expect(screen.getByLabelText('Gửi thất bại hoặc chưa xác nhận')).toBeTruthy()
  })
})
