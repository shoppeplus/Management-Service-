// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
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
  it('sends distinct replies and internal notes, persisting both without claiming provider delivery', async () => {
    const { user, unmount } = await appTest.openInbox()
    const reply = 'Em đã kiểm tra đơn hàng và sẽ cập nhật cho chị.'
    const note = 'Nhờ nhóm kho kiểm tra lịch giao quà tặng.'

    await user.type(appTest.workspace().getByRole('textbox', { name: 'Reply message' }), reply)
    await user.click(appTest.workspace().getByRole('button', { name: 'Send' }))
    await waitFor(() =>
      expect(appTest.messageArticle(reply).getByTitle('sent')).toBeInTheDocument(),
    )
    expect(appTest.messageArticle(reply).queryByText(/Internal note/)).not.toBeInTheDocument()
    expect(appTest.workspace().getByRole('textbox', { name: 'Reply message' })).toHaveValue('')

    await user.click(appTest.workspace().getByRole('button', { name: 'Note' }))
    await user.type(appTest.workspace().getByRole('textbox', { name: 'Internal note' }), note)
    await user.click(appTest.workspace().getByRole('button', { name: 'Add note' }))
    await waitFor(() =>
      expect(appTest.messageArticle(note).getByText(/Internal note/)).toBeInTheDocument(),
    )
    expect(appTest.messageArticle(note).queryByTitle('sent')).not.toBeInTheDocument()

    const saved = await appTest.savedConversation()
    expect(saved.messages.slice(-2)).toMatchObject([
      { text: reply, type: 'outgoing', delivery: 'sent' },
      { text: note, type: 'note' },
    ])
    unmount()
    await appTest.openInbox()
    expect(appTest.messageArticle(reply).getByText(reply)).toBeInTheDocument()
    expect(appTest.messageArticle(note).getByText(/Internal note/)).toBeInTheDocument()
  })

  it('combines customer search, status, channel and assignee filters and recovers from an empty result', async () => {
    const { user } = await appTest.openInbox()
    const activeCount = (await appTest.inboxService.load()).conversations.filter(
      (item) => item.status !== 'closed',
    ).length
    await user.click(appTest.conversations().getByRole('button', { name: 'Conversation filters' }))
    await user.type(
      appTest.conversations().getByRole('textbox', { name: 'Search conversations' }),
      'mai anh',
    )
    await user.selectOptions(
      appTest.conversations().getByRole('combobox', { name: 'Filter by status' }),
      'open',
    )
    await user.selectOptions(
      appTest.conversations().getByRole('combobox', { name: 'Filter by channel' }),
      'instagram',
    )
    await user.selectOptions(
      appTest.conversations().getByRole('combobox', { name: 'Filter by assignee' }),
      'agent-linh',
    )
    expect(appTest.conversations().getByText('1 conversations')).toBeInTheDocument()
    expect(
      appTest.conversations().getByRole('button', { name: /^Mai Anh Nguyen,/ }),
    ).toBeInTheDocument()

    await user.selectOptions(
      appTest.conversations().getByRole('combobox', { name: 'Filter by assignee' }),
      'agent-minh',
    )
    expect(
      appTest.conversations().getByRole('heading', { name: 'No conversations found' }),
    ).toBeInTheDocument()
    expect(
      appTest.conversations().queryByRole('button', { name: /^Mai Anh Nguyen,/ }),
    ).not.toBeInTheDocument()
    await user.click(appTest.conversations().getByRole('button', { name: 'Clear filters' }))
    expect(appTest.conversations().getByText(`${activeCount} conversations`)).toBeInTheDocument()
    expect(
      appTest.conversations().getByRole('textbox', { name: 'Search conversations' }),
    ).toHaveValue('')
    expect(
      appTest.conversations().getByRole('combobox', { name: 'Filter by channel' }),
    ).toHaveValue('all')
    expect(
      appTest.conversations().getByRole('combobox', { name: 'Filter by assignee' }),
    ).toHaveValue('all')
    expect(appTest.conversations().getByRole('combobox', { name: 'Filter by status' })).toHaveValue(
      'all',
    )
  })

  it('hides conversation assignment in Inbox and keeps priority and lifecycle actions available', async () => {
    const { user } = await appTest.openInbox()
    expect(
      appTest.workspace().queryByRole('combobox', { name: 'Assign conversation' }),
    ).not.toBeInTheDocument()
    expect(
      appTest.workspace().queryByRole('combobox', { name: 'Assign team' }),
    ).not.toBeInTheDocument()
    expect(appTest.details().queryByRole('combobox', { name: 'Assignee' })).not.toBeInTheDocument()
    expect(appTest.details().queryByRole('combobox', { name: 'Team' })).not.toBeInTheDocument()
    await user.selectOptions(
      appTest.details().getByRole('combobox', { name: 'Priority' }),
      'urgent',
    )
    await waitFor(() =>
      expect(appTest.details().getByRole('combobox', { name: 'Priority' })).toHaveValue('urgent'),
    )
    await user.selectOptions(
      appTest.workspace().getByRole('combobox', { name: 'Change conversation status' }),
      'resolved',
    )
    await waitFor(() =>
      expect(appTest.details().getByRole('combobox', { name: 'Status' })).toHaveValue('resolved'),
    )
    expect(appTest.details().getByText('SLA completed')).toBeInTheDocument()
    expect(await appTest.savedConversation()).toMatchObject({
      priority: 'urgent',
      status: 'resolved',
    })

    await user.selectOptions(
      appTest.workspace().getByRole('combobox', { name: 'Change conversation status' }),
      'closed',
    )
    await waitFor(() =>
      expect(appTest.workspace().getByRole('textbox', { name: 'Reply message' })).toBeDisabled(),
    )
    await user.click(appTest.workspace().getByRole('button', { name: 'Note' }))
    expect(appTest.workspace().getByRole('textbox', { name: 'Internal note' })).toBeEnabled()
    await user.selectOptions(
      appTest.workspace().getByRole('combobox', { name: 'Change conversation status' }),
      'open',
    )
    await user.click(appTest.workspace().getByRole('button', { name: 'Reply' }))
    await waitFor(() =>
      expect(appTest.workspace().getByRole('textbox', { name: 'Reply message' })).toBeEnabled(),
    )
  })

  it('edits the customer profile, adds and removes tags, and rejects duplicate tags', async () => {
    const { user } = await appTest.openInbox()
    await user.click(appTest.details().getByRole('button', { name: 'Edit customer profile' }))
    const dialog = within(screen.getByRole('dialog', { name: 'Edit customer details' }))
    await user.clear(dialog.getByRole('textbox', { name: 'Full name' }))
    await user.type(dialog.getByRole('textbox', { name: 'Full name' }), 'Mai Anh QA')
    await user.clear(dialog.getByRole('textbox', { name: 'Email' }))
    await user.type(dialog.getByRole('textbox', { name: 'Email' }), 'maianh.qa@example.com')
    await user.selectOptions(dialog.getByRole('combobox', { name: 'Membership' }), 'Platinum')
    await user.click(dialog.getByRole('button', { name: 'Save changes' }))
    await waitFor(() =>
      expect(
        screen.queryByRole('dialog', { name: 'Edit customer details' }),
      ).not.toBeInTheDocument(),
    )
    expect(appTest.details().getByText('Mai Anh QA')).toBeInTheDocument()
    expect(
      appTest.details().getByRole('link', { name: 'maianh.qa@example.com' }),
    ).toBeInTheDocument()
    expect(
      appTest.conversations().getByRole('button', { name: /^Mai Anh QA,/ }),
    ).toBeInTheDocument()
    const savedCustomer = (await appTest.inboxService.load()).customers.find(
      (item) => item.id === 'CUS-001',
    )!
    expect(savedCustomer).toMatchObject({
      name: 'Mai Anh QA',
      email: 'maianh.qa@example.com',
      membership: 'Platinum',
    })

    await user.type(appTest.details().getByRole('textbox', { name: 'New tag' }), 'QA Followup')
    await user.click(appTest.details().getByRole('button', { name: 'Add tag' }))
    await waitFor(() =>
      expect(
        appTest.details().getByRole('button', { name: 'Remove tag QA Followup' }),
      ).toBeInTheDocument(),
    )
    await user.type(appTest.details().getByRole('textbox', { name: 'New tag' }), 'qa followup')
    await user.click(appTest.details().getByRole('button', { name: 'Add tag' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('This tag already exists.')
    expect(
      (await appTest.savedConversation()).tags.filter((tag) => tag.toLowerCase() === 'qa followup'),
    ).toHaveLength(1)
    await user.click(appTest.details().getByRole('button', { name: 'Remove tag QA Followup' }))
    await waitFor(() =>
      expect(
        appTest.details().queryByRole('button', { name: 'Remove tag QA Followup' }),
      ).not.toBeInTheDocument(),
    )
    expect((await appTest.savedConversation()).tags).not.toContain('QA Followup')
  })

  it('preserves separate Reply and Note drafts when navigating between conversations', async () => {
    const { user } = await appTest.openInbox()
    const replyDraft = 'Nội dung phản hồi dành riêng cho khách.'
    const noteDraft = 'Ghi chú riêng cho nhân viên, không gửi ra ngoài.'
    await user.type(appTest.workspace().getByRole('textbox', { name: 'Reply message' }), replyDraft)
    await user.click(appTest.workspace().getByRole('button', { name: 'Note' }))
    expect(appTest.workspace().getByRole('textbox', { name: 'Internal note' })).toHaveValue('')
    await user.type(appTest.workspace().getByRole('textbox', { name: 'Internal note' }), noteDraft)
    await user.click(
      appTest.conversations().getAllByRole('button', { name: /^Trần Minh Quân,/ })[0],
    )
    await waitFor(() =>
      expect(
        appTest.workspace().getByRole('heading', { name: 'Trần Minh Quân' }),
      ).toBeInTheDocument(),
    )
    expect(appTest.workspace().getByRole('textbox', { name: 'Reply message' })).toHaveValue('')
    await user.click(appTest.conversations().getByRole('button', { name: /^Mai Anh Nguyen,/ }))
    await waitFor(() =>
      expect(appTest.workspace().getByRole('textbox', { name: 'Reply message' })).toHaveValue(
        replyDraft,
      ),
    )
    await user.click(appTest.workspace().getByRole('button', { name: 'Note' }))
    expect(appTest.workspace().getByRole('textbox', { name: 'Internal note' })).toHaveValue(
      noteDraft,
    )
    await user.click(appTest.workspace().getByRole('button', { name: 'Add note' }))
    await waitFor(() =>
      expect(appTest.messageArticle(noteDraft).getByText(/Internal note/)).toBeInTheDocument(),
    )
    await user.click(appTest.workspace().getByRole('button', { name: 'Reply' }))
    expect(appTest.workspace().getByRole('textbox', { name: 'Reply message' })).toHaveValue(
      replyDraft,
    )
    expect((await appTest.savedConversation()).messages.at(-1)).toMatchObject({
      text: noteDraft,
      type: 'note',
    })
  })

  it('shows a send error without losing the draft, then persists a successful retry', async () => {
    const { user } = await appTest.openInbox()
    const draft = 'Tin nhắn cần giữ lại nếu thao tác lưu thất bại.'
    const before = (await appTest.savedConversation()).messages.length
    const sendSpy = vi
      .spyOn(appTest.inboxService, 'sendMessage')
      .mockRejectedValueOnce(new Error('Không thể lưu Demo trong lần thử này.'))
    await user.type(appTest.workspace().getByRole('textbox', { name: 'Reply message' }), draft)
    await user.click(appTest.workspace().getByRole('button', { name: 'Send' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Không thể lưu Demo trong lần thử này.',
    )
    expect(appTest.workspace().getByRole('textbox', { name: 'Reply message' })).toHaveValue(draft)
    expect((await appTest.savedConversation()).messages).toHaveLength(before)
    expect(appTest.history().queryByText(draft)).not.toBeInTheDocument()
    await user.click(appTest.workspace().getByRole('button', { name: 'Send' }))
    await waitFor(() => expect(appTest.messageArticle(draft).getByText(draft)).toBeInTheDocument())
    expect(appTest.workspace().getByRole('textbox', { name: 'Reply message' })).toHaveValue('')
    expect((await appTest.savedConversation()).messages.at(-1)).toMatchObject({
      text: draft,
      type: 'outgoing',
    })
    expect(sendSpy).toHaveBeenCalledTimes(2)
  })

  it('resets current Demo drafts and remounts the composer without clearing Live drafts', async () => {
    const { user } = await appTest.openInbox()
    const demoNamespace = appTest.draftNamespace('demo', import.meta.env.VITE_API_BASE_URL)
    const liveKey = `${appTest.draftNamespace('live', 'https://api.example.com/api')}conv-001:outgoing`
    appTest.saveDraft(liveKey, 'Live draft must survive a Demo reset')
    await user.type(
      appTest.workspace().getByRole('textbox', { name: 'Reply message' }),
      'Reply to discard on reset',
    )
    await user.click(appTest.workspace().getByRole('button', { name: 'Note' }))
    await user.type(
      appTest.workspace().getByRole('textbox', { name: 'Internal note' }),
      'Internal draft to discard',
    )
    expect(appTest.readDraft(`${demoNamespace}conv-001:outgoing`)).toBe('Reply to discard on reset')
    expect(appTest.readDraft(`${demoNamespace}conv-001:note`)).toBe('Internal draft to discard')
    const previousComposerInput = appTest
      .workspace()
      .getByRole('textbox', { name: 'Internal note' })

    await user.click(screen.getByRole('button', { name: 'Settings' }))
    await user.click(
      within(screen.getByRole('dialog', { name: 'Workspace settings' })).getByRole('button', {
        name: 'Reset Demo data',
      }),
    )
    await user.click(
      within(screen.getByRole('dialog', { name: 'Reset Demo workspace?' })).getByRole('button', {
        name: 'Reset Demo data',
      }),
    )
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(previousComposerInput).not.toBeInTheDocument()
    expect(appTest.workspace().getByRole('textbox', { name: 'Reply message' })).toHaveValue('')
    await user.click(appTest.workspace().getByRole('button', { name: 'Note' }))
    expect(appTest.workspace().getByRole('textbox', { name: 'Internal note' })).toHaveValue('')
    expect(appTest.readDraft(`${demoNamespace}conv-001:outgoing`)).toBe('')
    expect(appTest.readDraft(`${demoNamespace}conv-001:note`)).toBe('')
    expect(appTest.readDraft(liveKey)).toBe('Live draft must survive a Demo reset')
  })

  it('keeps modal focus through edits, blocks global search shortcuts in dialogs and restores focus on close', async () => {
    const { user } = await appTest.openInbox()
    const editButton = appTest.details().getByRole('button', { name: 'Edit customer profile' })
    await user.click(editButton)
    const editDialog = within(screen.getByRole('dialog', { name: 'Edit customer details' }))
    const fullName = editDialog.getByRole('textbox', { name: 'Full name' })
    expect(fullName).toHaveFocus()
    await user.keyboard('{End}/QA')
    expect(fullName).toHaveFocus()
    expect(fullName).toHaveValue('Mai Anh Nguyen/QA')
    const company = editDialog.getByRole('textbox', { name: 'Company' })
    await user.click(company)
    await user.keyboard('{End} / showroom')
    expect(company).toHaveFocus()
    expect(company).toHaveValue('Mây Studio / showroom')
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(editButton).toHaveFocus()

    const settingsButton = screen.getByRole('button', { name: 'Settings' })
    await user.click(settingsButton)
    const settingsDialog = screen.getByRole('dialog', { name: 'Workspace settings' })
    expect(settingsDialog).toHaveFocus()
    await user.keyboard('/')
    expect(settingsDialog).toHaveFocus()
    await user.keyboard('{Tab}')
    expect(within(settingsDialog).getByRole('button', { name: 'Close dialog' })).toHaveFocus()
    await user.keyboard('{Escape}')
    expect(settingsButton).toHaveFocus()
    await user.keyboard('/')
    expect(
      appTest.conversations().getByRole('textbox', { name: 'Search conversations' }),
    ).toHaveFocus()
  })

  it('isolates drafts by Demo/Live mode, API base URL, conversation and message type', () => {
    const demo = appTest.draftNamespace('demo')
    const firstApi = appTest.draftNamespace('live', 'https://one.example.com/api')
    const secondApi = appTest.draftNamespace('live', 'https://two.example.com/api')
    const unconfiguredApi = appTest.draftNamespace('live')
    expect(new Set([demo, firstApi, secondApi, unconfiguredApi]).size).toBe(4)
    expect(appTest.draftNamespace('demo', 'https://ignored.example.com/api')).toBe(demo)
    const entries = [
      [`${demo}conv-001:outgoing`, 'Demo reply'],
      [`${demo}conv-001:note`, 'Demo note'],
      [`${demo}conv-002:outgoing`, 'Another customer'],
      [`${firstApi}conv-001:outgoing`, 'First API reply'],
      [`${secondApi}conv-001:outgoing`, 'Second API reply'],
      [`${unconfiguredApi}conv-001:outgoing`, 'Unconfigured API reply'],
    ]
    entries.forEach(([key, value]) => appTest.saveDraft(key, value))
    entries.forEach(([key, value]) => expect(appTest.readDraft(key)).toBe(value))
    appTest.clearDrafts(demo)
    entries.slice(0, 3).forEach(([key]) => expect(appTest.readDraft(key)).toBe(''))
    entries.slice(3).forEach(([key, value]) => expect(appTest.readDraft(key)).toBe(value))
  })
})
