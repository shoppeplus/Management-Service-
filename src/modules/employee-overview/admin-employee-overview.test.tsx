// @vitest-environment jsdom

import '@testing-library/jest-dom/vitest'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import EmployeeOverviewPanel from '../../components/employee-overview/EmployeeOverviewPanel'
import AdminEmployeeOverview from './ui/AdminEmployeeOverview'
import { employeeOverviewService } from './service'
import type { EmployeeOverview, EmployeeSummary } from './types'

vi.mock('./service', () => ({
  employeeOverviewService: {
    getOverview: vi.fn(),
    getEmployeeDetail: vi.fn(),
  },
}))

const employee: EmployeeSummary = {
  userId: 'member-1',
  userName: 'Lan Nguyen',
  role: 'staff',
  active: true,
  leaderId: 'leader-1',
  leaderName: 'Minh Tran',
  total: 2,
  pending: 1,
  inProgress: 0,
  completed: 1,
  failed: 0,
  notCompleted: 1,
  overdue: null,
  completionRate: 50,
}

const overview: EmployeeOverview = {
  viewMode: 'general',
  period: { periodType: 'week', periodStart: '2026-11-30' },
  groups: [{ leaderId: 'leader-1', leaderName: 'Minh Tran', employees: [employee] }],
  plans: [],
  parentPlans: [],
  taskSummary: {
    total: 2,
    pending: 1,
    inProgress: 0,
    completed: 1,
    notCompleted: 1,
    overdue: null,
  },
}

function renderOverview() {
  return render(
    <MemoryRouter>
      <AdminEmployeeOverview />
    </MemoryRouter>,
  )
}

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe('admin employee overview', () => {
  it('shows an all-jobs employee table without plan controls or plan columns', async () => {
    vi.mocked(employeeOverviewService.getOverview).mockResolvedValue(overview)
    renderOverview()

    expect(await screen.findByRole('link', { name: /Lan Nguyen/ })).toBeInTheDocument()
    expect(screen.getByText('Minh Tran')).toBeInTheDocument()
    expect(screen.getByRole('columnheader', { name: 'Tổng việc' })).toBeInTheDocument()
    expect(screen.queryByRole('columnheader', { name: 'Kế hoạch' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Theo kế hoạch' })).not.toBeInTheDocument()
    expect(employeeOverviewService.getOverview).toHaveBeenCalledWith(
      'general',
      'week',
      expect.any(String),
    )
  })

  it('links each employee to a separate profile page', async () => {
    vi.mocked(employeeOverviewService.getOverview).mockResolvedValue(overview)
    renderOverview()

    const profileLink = await screen.findByRole('link', { name: /Lan Nguyen/ })
    expect(profileLink).toHaveAttribute('href', '/admin/employees/member-1')
    expect(screen.getByText('Xem chi tiết')).toBeInTheDocument()
    expect(screen.getByText('LN')).toBeInTheDocument()
    expect(screen.getByText('MT')).toBeInTheDocument()
    const progressBar = screen.getByRole('progressbar')
    expect(progressBar).toHaveAttribute('aria-valuenow', '50')
    expect(progressBar.parentElement).toHaveClass('admin-employee-overview-progress', 'is-progress')
    expect(screen.queryByRole('columnheader', { name: 'Kế hoạch' })).not.toBeInTheDocument()
    expect(employeeOverviewService.getEmployeeDetail).not.toHaveBeenCalled()
  })

  it('shows an explicit restart message when the server returns plan-mode data', async () => {
    vi.mocked(employeeOverviewService.getOverview).mockResolvedValue({
      ...overview,
      viewMode: 'plan',
    })
    renderOverview()

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'API chưa trả dữ liệu tổng quan mới. Hãy khởi động lại máy chủ.',
    )
  })
})

it.each([false, true])(
  'uses the correct heading level for both employee views (compact %s)',
  async (compact) => {
    vi.mocked(employeeOverviewService.getOverview).mockResolvedValue(overview)
    const view = render(
      <MemoryRouter>
        <AdminEmployeeOverview compact={compact} />
      </MemoryRouter>,
    )
    await screen.findByRole('link', { name: /Lan Nguyen/ })
    expect(
      screen.getByRole('heading', { level: compact ? 2 : 1, name: 'Tổng quan nhân viên' }),
    ).toBeInTheDocument()
    view.rerender(
      <MemoryRouter>
        <EmployeeOverviewPanel compact={compact} service={employeeOverviewService} />
      </MemoryRouter>,
    )
    expect(
      await screen.findByRole('heading', { level: compact ? 2 : 1, name: 'Tổng quan nhóm' }),
    ).toBeInTheDocument()
    expect(view.container.querySelectorAll('h1')).toHaveLength(compact ? 0 : 1)
  },
)
