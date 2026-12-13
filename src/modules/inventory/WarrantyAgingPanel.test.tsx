// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { I18nContext } from '../../i18n/context'
import { inventoryService } from '../../services/inventory'
import { WarrantyAgingPanel } from './WarrantyAgingPanel'

vi.mock('../../services/inventory', () => ({
  inventoryService: { warrantyAging: vi.fn() },
}))

afterEach(cleanup)
beforeEach(() => vi.clearAllMocks())

const item = {
  itemType: 'lot' as const,
  lotId: 'lot-old',
  serialId: null,
  serialNumber: null,
  skuId: 'sku-camera',
  sku: 'CAM-4K',
  name: 'Camera An Ninh AI 4K',
  category: 'Camera',
  subCategory: '',
  warehouseId: 'warehouse-hn',
  warehouseName: 'Kho HN',
  locationId: 'location-default',
  locationName: 'Mặc định',
  receivedAt: '2026-03-01T00:00:00.000Z',
  isEstimatedDate: false,
  warrantyMonths: 12,
  warrantyEndsAt: '2027-03-01T00:00:00.000Z',
  daysRemaining: 81,
  percentRemaining: 22,
  quantityRemaining: 3,
  totalSkuOnHand: 10,
  level: 'critical' as const,
}

function renderPanel() {
  return render(
    <I18nContext.Provider
      value={{
        locale: 'vi',
        setLocale: vi.fn(),
        t: (vi) => vi,
        label: (name) => name,
      }}
    >
      <WarrantyAgingPanel />
    </I18nContext.Provider>,
  )
}

describe('WarrantyAgingPanel', () => {
  it('keeps the alert content grouped and filters displayed rows by selected chip', async () => {
    vi.mocked(inventoryService.warrantyAging).mockResolvedValue({
      items: [item],
      summary: {
        expiredLotCount: 0,
        criticalLotCount: 1,
        warningLotCount: 0,
        expiredUnits: 0,
        criticalUnits: 3,
        warningUnits: 0,
        badgeCount: 1,
      },
    })
    const user = userEvent.setup()
    renderPanel()

    const panel = await screen.findByRole('region', { name: 'Cảnh báo bảo hành' })
    expect(panel).toHaveClass('inv-warranty-panel')
    expect(panel.querySelector('.inv-panel-head')).toContainElement(
      screen.getByRole('heading', { name: 'Hàng tồn lâu sắp hết bảo hành' }),
    )
    expect(await screen.findByText(/3 \/ 10 cái/)).toBeInTheDocument()

    const critical = screen.getByRole('button', { name: 'Khẩn cấp' })
    expect(critical).toHaveAttribute('aria-pressed', 'false')
    await user.click(critical)
    expect(critical).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByText('Camera An Ninh AI 4K')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Đã hết' }))
    await waitFor(() => expect(screen.queryByText('Camera An Ninh AI 4K')).not.toBeInTheDocument())
  })

  it('shows API errors and lets the user retry without demo fallback', async () => {
    vi.mocked(inventoryService.warrantyAging)
      .mockRejectedValueOnce(new Error('API unavailable'))
      .mockResolvedValueOnce({
        items: [item],
        summary: {
          expiredLotCount: 0,
          criticalLotCount: 1,
          warningLotCount: 0,
          expiredUnits: 0,
          criticalUnits: 3,
          warningUnits: 0,
          badgeCount: 1,
        },
      })
    const user = userEvent.setup()
    renderPanel()

    expect(await screen.findByRole('alert')).toHaveTextContent('API unavailable')
    await user.click(screen.getByRole('button', { name: 'Tải lại' }))
    expect(await screen.findByText('Camera An Ninh AI 4K')).toBeInTheDocument()
    expect(inventoryService.warrantyAging).toHaveBeenCalledTimes(2)
  })
})
