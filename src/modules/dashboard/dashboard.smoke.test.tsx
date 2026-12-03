// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import App from '../../App'

const ALL_ROUTES = [
  '/dashboard',
  '/inbox',
  '/customers',
  '/care',
  '/orders',
  '/logistics',
  '/inventory',
  '/products',
  '/market-intelligence',
  '/reports',
  '/accounting',
  '/team-jobs',
  '/admin',
  '/admin/sales',
  '/admin/care',
  '/admin/work',
]

describe('All application routes smoke render', () => {
  beforeEach(() => {
    Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', {
      configurable: true,
      value: vi.fn(),
    })
  })

  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
  })

  it.each(ALL_ROUTES)('renders %s without crashing', async (path) => {
    render(
      <MemoryRouter initialEntries={[path]}>
        <App />
      </MemoryRouter>,
    )
    expect(
      await screen.findByRole('heading', { level: 1 }, { timeout: 10000 }),
    ).toBeInTheDocument()
  })
})
