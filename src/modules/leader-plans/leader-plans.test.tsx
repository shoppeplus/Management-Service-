// @vitest-environment jsdom

import '@testing-library/jest-dom/vitest'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { I18nContext } from '../../i18n/context'
import { AppAccessContext } from '../../lib/access'
import { employeeOverviewService } from '../employee-overview/service'
import type {
  EmployeeOverview,
  EmployeePlanReportData,
  EmployeeTask,
} from '../employee-overview/types'
import AdminLeaderPlanReportPage from './ui/AdminLeaderPlanReportPage'
import LeaderPlansPage from './ui/LeaderPlansPage'

vi.mock('../employee-overview/service', () => ({
  employeeOverviewService: {
    getPlanReport: vi.fn(),
    getOverview: vi.fn(),
    listAvailableJobs: vi.fn(),
    createPlan: vi.fn(),
    updatePlan: vi.fn(),
    updatePlanJobs: vi.fn(),
    deletePlan: vi.fn(),
    getPlanDetail: vi.fn(),
  },
}))

const report: EmployeePlanReportData = {
  period: { periodType: 'week', periodStart: '2026-11-30' },
  plans: [
    {
      id: 'plan-1',
      leaderId: 'leader-1',
      leaderName: 'Leader One',
      parentPlanId: null,
      periodType: 'week',
      periodStart: '2026-11-30',
      periodEnd: '2026-12-06',
      title: 'Weekly sales readiness',
      note: '',
      createdAt: '2026-11-30T08:00:00.000Z',
      updatedAt: '2026-11-30T08:00:00.000Z',
      tasks: [],
      summary: {
        total: 0,
        pending: 0,
        inProgress: 0,
        completed: 0,
        failed: 0,
        notCompleted: 0,
        overdue: 0,
        completionRate: 0,
      },
    },
  ],
  summary: {
    total: 0,
    pending: 0,
    inProgress: 0,
    completed: 0,
    failed: 0,
    notCompleted: 0,
    overdue: 0,
    completionRate: 0,
  },
}

const actualTask: EmployeeTask = {
  planJobId: 'plan-job-1',
  dueAt: '2026-12-03',
  planId: 'plan-1',
  parentPlanId: null,
  planTitle: 'Weekly sales readiness',
  planPeriodType: 'week',
  planPeriodStart: '2026-11-30',
  jobId: 'job-1',
  jobTitle: 'Prepare product launch',
  description: 'Prepare sales materials for the launch.',
  category: 'Sales',
  assigneeId: 'member-1',
  assigneeName: 'Mai Anh',
  status: 'in_progress',
  reportNote: '',
  priority: 'high',
  createdAt: '2026-11-30T08:00:00.000Z',
  updatedAt: '2026-11-30T08:00:00.000Z',
}

const overview: EmployeeOverview = {
  viewMode: 'plan',
  period: { periodType: 'week', periodStart: '2026-11-30' },
  groups: [],
  plans: [],
  parentPlans: [],
  taskSummary: {
    total: 0,
    pending: 0,
    inProgress: 0,
    completed: 0,
    notCompleted: 0,
    overdue: 0,
  },
}

function renderPage(page: ReactNode, role: string, permissions: string[]) {
  return render(
    <MemoryRouter>
      <I18nContext.Provider
        value={{
          locale: 'en',
          setLocale: vi.fn(),
          t: (_vi, en) => en,
          label: (name) => name,
        }}
      >
        <AppAccessContext.Provider value={{ role, permissions }}>{page}</AppAccessContext.Provider>
      </I18nContext.Provider>
    </MemoryRouter>,
  )
}

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe('Leader Plans pages', () => {
  it('lets a Leader create a plan from the dedicated page', async () => {
    vi.mocked(employeeOverviewService.getPlanReport).mockResolvedValue({
      ...report,
      plans: [],
    })
    vi.mocked(employeeOverviewService.getOverview).mockResolvedValue(overview)
    vi.mocked(employeeOverviewService.listAvailableJobs).mockResolvedValue([])
    vi.mocked(employeeOverviewService.createPlan).mockResolvedValue({ plan: report.plans[0] })
    renderPage(<LeaderPlansPage />, 'manager', ['jobs.read', 'jobs.assign_team'])

    await screen.findByRole('heading', { name: 'Plan board' })
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Create plan' }))

    expect(screen.getByRole('heading', { name: 'Weekly plan' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Save plan' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Manage jobs/ })).toHaveAttribute('href', '/team-jobs')
    await user.type(screen.getByRole('textbox', { name: 'Plan objective / title' }), 'Team plan')
    await user.click(screen.getByRole('button', { name: 'Save plan' }))

    await waitFor(() =>
      expect(employeeOverviewService.createPlan).toHaveBeenCalledWith({
        periodType: 'week',
        periodStart: expect.any(String),
        title: 'Team plan',
        note: '',
        parentPlanId: null,
      }),
    )
  })

  it('shows workload and actual linked tasks in Kanban and table views', async () => {
    const plan = {
      ...report.plans[0],
      tasks: [actualTask],
      summary: {
        total: 1,
        pending: 0,
        inProgress: 1,
        completed: 0,
        failed: 0,
        notCompleted: 1,
        overdue: 0,
        completionRate: 0,
      },
    }
    vi.mocked(employeeOverviewService.getPlanReport).mockResolvedValue({
      ...report,
      plans: [plan],
      summary: plan.summary,
    })
    vi.mocked(employeeOverviewService.getOverview).mockResolvedValue(overview)
    vi.mocked(employeeOverviewService.listAvailableJobs).mockResolvedValue([])
    renderPage(<LeaderPlansPage />, 'manager', ['jobs.read'])

    expect(await screen.findByText('Prepare product launch')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Team workload' })).toBeInTheDocument()
    expect(screen.getAllByText('Mai Anh')).toHaveLength(2)

    await userEvent.setup().click(screen.getByRole('button', { name: 'Table' }))
    expect(screen.getByRole('table')).toBeInTheDocument()
    expect(screen.getByRole('row', { name: /Prepare product launch/ })).toBeInTheDocument()
  })

  it('shows Admin actual results without plan mutation controls', async () => {
    vi.mocked(employeeOverviewService.getPlanReport).mockResolvedValue(report)
    renderPage(<AdminLeaderPlanReportPage />, 'admin', [
      'operations.read',
      'inbox.read',
      'jobs.read',
    ])

    await screen.findByRole('heading', { name: 'Weekly sales readiness' })
    expect(screen.getByText('Leader One')).toBeInTheDocument()
    expect(
      screen.getByText('Review progress and outcomes from actual jobs. This page is read-only.'),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: /Create|Edit|Delete|Assign/i }),
    ).not.toBeInTheDocument()
    expect(employeeOverviewService.createPlan).not.toHaveBeenCalled()
    expect(employeeOverviewService.updatePlan).not.toHaveBeenCalled()
    expect(employeeOverviewService.deletePlan).not.toHaveBeenCalled()
  })
})
