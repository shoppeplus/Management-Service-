// @vitest-environment jsdom

import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import I18nProvider from '../i18n/I18nProvider'
import { productCategoryTreeFromProducts } from '../lib/productCategories'
import { InboxCategoryDrawer } from './InboxCategoryDrawer'

function renderDrawer(
  categoryTree: ReturnType<typeof productCategoryTreeFromProducts>,
  catalogError = '',
) {
  return render(
    <MemoryRouter initialEntries={['/inbox']}>
      <I18nProvider>
        <InboxCategoryDrawer
          isOpen
          conversations={[]}
          selectedCategory="all"
          onSelectCategory={vi.fn()}
          onClose={vi.fn()}
          categoryTree={categoryTree}
          catalogLoading={false}
          catalogError={catalogError}
        />
      </I18nProvider>
    </MemoryRouter>,
  )
}

describe('Inbox category catalog', () => {
  it('renders categories from the Live catalog instead of bundled Demo categories', () => {
    const categoryTree = productCategoryTreeFromProducts([
      {
        id: 'live-product',
        sku: 'LIVE-001',
        name: 'Sản phẩm thật',
        price: 250000,
        stock: 7,
        category: 'Thực phẩm',
      },
    ])

    renderDrawer(categoryTree)

    expect(screen.getByText('Thực phẩm')).toBeTruthy()
    expect(screen.queryByText('Điện tử')).toBeNull()
  })

  it('shows Live catalog errors without substituting Demo categories', () => {
    renderDrawer([], 'API unavailable')

    expect(screen.getByRole('alert').textContent).toContain('API unavailable')
    expect(screen.queryByText('Điện tử')).toBeNull()
  })
})
