// @vitest-environment jsdom

import '@testing-library/jest-dom/vitest'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import EmployeeProfilePage from './ui/EmployeeProfilePage'
import { employeeOverviewService } from './service'
import { inventoryService } from '../inventory/service'
import { teamJobsService } from '../team-jobs/service'
import type { EmployeeDetail } from './types'

vi.mock('./service', () => ({
  employeeOverviewService: {
    getEmployeeDetail: vi.fn(),
    getPerformanceAnalytics: vi.fn(),
  },
}))

vi.mock('../inventory/service', () => ({
  inventoryService: {
    listUsers: vi.fn(),
    checkSession: vi.fn(),
    listUserActivity: vi.fn(),
    permissionCatalog: vi.fn(),
    updateUser: vi.fn(),
    updateUserPermissions: vi.fn(),
    resetUserPassword: vi.fn(),
  },
}))

vi.mock('../team-jobs/service', () => ({
  teamJobsService: {
    listAssignments: vi.fn(),
    listScopes: vi.fn(),
  },
}))

const employeeDetail: EmployeeDetail = {
  employee: {
    userId: 'member-1',
    userName: 'Lan Nguyen',
    role: 'staff',
    active: true,
    leaderId: null,
    leaderName: '',
    total: 1,
    pending: 0,
    inProgress: 1,
    completed: 0,
    failed: 0,
    notCompleted: 1,
    overdue: null,
    completionRate: 0,
  },
  summary: {
    userId: 'member-1',
    userName: 'Lan Nguyen',
    role: 'staff',
    active: true,
    leaderId: null,
    leaderName: '',
    total: 1,
    pending: 0,
    inProgress: 1,
    completed: 0,
    failed: 0,
    notCompleted: 1,
    overdue: null,
    completionRate: 0,
  },
  tasks: [
    {
      planJobId: null,
      dueAt: null,
      planId: null,
      parentPlanId: null,
      planTitle: null,
      planPeriodType: null,
      planPeriodStart: null,
      jobId: 'job-1',
      jobTitle: 'Kiểm tra đơn hàng',
      description: 'Đối chiếu trạng thái',
      category: 'Sales',
      assigneeId: 'member-1',
      assigneeName: 'Lan Nguyen',
      status: 'in_progress',
      reportNote: '',
      createdAt: '2026-11-30T08:00:00.000Z',
      updatedAt: '2026-11-30T09:00:00.000Z',
    },
  ],
  plans: [],
  period: { periodType: 'week', periodStart: '2026-11-30' },
  viewMode: 'general',
}

function renderProfile() {
  return render(
    <MemoryRouter initialEntries={['/admin/employees/member-1']}>
      <Routes>
        <Route path="/admin/employees/:employeeId" element={<EmployeeProfilePage />} />
      </Routes>
    </MemoryRouter>,
  )
}

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe('employee profile page', () => {
  it('shows live account and work data and supports account locking', async () => {
    vi.mocked(inventoryService.listUsers).mockResolvedValue([
      {
        id: 'member-1',
        name: 'Lan Nguyen',
        email: 'lan@example.com',
        role: 'staff',
        active: true,
        isOnline: false,
        lastActivityAt: '2026-11-30T09:00:00.000Z',
        permissions: ['jobs.read', 'jobs.execute'],
      },
    ])
    vi.mocked(inventoryService.checkSession).mockResolvedValue({
      actor: { userId: 'owner-1', tenantId: 'tenant-1', role: 'owner' },
      user: { id: 'owner-1', name: 'Owner', email: 'owner@example.com', role: 'owner' },
      tenant: { id: 'tenant-1', name: 'Example' },
      permissions: ['account.users.manage'],
    })
    vi.mocked(inventoryService.listUserActivity).mockResolvedValue([])
    vi.mocked(inventoryService.permissionCatalog).mockResolvedValue({
      permissions: ['jobs.read', 'jobs.execute'],
      defaults: { owner: ['jobs.read', 'jobs.execute'], staff: ['jobs.read', 'jobs.execute'] },
    })
    vi.mocked(employeeOverviewService.getEmployeeDetail).mockResolvedValue(employeeDetail)
    vi.mocked(employeeOverviewService.getPerformanceAnalytics).mockResolvedValue({
      employeeId: 'member-1',
      jobs: [],
      completionEvents: [],
    })
    vi.mocked(teamJobsService.listAssignments).mockResolvedValue([])
    vi.mocked(teamJobsService.listScopes).mockResolvedValue([])
    vi.mocked(inventoryService.updateUser).mockResolvedValue({ updated: true })

    const user = userEvent.setup()
    renderProfile()

    expect(await screen.findByRole('heading', { name: 'Lan Nguyen' })).toBeInTheDocument()
    expect(screen.getByText('lan@example.com')).toBeInTheDocument()
    expect(screen.queryByText(/Hiệu suất nhân viên|Performance analytics/)).not.toBeInTheDocument()
    const tabs = screen.getAllByRole('tab').map((tab) => tab.textContent?.trim())
    expect(tabs).toEqual([
      'Tổng quan',
      'Công việc',
      'Hiệu suất',
      'Vai trò & quyền',
      'Lịch sử hoạt động',
    ])
    await user.click(screen.getByRole('tab', { name: 'Hiệu suất' }))
    expect(await screen.findByText(/Hiệu suất nhân viên|Performance analytics/)).toBeInTheDocument()
    expect(employeeOverviewService.getPerformanceAnalytics).toHaveBeenCalledWith('member-1')
    const compareToggle = screen.getByRole('checkbox', { name: 'So sánh kỳ trước' })
    expect(compareToggle).toBeChecked()
    await user.click(screen.getByRole('button', { name: 'Tùy chỉnh' }))
    expect(screen.getByLabelText('Từ ngày')).toBeInTheDocument()
    expect(screen.getByLabelText('Đến ngày')).toBeInTheDocument()
    await user.click(compareToggle)
    expect(compareToggle).not.toBeChecked()
    await user.click(screen.getByRole('tab', { name: 'Công việc' }))
    expect(await screen.findByText('Kiểm tra đơn hàng')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Khóa tài khoản' }))

    await waitFor(() =>
      expect(inventoryService.updateUser).toHaveBeenCalledWith('member-1', { active: false }),
    )
  })
})
