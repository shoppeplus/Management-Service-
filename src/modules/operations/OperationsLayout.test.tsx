// @vitest-environment jsdom

import '@testing-library/jest-dom/vitest'
import type { ReactNode } from 'react'
import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { I18nContext } from '../../i18n/context'
import { AppAccessContext } from '../../lib/access'
import OperationsLayout from './OperationsLayout'

afterEach(cleanup)

vi.mock('./OperationsProvider', () => ({
  default: ({ children, teamScope }: { children: ReactNode; teamScope?: boolean }) => (
    <div data-testid="operations-provider" data-team-scope={String(teamScope)}>
      {children}
    </div>
  ),
}))

describe('OperationsLayout', () => {
  it('renders Leader Plans without loading unrelated inbox data', () => {
    render(
      <MemoryRouter initialEntries={['/leader-plans']}>
        <I18nContext.Provider
          value={{
            locale: 'en',
            setLocale: vi.fn(),
            t: (_vi, en) => en,
            label: (name) => name,
          }}
        >
          <AppAccessContext.Provider
            value={{ role: 'manager', permissions: ['operations.read', 'jobs.read'] }}
          >
            <Routes>
              <Route element={<OperationsLayout />}>
                <Route path="/leader-plans" element={<p>Leader Plans content</p>} />
              </Route>
            </Routes>
          </AppAccessContext.Provider>
        </I18nContext.Provider>
      </MemoryRouter>,
    )

    expect(screen.getByText('Leader Plans content')).toBeInTheDocument()
    const topbar = screen.getByRole('banner')
    expect(topbar.querySelector('.ops-brand a')).toHaveAccessibleName('Ommi-X')
    expect(topbar.querySelector('.ops-brand img')).toHaveAttribute('src', '/ommi-x-mark.png')
    expect(screen.queryByTestId('operations-provider')).not.toBeInTheDocument()
  })

  it.each([
    ['/dashboard', 'Dashboard content'],
    ['/reports', 'Reports content'],
  ])('loads %s with the Leader team-scoped snapshot', (path, content) => {
    render(
      <MemoryRouter initialEntries={[path]}>
        <I18nContext.Provider
          value={{
            locale: 'en',
            setLocale: vi.fn(),
            t: (_vi, en) => en,
            label: (name) => name,
          }}
        >
          <AppAccessContext.Provider
            value={{
              role: 'manager',
              permissions: ['operations.read', 'accounting.read'],
            }}
          >
            <Routes>
              <Route element={<OperationsLayout />}>
                <Route path="/dashboard" element={<p>Dashboard content</p>} />
                <Route path="/reports" element={<p>Reports content</p>} />
              </Route>
            </Routes>
          </AppAccessContext.Provider>
        </I18nContext.Provider>
      </MemoryRouter>,
    )

    expect(screen.getByText(content)).toBeInTheDocument()
    expect(screen.getByTestId('operations-provider')).toHaveAttribute('data-team-scope', 'true')
  })
})
