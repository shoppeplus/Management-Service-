// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AppAccessContext } from '../../lib/access'
import { I18nContext } from '../../i18n/context'
import { ImportApprovalQueue } from './ImportApprovalQueue'
import { getImportBatch, listImportBatches } from './api'
import type { ImportBatch, ImportBatchListItem } from './types'

vi.mock('./api', () => ({
  approveImportBatch: vi.fn(),
  getImportBatch: vi.fn(),
  listImportBatches: vi.fn(),
  rejectImportBatch: vi.fn(),
}))

const batch: ImportBatchListItem = {
  id: 'batch-1',
  warehouseId: 'warehouse-1',
  fileName: 'Ommi-X-mau-import-kho.xlsx',
  importMode: 'opening_stock',
  status: 'pending_review',
  totalRows: 1,
  warningRows: 0,
  note: '',
  createdBy: 'owner-1',
  reviewedBy: null,
  createdAt: '2026-12-09T10:00:00.000Z',
  reviewedAt: null,
}

const detail: ImportBatch = {
  ...batch,
  validRows: 1,
  rejectionReason: '',
  resultSummary: {},
  rows: [
    {
      rowNumber: 2,
      sku: 'SKU-1',
      payload: { name: 'Sản phẩm demo' },
      severity: 'valid',
      warnings: [],
    },
  ],
}

beforeEach(() => {
  vi.mocked(listImportBatches).mockResolvedValue([batch])
  vi.mocked(getImportBatch).mockResolvedValue(detail)
})

afterEach(() => {
  cleanup()
  vi.resetAllMocks()
})

describe('ImportApprovalQueue', () => {
  it('closes an expanded batch when its header is clicked again', async () => {
    const user = userEvent.setup()
    render(
      <I18nContext.Provider
        value={{ locale: 'vi', setLocale: vi.fn(), t: (vi) => vi, label: (name) => name }}
      >
        <AppAccessContext.Provider value={{ role: 'admin', permissions: [] }}>
          <ImportApprovalQueue />
        </AppAccessContext.Provider>
      </I18nContext.Provider>,
    )

    const toggle = await screen.findByRole('button', { name: /Ommi-X-mau-import-kho\.xlsx/ })
    await user.click(toggle)
    expect(await screen.findByRole('table')).toBeInTheDocument()
    expect(toggle).toHaveAttribute('aria-expanded', 'true')
    expect(screen.queryByRole('button', { name: 'Phê duyệt và ghi sổ' })).not.toBeInTheDocument()

    await user.click(toggle)

    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    expect(getImportBatch).toHaveBeenCalledTimes(1)
  })
})
