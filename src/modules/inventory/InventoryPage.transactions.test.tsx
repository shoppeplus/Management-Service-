// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import InventoryPage from './InventoryPage'
import {
  InventoryApiError,
  cleanupInventoryPage,
  inventoryService,
  render,
  resetInventoryMocks,
  screen,
  snapshot,
  userEvent,
  waitFor,
  within,
} from '../../test-utils/InventoryPage.testing'

vi.mock('./service', async (importOriginal) => {
  const original = await importOriginal<typeof import('./service')>()
  return {
    ...original,
    workspaceService: { load: vi.fn(), command: vi.fn() },
    inventoryService: {
      checkSession: vi.fn(),
      login: vi.fn(),
      register: vi.fn(),
      logout: vi.fn(),
      warrantyAging: vi.fn(),
    },
  }
})

beforeEach(resetInventoryMocks)
afterEach(cleanupInventoryPage)

describe('Inventory workspace', () => {
  it('keeps the document form and error visible when posting the draft fails', async () => {
    const user = userEvent.setup()
    vi.mocked(inventoryService.command).mockRejectedValue(
      new InventoryApiError(409, 'INSUFFICIENT_STOCK', 'Không đủ tồn'),
    )
    render(<InventoryPage />)
    await screen.findByText('Công ty A')
    await user.selectOptions(screen.getByRole('combobox', { name: 'Trang kho' }), 'documents')
    await user.click(screen.getByRole('button', { name: 'Tạo phiếu kho' }))
    const dialog = within(screen.getByRole('dialog', { name: 'Tạo chứng từ kho' }))
    await user.selectOptions(dialog.getByRole('combobox', { name: 'Loại chứng từ' }), 'issue')
    await user.selectOptions(dialog.getByRole('combobox', { name: 'SKU 1' }), 'sku-a')
    await user.click(dialog.getByRole('button', { name: 'Tạo phiếu nháp' }))
    expect(await dialog.findByRole('alert')).toHaveTextContent('Không đủ tồn')
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(
      screen.queryByText('Máy chủ đã xác nhận thao tác và lưu nhật ký.'),
    ).not.toBeInTheDocument()
  })

  it('hides mutations from viewers and filters Vietnamese search without accents', async () => {
    const value = snapshot()
    value.permissions = []
    value.actor.role = 'viewer'
    vi.mocked(inventoryService.load).mockResolvedValue(value)
    const user = userEvent.setup()
    render(<InventoryPage />)
    await screen.findByText('Công ty A')
    expect(screen.queryByRole('button', { name: 'Tạo phiếu kho' })).not.toBeInTheDocument()
    await user.selectOptions(screen.getByRole('combobox', { name: 'Trang kho' }), 'stock')
    await user.type(screen.getByRole('textbox', { name: 'Tìm tên hàng hoặc SKU' }), 'cong tac')
    expect(screen.getByText('Công tắc')).toBeInTheDocument()
    await user.clear(screen.getByRole('textbox', { name: 'Tìm tên hàng hoặc SKU' }))
    await user.type(screen.getByRole('textbox', { name: 'Tìm tên hàng hoặc SKU' }), 'khong co')
    expect(screen.getByText('Chưa có dữ liệu phù hợp.')).toBeInTheDocument()
  })

  it('updates an existing warehouse through the permissioned command API', async () => {
    const value = snapshot()
    value.permissions.push('warehouse.update')
    vi.mocked(inventoryService.load).mockResolvedValue(value)
    const user = userEvent.setup()
    render(<InventoryPage />)
    await screen.findByText('Công ty A')
    await user.selectOptions(screen.getByRole('combobox', { name: 'Trang kho' }), 'settings')
    await user.click(screen.getByRole('button', { name: 'Sửa kho' }))
    const dialog = within(screen.getByRole('dialog', { name: 'Chỉnh sửa kho' }))
    expect(dialog.getByRole('textbox', { name: 'Tên kho *' })).toHaveValue('Kho Hà Nội')
    await user.clear(dialog.getByRole('textbox', { name: 'Tên kho *' }))
    await user.type(dialog.getByRole('textbox', { name: 'Tên kho *' }), 'Kho miền Bắc')
    await user.click(dialog.getByRole('button', { name: 'Lưu' }))
    await waitFor(() =>
      expect(inventoryService.command).toHaveBeenCalledWith(
        'warehouse.update',
        expect.objectContaining({ id: 'warehouse-a', name: 'Kho miền Bắc', active: true }),
      ),
    )
  })

  it('edits supplier and SKU records only when the corresponding server permission is present', async () => {
    const value = snapshot()
    value.permissions.push('supplier.update', 'sku.update')
    value.suppliers.push({
      id: 'supplier-a',
      code: 'LUMI',
      name: 'Lumi',
      phone: '0900',
      email: 'ops@example.com',
      address: 'HN',
      active: true,
    })
    vi.mocked(inventoryService.load).mockResolvedValue(value)
    vi.mocked(inventoryService.command).mockResolvedValue(value)
    const user = userEvent.setup()
    render(<InventoryPage />)
    await screen.findByText('Công ty A')
    await user.selectOptions(screen.getByRole('combobox', { name: 'Trang kho' }), 'settings')
    await user.click(screen.getByRole('button', { name: 'Sửa SKU' }))
    const skuDialog = within(screen.getByRole('dialog', { name: 'Chỉnh sửa sản phẩm' }))
    expect(skuDialog.getByRole('spinbutton', { name: 'Mức tồn tối thiểu *' })).toHaveValue(2)
    await user.clear(skuDialog.getByRole('spinbutton', { name: 'Mức tồn tối thiểu *' }))
    await user.type(skuDialog.getByRole('spinbutton', { name: 'Mức tồn tối thiểu *' }), '4')
    await user.click(skuDialog.getByRole('button', { name: 'Lưu thay đổi' }))
    await waitFor(() =>
      expect(inventoryService.command).toHaveBeenCalledWith(
        'sku.update',
        expect.objectContaining({
          id: 'sku-a',
          reorderPoint: 4,
          active: true,
          serialTracked: false,
        }),
      ),
    )
    await user.click(screen.getByRole('button', { name: 'Sửa nhà cung cấp' }))
    const supplierDialog = within(screen.getByRole('dialog', { name: 'Chỉnh sửa nhà cung cấp' }))
    await user.clear(supplierDialog.getByRole('textbox', { name: 'Tên nhà cung cấp *' }))
    await user.type(
      supplierDialog.getByRole('textbox', { name: 'Tên nhà cung cấp *' }),
      'Lumi Việt Nam',
    )
    await user.click(supplierDialog.getByRole('button', { name: 'Lưu' }))
    await waitFor(() =>
      expect(inventoryService.command).toHaveBeenCalledWith(
        'supplier.update',
        expect.objectContaining({ id: 'supplier-a', name: 'Lumi Việt Nam', active: true }),
      ),
    )
  })

  it('updates tenant inventory configuration and disables inventory actions when the module is off', async () => {
    const data = snapshot()
    data.permissions.push('config.update')
    vi.mocked(inventoryService.load).mockResolvedValue(data)
    vi.mocked(inventoryService.command).mockImplementation(async (action, input) => ({
      ...data,
      tenant: {
        ...data.tenant,
        config: action === 'config.update' ? (input.config as Record<string, unknown>) : {},
      },
    }))
    const user = userEvent.setup()
    render(<InventoryPage />)
    await screen.findByText('Công ty A')
    await user.selectOptions(screen.getByRole('combobox', { name: 'Trang kho' }), 'settings')
    await user.click(screen.getByRole('button', { name: 'Chỉnh cấu hình kho' }))
    const dialog = within(screen.getByRole('dialog', { name: 'Cấu hình phân hệ kho' }))
    await user.click(dialog.getByRole('checkbox', { name: 'Bật phân hệ quản lý kho' }))
    await user.clear(
      dialog.getByRole('spinbutton', {
        name: 'Số ngày không biến động để cảnh báo hàng tồn lâu *',
      }),
    )
    await user.type(
      dialog.getByRole('spinbutton', {
        name: 'Số ngày không biến động để cảnh báo hàng tồn lâu *',
      }),
      '120',
    )
    await user.click(dialog.getByRole('button', { name: 'Lưu' }))
    await waitFor(() =>
      expect(inventoryService.command).toHaveBeenCalledWith('config.update', {
        config: { inventoryEnabled: false, multiWarehouseEnabled: true, staleDays: 120 },
      }),
    )
    expect(screen.getByRole('button', { name: 'Tạo kho' })).toBeDisabled()
    await user.selectOptions(screen.getByRole('combobox', { name: 'Trang kho' }), 'documents')
    expect(screen.getByRole('button', { name: 'Tạo phiếu kho' })).toBeDisabled()
  })
})
