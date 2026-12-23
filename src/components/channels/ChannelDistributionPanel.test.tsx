// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { Profiler, type ReactNode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { I18nContext } from '../../i18n/context'
import type {
  AdminDistributionSnapshot,
  ChannelDistributionSnapshot,
  LeadDistributionChannel,
  LeadDistributionSnapshot,
} from '../../services/channelDistribution'
import ChannelDistributionPanel from './ChannelDistributionPanel'

afterEach(() => cleanup())

const inEnglish = (element: ReactNode) => (
  <I18nContext.Provider
    value={{
      locale: 'en',
      setLocale: vi.fn(),
      t: (_vi, en) => en,
      label: (name) => name,
    }}
  >
    {element}
  </I18nContext.Provider>
)

const renderInEnglish = (element: ReactNode) => render(inEnglish(element))

// Click as soon as React commits the rows, before it runs passive effects.
function clickOnFirstRender(label: string) {
  let clicked = false
  return () => {
    if (clicked) return
    const checkbox = screen.queryByLabelText(label)
    if (!checkbox) return
    clicked = true
    checkbox.click()
  }
}

const adminSnapshot: AdminDistributionSnapshot = {
  role: 'admin',
  categories: ['Beauty', 'Electronics', 'Home'],
  leaders: [
    { id: 'lead-a', name: 'Lead A' },
    { id: 'lead-b', name: 'Lead B' },
  ],
  connections: [
    {
      id: 'connection-a',
      channel: 'messenger',
      accountName: 'Sales Bot',
      categories: ['Beauty'],
      leaderIds: [],
    },
    {
      id: 'connection-b',
      channel: 'messenger',
      accountName: 'Harri Shop',
      categories: ['Electronics'],
      leaderIds: ['lead-a'],
      removalImpact: { version: 'b'.repeat(64), sales: [] },
    },
  ],
}

const leadChannel: LeadDistributionChannel = {
  id: 'connection-a',
  channel: 'messenger',
  accountName: 'Facebook Page',
  categories: ['Beauty'],
  saleIds: [],
  sales: [
    { id: 'sale-a', name: 'Sale A', currentOpenCount: 1 },
    { id: 'sale-b', name: 'Sale B', currentOpenCount: 2 },
  ],
  unassignedOpenCount: 3,
  lastSaleId: null,
}

const leadSnapshot: LeadDistributionSnapshot = {
  role: 'manager',
  salesOptions: [
    { id: 'sale-a', name: 'Sale A' },
    { id: 'sale-b', name: 'Sale B' },
  ],
  connections: [leadChannel],
}

const createService = (
  snapshot: ChannelDistributionSnapshot,
  overrides: Record<string, unknown> = {},
) => ({
  load: vi.fn(async () => snapshot),
  updateConnection: vi.fn(async () => snapshot),
  preview: vi.fn(async () => ({
    unassignedOpenCount: 3,
    sales: [
      { id: 'sale-a', currentOpenCount: 1, projectedOpenCount: 3 },
      { id: 'sale-b', currentOpenCount: 2, projectedOpenCount: 3 },
    ],
  })),
  distribute: vi.fn(async () => ({ ...leadChannel, saleIds: ['sale-a', 'sale-b'] })),
  ...overrides,
})

describe('Channel distribution panel', () => {
  it('uses the compact table by default and saves admin assignments in the drawer', async () => {
    const service = createService(adminSnapshot)
    renderInEnglish(<ChannelDistributionPanel mode="live" service={service} />)

    await screen.findByText('Sales Bot')
    expect(screen.getByRole('table')).toBeInTheDocument()
    expect(screen.getByText('Lead A')).toBeVisible()
    fireEvent.click(screen.getByRole('button', { name: 'Assign Sales Bot' }))

    const drawer = screen.getByRole('dialog', { name: 'Assign channel' })
    fireEvent.click(within(drawer).getByLabelText('Electronics'))
    fireEvent.click(within(drawer).getByLabelText('Lead A'))
    fireEvent.click(within(drawer).getByRole('button', { name: 'Save assignment' }))

    await waitFor(() =>
      expect(service.updateConnection).toHaveBeenCalledWith(
        'connection-a',
        ['Beauty', 'Electronics'],
        ['lead-a'],
      ),
    )
    expect(await screen.findByText('Channel assignments saved.')).toBeInTheDocument()
  })

  it('supports undo and switches between table and card views', async () => {
    const service = createService(adminSnapshot)
    const { container } = renderInEnglish(
      <ChannelDistributionPanel mode="live" service={service} />,
    )

    await screen.findByText('Sales Bot')
    fireEvent.click(screen.getByRole('button', { name: 'Card view' }))
    expect(container.querySelector('.channel-distribution-grid')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Table view' }))
    fireEvent.click(screen.getByRole('button', { name: 'Assign Sales Bot' }))

    const drawer = screen.getByRole('dialog', { name: 'Assign channel' })
    fireEvent.click(within(drawer).getByLabelText('Electronics'))
    fireEvent.click(within(drawer).getByRole('button', { name: 'Undo' }))
    expect(within(drawer).getByLabelText('Electronics')).not.toBeChecked()
    expect(within(drawer).getByLabelText('Beauty')).toBeChecked()
  })

  it('previews selected Sale workloads and distributes conversations for F1', async () => {
    const service = createService(leadSnapshot)
    renderInEnglish(<ChannelDistributionPanel mode="live" service={service} />)

    await screen.findByText('Facebook Page')
    fireEvent.click(
      screen.getByRole('button', { name: 'Distribute conversations for Facebook Page' }),
    )
    const drawer = screen.getByRole('dialog', { name: 'Distribute conversations' })
    fireEvent.click(within(drawer).getByLabelText('Sale A'))
    fireEvent.click(within(drawer).getByLabelText('Sale B'))

    await waitFor(() =>
      expect(service.preview).toHaveBeenCalledWith('connection-a', ['sale-a', 'sale-b']),
    )
    expect(await within(drawer).findAllByText(/Projected 3/)).toHaveLength(2)
    fireEvent.click(within(drawer).getByRole('button', { name: 'Distribute to sales' }))

    await waitFor(() =>
      expect(service.distribute).toHaveBeenCalledWith('connection-a', ['sale-a', 'sale-b']),
    )
    expect(await screen.findByText('Conversations distributed to sales.')).toBeInTheDocument()
  })

  it('filters by assigned Lead and paginates large connection lists', async () => {
    const manyConnections: AdminDistributionSnapshot = {
      ...adminSnapshot,
      connections: Array.from({ length: 13 }, (_, index) => ({
        id: `connection-${index}`,
        channel: 'messenger',
        accountName: `Page ${index + 1}`,
        categories: ['Beauty'],
        leaderIds: index === 1 ? ['lead-a'] : [],
      })),
    }
    const service = createService(manyConnections)
    renderInEnglish(<ChannelDistributionPanel mode="live" service={service} />)

    await screen.findByText('Page 1')
    expect(screen.queryByText('Page 11')).not.toBeInTheDocument()
    fireEvent.click(screen.getByLabelText('Select Page 1'))
    fireEvent.click(screen.getByRole('button', { name: 'Page 2' }))
    expect(screen.getByText('Page 11')).toBeInTheDocument()
    fireEvent.click(screen.getByLabelText('Select Page 11'))
    expect(screen.getByText('2 channels selected')).toBeVisible()
    fireEvent.click(screen.getByRole('button', { name: 'Filter by assigned Lead' }))
    fireEvent.click(screen.getByRole('option', { name: /Lead A/ }))
    expect(screen.getByText('Page 2')).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Bulk actions' })).toBeNull()
    expect(screen.queryByText('Page 1')).not.toBeInTheDocument()
  })

  it('filters assigned Sale channels and searches long staff lists in the drawer', async () => {
    const manySales: LeadDistributionSnapshot = {
      ...leadSnapshot,
      salesOptions: Array.from({ length: 50 }, (_, index) => ({
        id: `sale-${index + 1}`,
        name: `Sale ${index + 1}`,
      })),
      connections: [
        leadChannel,
        { ...leadChannel, id: 'connection-b', accountName: 'Assigned Page', saleIds: ['sale-1'] },
      ],
    }
    const service = createService(manySales)
    renderInEnglish(<ChannelDistributionPanel mode="live" service={service} />)

    await screen.findByText('Facebook Page')
    fireEvent.click(screen.getByRole('button', { name: 'Filter by assigned Sale' }))
    fireEvent.click(screen.getByRole('option', { name: 'Sale 1, 1 channel' }))
    expect(screen.getByText('Assigned Page')).toBeInTheDocument()
    expect(screen.queryByText('Facebook Page')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Filter by assigned Sale' }))
    fireEvent.click(screen.getByRole('option', { name: 'All assignees' }))
    fireEvent.click(
      screen.getByRole('button', { name: 'Distribute conversations for Facebook Page' }),
    )

    const drawer = screen.getByRole('dialog', { name: 'Distribute conversations' })
    fireEvent.change(within(drawer).getByLabelText('Search people'), {
      target: { value: 'Sale 50' },
    })
    expect(within(drawer).getByText('Sale 50')).toBeInTheDocument()
    expect(within(drawer).queryByText('Sale 1')).not.toBeInTheDocument()
  })

  it.each(['Select Sales Bot', 'Select all on this page'])(
    'keeps the first click as soon as rows appear (%s)',
    async (label) => {
      const service = createService(adminSnapshot)
      const selectImmediately = clickOnFirstRender(label)
      await act(async () => {
        renderInEnglish(
          <Profiler id="channels" onRender={selectImmediately}>
            <ChannelDistributionPanel mode="live" service={service} />
          </Profiler>,
        )
      })

      expect(service.load).toHaveBeenCalledTimes(1)
      if (label === 'Select Sales Bot') fireEvent.click(screen.getByLabelText('Select Harri Shop'))
      expect(screen.getByLabelText('Select Sales Bot')).toBeChecked()
      expect(screen.getByLabelText('Select Harri Shop')).toBeChecked()
      expect(screen.getByText('2 channels selected')).toBeVisible()
    },
  )

  it('discards the old selection but keeps a click on the first refreshed row', async () => {
    const service = createService(adminSnapshot)
    const refreshed = {
      ...adminSnapshot,
      connections: adminSnapshot.connections.map((row) => ({
        ...row,
        accountName: row.accountName + ' refreshed',
      })),
    }
    const onRender = clickOnFirstRender('Select Sales Bot refreshed')
    const panel = (key: string) =>
      inEnglish(
        <Profiler id="refresh" onRender={onRender}>
          <ChannelDistributionPanel mode="live" service={service} refreshKey={key} />
        </Profiler>,
      )
    const { rerender } = render(panel('before'))
    fireEvent.click(await screen.findByLabelText('Select all on this page'))
    expect(screen.getByText('2 channels selected')).toBeVisible()
    service.load.mockResolvedValueOnce(refreshed)
    await act(async () => rerender(panel('after')))
    expect(service.load).toHaveBeenCalledTimes(2)
    expect(screen.getByLabelText('Select Sales Bot refreshed')).toBeChecked()
    expect(screen.getByLabelText('Select Harri Shop refreshed')).not.toBeChecked()
  })

  it('clears hidden selections on search and view changes', async () => {
    const service = createService(adminSnapshot)
    renderInEnglish(<ChannelDistributionPanel mode="live" service={service} />)
    fireEvent.click(await screen.findByLabelText('Select all on this page'))
    expect(screen.getByText('2 channels selected')).toBeVisible()
    const search = screen.getByRole('searchbox')
    fireEvent.change(search, { target: { value: 'Sales' } })
    expect(screen.queryByRole('region', { name: 'Bulk actions' })).toBeNull()
    fireEvent.change(search, { target: { value: '' } })
    expect(screen.getByLabelText('Select Harri Shop')).not.toBeChecked()
    fireEvent.click(screen.getByLabelText('Select Sales Bot'))
    fireEvent.click(screen.getByRole('button', { name: 'Card view' }))
    expect(screen.queryByRole('region', { name: 'Bulk actions' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Table view' }))
    expect(screen.getByLabelText('Select Sales Bot')).not.toBeChecked()
  })

  it('runs bulk assignments for selected channels and reports the result', async () => {
    const service = createService(adminSnapshot)
    renderInEnglish(<ChannelDistributionPanel mode="live" service={service} />)

    await screen.findByText('Sales Bot')
    fireEvent.click(screen.getByLabelText('Select Sales Bot'))
    fireEvent.click(screen.getByLabelText('Select Harri Shop'))
    expect(screen.getByText('2 channels selected')).toBeVisible()
    fireEvent.click(screen.getByRole('button', { name: 'Bulk assign' }))
    const dialog = screen.getByRole('dialog', { name: 'Bulk assignment' })
    fireEvent.click(within(dialog).getByLabelText('Home'))
    fireEvent.click(within(dialog).getByLabelText('Lead B'))
    fireEvent.click(within(dialog).getByRole('button', { name: 'Update channels' }))

    expect(service.updateConnection).not.toHaveBeenCalled()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Confirm removal' }))
    await waitFor(() => expect(service.updateConnection).toHaveBeenCalledTimes(2))
    expect(service.updateConnection).toHaveBeenCalledWith('connection-a', ['Home'], ['lead-b'])
    expect(service.updateConnection).toHaveBeenCalledWith(
      'connection-b',
      ['Home'],
      ['lead-b'],
      'b'.repeat(64),
    )
    expect(await screen.findByText('Updated 2/2 channels.')).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Bulk actions' })).toBeNull()
  })

  it('shows Live API failure and retry without substituting demo data', async () => {
    const service = createService(adminSnapshot, {
      load: vi
        .fn()
        .mockRejectedValueOnce(new Error('Backend is unavailable.'))
        .mockResolvedValueOnce(adminSnapshot),
    })
    renderInEnglish(<ChannelDistributionPanel mode="live" service={service} />)

    expect(await screen.findByRole('alert')).toHaveTextContent('Backend is unavailable.')
    expect(screen.queryByText('Sales Bot')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
    expect(await screen.findByText('Sales Bot')).toBeInTheDocument()
    expect(service.load).toHaveBeenCalledTimes(2)
  })
})
