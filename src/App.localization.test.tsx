// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import App from './App'
import { appTest } from './test-utils/app-test-setup'

vi.hoisted(() => {
  const createStorage = (): Storage => {
    const values = new Map<string, string>()
    return {
      get length() {
        return values.size
      },
      clear: () => values.clear(),
      getItem: (key) => values.get(key) ?? null,
      key: (index) => [...values.keys()][index] ?? null,
      removeItem: (key) => {
        values.delete(key)
      },
      setItem: (key, value) => {
        values.set(key, String(value))
      },
    }
  }
  for (const name of ['localStorage', 'sessionStorage'] as const) {
    const value = createStorage()
    Object.defineProperty(window, name, { configurable: true, value })
    Object.defineProperty(globalThis, name, { configurable: true, value })
  }
})

describe('Omnichannel Inbox integration', () => {
  it('defaults to Vietnamese across the Inbox, customer profile and composer when no language is saved', async () => {
    window.localStorage.removeItem('smartsales.locale')
    render(
      <MemoryRouter initialEntries={['/inbox']}>
        <App />
      </MemoryRouter>,
    )
    const vietnameseWorkspace = within(
      await screen.findByRole('main', { name: 'Không gian hội thoại' }),
    )
    const vietnameseDetails = within(
      screen.getByRole('complementary', { name: 'Thông tin khách hàng' }),
    )
    const vietnameseList = within(screen.getByRole('region', { name: 'Danh sách hội thoại' }))
    expect(document.documentElement).toHaveAttribute('lang', 'vi')
    expect(document.title).toBe('Hộp thư · SmartSales Suite')
    expect(screen.getByRole('button', { name: 'Tiếng Việt' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(vietnameseList.getByRole('heading', { name: 'Tất cả hội thoại' })).toBeInTheDocument()
    expect(vietnameseList.getByRole('textbox', { name: 'Tìm kiếm hội thoại' })).toBeInTheDocument()
    expect(vietnameseWorkspace.getByRole('button', { name: 'Gửi' })).toBeDisabled()
    expect(
      vietnameseWorkspace.getByRole('textbox', { name: 'Tin nhắn trả lời' }),
    ).toBeInTheDocument()
    expect(vietnameseDetails.getByRole('combobox', { name: 'Trạng thái' })).toHaveDisplayValue(
      'Đang mở',
    )
    expect(vietnameseDetails.getByRole('combobox', { name: 'Ưu tiên' })).toHaveDisplayValue('Cao')
    expect(vietnameseDetails.getByRole('heading', { name: 'Hồ sơ khách hàng' })).toBeInTheDocument()
    expect(vietnameseWorkspace.getByRole('heading', { name: 'Mai Anh Nguyen' })).toBeInTheDocument()
  })

  it('persists English and Vietnamese preferences across application remounts', async () => {
    window.localStorage.removeItem('smartsales.locale')
    const user = userEvent.setup()
    const first = render(
      <MemoryRouter initialEntries={['/inbox']}>
        <App />
      </MemoryRouter>,
    )
    await screen.findByRole('main', { name: 'Không gian hội thoại' })
    await user.click(screen.getByRole('button', { name: 'English' }))
    expect(document.documentElement).toHaveAttribute('lang', 'en')
    expect(document.title).toBe('Inbox · SmartSales Suite')
    expect(window.localStorage.getItem('smartsales.locale')).toBe('en')
    first.unmount()

    const second = await appTest.openInbox()
    expect(screen.getByRole('button', { name: 'English' })).toHaveAttribute('aria-pressed', 'true')
    expect(appTest.workspace().getByRole('button', { name: 'Send' })).toBeInTheDocument()
    await second.user.click(screen.getByRole('button', { name: 'Tiếng Việt' }))
    expect(document.documentElement).toHaveAttribute('lang', 'vi')
    expect(window.localStorage.getItem('smartsales.locale')).toBe('vi')
    second.unmount()

    render(
      <MemoryRouter initialEntries={['/inbox']}>
        <App />
      </MemoryRouter>,
    )
    await screen.findByRole('main', { name: 'Không gian hội thoại' })
    expect(screen.getByRole('button', { name: 'Tiếng Việt' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(document.title).toBe('Hộp thư · SmartSales Suite')
    expect(screen.getByRole('region', { name: 'Danh sách hội thoại' })).toBeInTheDocument()
  })

  it('preserves selected conversation, filters, customer messages and separate unsent drafts while changing language', async () => {
    const { user } = await appTest.openInbox()
    await user.click(
      appTest.conversations().getAllByRole('button', { name: /^Trần Minh Quân,/ })[0],
    )
    await waitFor(() =>
      expect(
        appTest.workspace().getByRole('heading', { name: 'Trần Minh Quân' }),
      ).toBeInTheDocument(),
    )
    const selectedConversation = (await appTest.inboxService.load()).conversations.find(
      (item) => item.id === 'conv-002',
    )!
    const incomingText = selectedConversation.messages.find(
      (message) => message.type === 'incoming',
    )!.text
    const replyDraft = 'Bản nháp trả lời / Reply draft'
    const noteDraft = 'Ghi chú riêng / Internal draft'
    await user.type(appTest.workspace().getByRole('textbox', { name: 'Reply message' }), replyDraft)
    await user.click(appTest.workspace().getByRole('button', { name: 'Note' }))
    await user.type(appTest.workspace().getByRole('textbox', { name: 'Internal note' }), noteDraft)
    await user.click(appTest.conversations().getByRole('button', { name: 'Conversation filters' }))
    await user.type(
      appTest.conversations().getByRole('textbox', { name: 'Search conversations' }),
      'minh quan',
    )
    await user.selectOptions(
      appTest.conversations().getByRole('combobox', { name: 'Filter by channel' }),
      'whatsapp',
    )
    await user.selectOptions(
      appTest.conversations().getByRole('combobox', { name: 'Filter by status' }),
      'open',
    )
    await user.selectOptions(
      appTest.conversations().getByRole('combobox', { name: 'Filter by assignee' }),
      'agent-linh',
    )

    await user.click(screen.getByRole('button', { name: 'Tiếng Việt' }))
    const vietnameseWorkspace = within(screen.getByRole('main', { name: 'Không gian hội thoại' }))
    const vietnameseList = within(screen.getByRole('region', { name: 'Danh sách hội thoại' }))
    expect(vietnameseWorkspace.getByRole('heading', { name: 'Trần Minh Quân' })).toBeInTheDocument()
    expect(vietnameseWorkspace.getByRole('textbox', { name: 'Ghi chú nội bộ' })).toHaveValue(
      noteDraft,
    )
    expect(vietnameseList.getByRole('textbox', { name: 'Tìm kiếm hội thoại' })).toHaveValue(
      'minh quan',
    )
    expect(vietnameseList.getByRole('combobox', { name: 'Lọc theo kênh' })).toHaveValue('whatsapp')
    expect(vietnameseList.getByRole('combobox', { name: 'Lọc theo trạng thái' })).toHaveValue(
      'open',
    )
    expect(vietnameseList.getByRole('combobox', { name: 'Lọc theo nhân viên' })).toHaveValue(
      'agent-linh',
    )
    expect(vietnameseList.getByText('1 hội thoại')).toBeInTheDocument()
    expect(
      within(screen.getByRole('log', { name: 'Lịch sử tin nhắn' })).getByText(incomingText),
    ).toBeInTheDocument()
    await user.click(vietnameseWorkspace.getByRole('button', { name: 'Trả lời' }))
    expect(vietnameseWorkspace.getByRole('textbox', { name: 'Tin nhắn trả lời' })).toHaveValue(
      replyDraft,
    )

    await user.click(screen.getByRole('button', { name: 'English' }))
    expect(appTest.workspace().getByRole('heading', { name: 'Trần Minh Quân' })).toBeInTheDocument()
    expect(appTest.workspace().getByRole('textbox', { name: 'Reply message' })).toHaveValue(
      replyDraft,
    )
    expect(
      appTest.conversations().getByRole('textbox', { name: 'Search conversations' }),
    ).toHaveValue('minh quan')
    expect(
      appTest.conversations().getByRole('combobox', { name: 'Filter by channel' }),
    ).toHaveValue('whatsapp')
    expect(appTest.history().getByText(incomingText)).toBeInTheDocument()
    await user.click(appTest.workspace().getByRole('button', { name: 'Note' }))
    expect(appTest.workspace().getByRole('textbox', { name: 'Internal note' })).toHaveValue(
      noteDraft,
    )
    expect(
      (await appTest.inboxService.load()).conversations.find((item) => item.id === 'conv-002')!
        .messages,
    ).toEqual(selectedConversation.messages)
  })
})
