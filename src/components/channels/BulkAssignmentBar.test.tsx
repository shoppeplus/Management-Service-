// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { I18nContext } from '../../i18n/context'
import type { AdminDistributionSnapshot } from '../../services/channelDistribution'
import ChannelDistributionPanel from './ChannelDistributionPanel'

afterEach(cleanup)

const snapshot: AdminDistributionSnapshot = {
  role: 'admin',
  categories: ['Home', 'Beauty', 'C', 'D', 'E', 'F', 'G'],
  leaders: Array.from({ length: 5 }, (_, i) => ({ id: 'l' + i, name: 'Lead ' + i })),
  connections: ['Alpha', 'Beta'].map((id) => ({
    id,
    accountName: id,
    channel: 'messenger',
    categories: ['Beauty'],
    leaderIds: ['l0'],
    removalImpact: {
      version: 'a'.repeat(64),
      sales: [{ leaderId: 'l0', saleId: 's1', open: 3, pending: 1, resolved: 1, closed: 1 }],
    },
  })),
}
const button = (name: string) => screen.getByRole('button', { name })
const dialog = () => screen.getByRole('dialog')
const choose = (name: string) => fireEvent.click(within(dialog()).getByLabelText(name))
const open = () => fireEvent.click(button('Bulk assign'))
const apply = () => fireEvent.click(button('Update channels'))
function assignHome() {
  open()
  choose('Home')
  choose('Lead 1')
}
async function setup() {
  const service = {
    load: vi.fn(async () => snapshot),
    updateConnection: vi.fn(async () => snapshot),
    preview: vi.fn(),
    distribute: vi.fn(),
  }
  render(
    <I18nContext.Provider
      value={{ locale: 'en', setLocale: vi.fn(), t: (_vi, en) => en, label: (name) => name }}
    >
      <ChannelDistributionPanel mode="live" service={service} />
    </I18nContext.Provider>,
  )
  fireEvent.click(await screen.findByLabelText('Select Alpha'))
  return service
}

it('uses the right English channel count and confirms nonempty replacements', async () => {
  const service = await setup()
  expect(screen.getByText('1 channel selected')).toBeVisible()
  assignHome()
  expect(screen.getByText('Update 1 selected channel.')).toBeVisible()
  apply()
  expect(service.updateConnection).not.toHaveBeenCalled()
  expect(screen.getByRole('alert')).toHaveTextContent('6 conversations')
  expect(screen.getByRole('alert')).toHaveTextContent('3 open')
  fireEvent.click(button('Cancel'))
  fireEvent.click(screen.getByLabelText('Select Beta'))
  expect(screen.getByText('2 channels selected')).toBeVisible()
  assignHome()
  expect(screen.getByText('Update 2 selected channels.')).toBeVisible()
  apply()
  expect(screen.getByRole('alert')).toHaveTextContent('12 conversations')
  expect(screen.getByRole('alert')).toHaveTextContent('1 sales rep will')
  expect(service.updateConnection).not.toHaveBeenCalled()
  fireEvent.click(button('Confirm removal'))
  await screen.findByText('Updated 2/2 channels.')
  expect(service.updateConnection).toHaveBeenCalledTimes(2)
})

it('protects the single channel drawer and supports cancel without writing', async () => {
  const service = await setup()
  fireEvent.click(button('Clear selection'))
  fireEvent.click(button('Assign Alpha'))
  choose('Lead 0')
  choose('Lead 1')
  fireEvent.click(button('Save assignment'))
  expect(service.updateConnection).not.toHaveBeenCalled()
  expect(screen.getByRole('alert')).toHaveTextContent('1 closed')
  fireEvent.click(button('Cancel'))
  expect(service.updateConnection).not.toHaveBeenCalled()
  fireEvent.click(button('Save assignment'))
  fireEvent.click(button('Confirm removal'))
  await screen.findByText('Channel assignments saved.')
  expect(service.updateConnection).toHaveBeenCalledExactlyOnceWith(
    'Alpha',
    ['Beauty'],
    ['l1'],
    'a'.repeat(64),
  )
})

it('stops retry if the confirmed impact changed', async () => {
  const service = await setup()
  service.updateConnection.mockRejectedValueOnce(new Error('offline'))
  assignHome()
  apply()
  fireEvent.click(button('Confirm removal'))
  await screen.findByText(/offline/)
  service.load.mockResolvedValueOnce({
    ...snapshot,
    connections: snapshot.connections.map((row) => ({
      ...row,
      removalImpact: { version: 'b'.repeat(64), sales: [] },
    })),
  })
  fireEvent.click(button('Retry failed channels'))
  await screen.findByText(/Channel list changed/)
  expect(service.updateConnection).toHaveBeenCalledTimes(1)
})

it.each(['Cancel', 'Close', 'Escape', 'backdrop'])(
  'discards drafts and searches after %s, even across channels',
  async (method) => {
    const service = await setup()
    assignHome()
    choose('Add to existing assignments')
    for (const input of within(dialog()).getAllByRole('textbox'))
      fireEvent.change(input, { target: { value: 'xyz' } })
    if (method === 'Escape') fireEvent.keyDown(document.activeElement!, { key: 'Escape' })
    else if (method === 'backdrop') fireEvent.mouseDown(dialog().parentElement!)
    else fireEvent.click(button(method))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(button('Bulk assign')).toHaveFocus()
    fireEvent.click(button('Clear selection'))
    fireEvent.click(screen.getByLabelText('Select Beta'))
    open()
    for (const input of within(dialog()).getAllByRole('textbox')) expect(input).toHaveValue('')
    expect(within(dialog()).getByLabelText('Home')).not.toBeChecked()
    expect(within(dialog()).getByLabelText('Lead 1')).not.toBeChecked()
    expect(within(dialog()).getByLabelText('Replace existing assignments')).toBeChecked()
    expect(service.updateConnection).not.toHaveBeenCalled()
  },
)

it('traps focus, protects pending writes and restores focus on Escape', async () => {
  const service = await setup()
  open()
  expect(button('Close')).toHaveFocus()
  fireEvent.keyDown(button('Close'), { key: 'Tab', shiftKey: true })
  expect(button('Update channels')).toHaveFocus()
  fireEvent.keyDown(button('Update channels'), { key: 'Tab' })
  expect(button('Close')).toHaveFocus()
  fireEvent.keyDown(button('Close'), { key: 'Escape' })
  expect(button('Bulk assign')).toHaveFocus()
  assignHome()
  let finish = () => {}
  service.updateConnection.mockReturnValueOnce(
    new Promise((resolve) => {
      finish = () => resolve(snapshot)
    }),
  )
  apply()
  fireEvent.click(button('Confirm removal'))
  fireEvent.keyDown(dialog(), { key: 'Escape' })
  fireEvent.mouseDown(dialog().parentElement!)
  expect(button('Cancel')).toBeDisabled()
  finish()
  await screen.findByText('Updated 1/1 channel.')
  expect(screen.queryByRole('dialog')).toBeNull()
})

it('requires a separate confirmation before removing assignments and allows cancel', async () => {
  const service = await setup()
  open()
  choose('Add to existing assignments')
  expect(button('Update channels')).toBeDisabled()
  choose('Replace existing assignments')
  apply()
  expect(service.updateConnection).not.toHaveBeenCalled()
  expect(within(dialog()).getByRole('alert')).toHaveTextContent(/1 channel/)
  expect(button('Cancel')).toHaveFocus()
  fireEvent.click(button('Cancel'))
  expect(service.updateConnection).not.toHaveBeenCalled()
  open()
  apply()
  fireEvent.click(button('Confirm removal'))
  await screen.findByText('Updated 1/1 channel.')
  expect(service.updateConnection).toHaveBeenCalledExactlyOnceWith('Alpha', [], [], 'a'.repeat(64))
})

it.each(['Home', 'Lead 1'])('warns when replacing with only %s', async (field) => {
  const service = await setup()
  open()
  choose(field)
  apply()
  expect(service.updateConnection).not.toHaveBeenCalled()
  expect(button('Confirm removal')).toBeEnabled()
})

it('retries only failed channels, preserving the append strategy and the latest assignments', async () => {
  const service = await setup()
  service.updateConnection.mockRejectedValueOnce(new Error('offline'))
  service.load.mockResolvedValue({
    ...snapshot,
    connections: snapshot.connections.map((row) => ({ ...row, categories: ['C'] })),
  })
  fireEvent.click(screen.getByLabelText('Select Beta'))
  assignHome()
  choose('Add to existing assignments')
  apply()
  expect(await screen.findByRole('alert')).toHaveTextContent('Alpha')
  expect(service.updateConnection).toHaveBeenCalledTimes(2)
  fireEvent.click(button('Retry failed channels'))
  await screen.findByText('Updated 1/1 channel.')
  expect(service.updateConnection).toHaveBeenCalledTimes(3)
  expect(service.updateConnection).toHaveBeenLastCalledWith('Alpha', ['C', 'Home'], ['l0', 'l1'])
  expect(screen.queryByRole('alert')).toBeNull()
})

it('only reloads when the write succeeded and the refresh failed', async () => {
  const service = await setup()
  service.load.mockRejectedValueOnce(new Error('refresh failed'))
  assignHome()
  apply()
  fireEvent.click(button('Confirm removal'))
  await screen.findByText(/refresh failed/)
  fireEvent.click(button('Reload channels'))
  await screen.findByLabelText('Select Alpha')
  expect(service.updateConnection).toHaveBeenCalledTimes(1)
  expect(service.load).toHaveBeenCalledTimes(3)
})

it('keeps retries scoped when the list goes offline and never sends a stale write', async () => {
  const service = await setup()
  service.updateConnection.mockRejectedValueOnce(new Error('save failed'))
  service.load
    .mockRejectedValueOnce(new Error('refresh failed'))
    .mockRejectedValueOnce(new Error('offline'))
  assignHome()
  apply()
  fireEvent.click(button('Confirm removal'))
  expect(await screen.findByText(/save failed/)).toHaveTextContent('Alpha')
  fireEvent.click(button('Retry failed channels'))
  await screen.findByText(/offline/)
  expect(service.updateConnection).toHaveBeenCalledTimes(1)
  service.load.mockResolvedValueOnce({ ...snapshot, connections: [] })
  fireEvent.click(button('Retry failed channels'))
  await screen.findByText(/Channel list changed/)
  expect(service.updateConnection).toHaveBeenCalledTimes(1)
  expect(screen.queryByText('Updated 0/0 channels.')).toBeNull()
})

it('exposes the reload action when a single removal is rejected', async () => {
  const service = await setup()
  service.updateConnection.mockRejectedValueOnce(new Error('Impact changed'))
  fireEvent.click(button('Clear selection'))
  fireEvent.click(button('Assign Alpha'))
  choose('Lead 0')
  fireEvent.click(button('Save assignment'))
  fireEvent.click(button('Confirm removal'))
  expect(await screen.findByText('Impact changed')).toBeVisible()
  expect(screen.queryByRole('dialog')).toBeNull()
  fireEvent.click(button('Reload channels'))
  await screen.findByLabelText('Select Alpha')
  expect(service.updateConnection).toHaveBeenCalledTimes(1)
})
