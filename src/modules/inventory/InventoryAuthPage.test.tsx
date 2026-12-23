// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Navigate, Route, Routes } from 'react-router-dom'
import InventoryAuthPage from './InventoryAuthPage'
import { inventoryService, InventoryApiError } from './service'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

function openLogin(from?: string) {
  render(
    <MemoryRouter initialEntries={[from ? '/expired' : '/login']}>
      <Routes>
        <Route path="/expired" element={<Navigate to="/login" replace state={{ from }} />} />
        <Route path="/login" element={<InventoryAuthPage />} />
        <Route path="/dashboard" element={<div>Dashboard</div>} />
        <Route path="/customers" element={<div>Customers</div>} />
      </Routes>
    </MemoryRouter>,
  )
}

const session = {
  actor: { userId: 'a', tenantId: 't', role: 'owner' },
  user: { id: 'a', name: 'QA', email: null, role: 'owner' },
  tenant: { id: 't', name: 'QA' },
  permissions: [],
}

it('requires explicit retry when a protected route redirected a still valid session', async () => {
  const check = vi.spyOn(inventoryService, 'checkSession').mockResolvedValue(session)
  openLogin('/customers')
  const retry = await screen.findByRole('button', { name: 'Thử lại' })
  expect(screen.queryByText('Customers')).toBeNull()
  expect(check).toHaveBeenCalledTimes(1)
  await userEvent.click(retry)
  expect(await screen.findByText('Customers')).toBeTruthy()
})

it('keeps direct login navigation for a valid session', async () => {
  vi.spyOn(inventoryService, 'checkSession').mockResolvedValue(session)
  openLogin()
  expect(await screen.findByText('Dashboard')).toBeTruthy()
})

it('offers login for an expired session and returns after authentication', async () => {
  vi.spyOn(inventoryService, 'checkSession').mockRejectedValue(
    new InventoryApiError(401, 'EXPIRED', 'Expired'),
  )
  vi.spyOn(inventoryService, 'login').mockResolvedValue(undefined)
  openLogin('/customers')
  await userEvent.type(await screen.findByLabelText('Email'), 'qa@example.test')
  await userEvent.type(screen.getByLabelText('Mật khẩu'), 'Example12345!')
  await userEvent.click(screen.getByRole('button', { name: 'Đăng nhập' }))
  expect(await screen.findByText('Customers')).toBeTruthy()
})
