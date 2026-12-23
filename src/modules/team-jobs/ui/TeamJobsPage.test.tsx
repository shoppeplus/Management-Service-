// @vitest-environment jsdom
import { expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import TeamJobsPage from './TeamJobsPage'

it('explains live-only team actions without requesting assignments in demo', () => {
  const fetchMock = vi.fn()
  vi.stubGlobal('fetch', fetchMock)
  try {
    render(
      <MemoryRouter>
        <TeamJobsPage />
      </MemoryRouter>,
    )
    expect(screen.getByText(/yêu cầu kết nối Live API Mode/)).toBeTruthy()
    expect(screen.getByRole('link', { name: /Trang đăng nhập/ }).getAttribute('href')).toBe(
      '/login',
    )
    expect(fetchMock).not.toHaveBeenCalled()
  } finally {
    vi.unstubAllGlobals()
  }
})
