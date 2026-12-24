// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { AppAccessContext, DEMO_ACCESS } from '../../lib/access'
import { useCatalogCategoryTree } from '../../lib/useCatalogCategoryTree'
import { createDemoCatalog } from '../../services/demoCatalogStore'
import {
  UNCATEGORIZED_CATEGORY_ID,
  filterProducts,
  groupVariants,
  consultationText,
  stockLevel,
} from './domain'
import { ProductCatalogTable } from './ui/ProductCatalogTable'
import ProductsPage from './ui/ProductsPage'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})
it('lọc nhánh cha, con và tìm không dấu theo tên hoặc mã SKU', () => {
  const { products, categories } = createDemoCatalog().read(DEMO_ACCESS)
  const home = categories.find((c) => c.id === 'cat-home')!
  expect(filterProducts(products, categories, home.id, 'bo binh gom')).toEqual(
    expect.arrayContaining([expect.objectContaining({ sku: 'GD-NOR-01' })]),
  )
  const rows = filterProducts(products, categories, 'sub-camera', 'sku-dt')
  expect(rows.map((p) => p.id)).toEqual(['PROD-011'])
  expect(filterProducts(products, categories, 'cat-home', 'SKU-DT-011')).toEqual([])
  const uncategorized = {
    ...products[0],
    id: 'UNCAT-1',
    sku: 'UNCAT-SKU',
    category: '',
    subCategory: '',
  }
  expect(
    filterProducts([...products, uncategorized], categories, UNCATEGORIZED_CATEGORY_ID, '').map(
      (p) => p.id,
    ),
  ).toEqual(['UNCAT-1'])
})
it('hiển thị trạng thái rỗng trực quan thay vì để bảng trống một màu', () => {
  render(<ProductCatalogTable products={[]} showCost={false} onOpen={() => {}} />)
  expect(screen.getByRole('status', { name: 'Chưa có sản phẩm' })).toBeVisible()
  expect(screen.getByText('Hãy thêm sản phẩm đầu tiên để bắt đầu quản lý danh mục.')).toBeVisible()
})
it('gom biến thể theo productId, hiển thị tồn combo theo định mức và tồn thực của pre-order', () => {
  const store = createDemoCatalog(),
    base = store.read(DEMO_ACCESS).products[0]
  const input = {
    category: base.category,
    subCategory: base.subCategory,
    unit: 'cái',
    price: 20000,
    warrantyMonths: null,
    reorderPoint: 1,
    productId: 'FAMILY',
    sku: 'KIT',
    name: 'Combo đôi',
    fulfillmentMode: 'bundle' as const,
    components: [{ componentSkuId: base.id, quantity: 2 }],
  }
  store.saveProduct(null, input)
  store.saveProduct(null, {
    ...input,
    sku: 'PRE',
    name: 'Đặt trước',
    fulfillmentMode: 'preorder',
    components: [],
  })
  const rows = store.read(DEMO_ACCESS).products.filter((p) => p.productId === 'FAMILY')
  expect(groupVariants([...rows, base]).map((group) => group.variants.length)).toEqual([2, 1])
  render(<ProductCatalogTable products={rows} showCost={false} onOpen={() => {}} />)
  const kit = screen.getByRole('row', { name: /Combo đôi/ })
  expect(within(kit).getByText('Combo', { exact: true })).toBeVisible()
  expect(within(kit).getAllByRole('cell')[3]).toHaveTextContent(
    String(Math.floor(base.available / 2)),
  )
  expect(screen.queryByText('Pre-order')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: /2 biến thể/ }))
  const preorder = screen.getByRole('row', { name: /Đặt trước/ })
  expect(within(preorder).getByText('Pre-order')).toBeVisible()
  expect(within(preorder).getAllByRole('cell')[3]).toHaveTextContent('0')
})
function CategoryConsumer() {
  const { tree } = useCatalogCategoryTree()
  return <output aria-label="Danh mục đồng bộ">{tree.map((c) => c.name).join(', ')}</output>
}
it('F0 thấy giá vốn và có thể thêm rồi đổi tên danh mục khi màn hình khác đang mở', async () => {
  render(
    <>
      <ProductsPage />
      <CategoryConsumer />
    </>,
  )
  expect(await screen.findByRole('columnheader', { name: 'Giá vốn' })).toBeVisible()
  fireEvent.click(screen.getByRole('button', { name: 'Thêm danh mục' }))
  const dialog = within(screen.getByRole('dialog'))
  fireEvent.change(dialog.getByLabelText('Tên danh mục'), { target: { value: 'Đồ chơi QA' } })
  fireEvent.change(dialog.getByLabelText('Mã danh mục'), { target: { value: 'QA_TOYS' } })
  fireEvent.click(dialog.getByRole('button', { name: 'Lưu danh mục' }))
  fireEvent.click(await screen.findByRole('button', { name: 'Sửa Đồ chơi QA' }))
  const edit = within(screen.getByRole('dialog'))
  fireEvent.change(edit.getByLabelText('Tên danh mục'), { target: { value: 'Trò chơi QA' } })
  fireEvent.click(edit.getByRole('button', { name: 'Lưu danh mục' }))
  await screen.findByRole('button', { name: 'Sửa Trò chơi QA' })
  expect(screen.getByLabelText('Danh mục đồng bộ')).toHaveTextContent('Trò chơi QA')
  expect(screen.getByLabelText('Danh mục đồng bộ')).not.toHaveTextContent('Đồ chơi QA')
})
it('F2 tra cứu không có giá vốn, sao chép tư vấn và gửi yêu cầu nhập ở kho chạm ngưỡng', async () => {
  const access = { role: 'staff', permissions: ['inbox.read', 'purchaseRequest.create'] }
  const product = createDemoCatalog().read(access).products[0]
  const writeText = vi.fn().mockResolvedValue(undefined)
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } })
  render(
    <AppAccessContext.Provider value={access}>
      <ProductsPage />
    </AppAccessContext.Provider>,
  )
  fireEvent.click(await screen.findByRole('button', { name: product.name }))
  expect(screen.queryByRole('button', { name: 'Thêm danh mục' })).toBeNull()
  expect(screen.queryByRole('columnheader', { name: 'Giá vốn' })).toBeNull()
  expect(screen.queryByRole('button', { name: 'Thêm sản phẩm' })).toBeNull()
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Copy thông tin tư vấn' }))
  })
  expect(writeText).toHaveBeenCalledWith(consultationText(product))
  fireEvent.click(screen.getByRole('button', { name: 'Kênh bán & TikTok Shop' }))
  expect(screen.queryByRole('button', { name: 'Gán shop' })).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Tồn theo kho & Đề xuất nhập' }))
  const requests = await screen.findAllByRole('button', { name: 'Gửi yêu cầu nhập thêm hàng' })
  fireEvent.click(requests[0])
  expect(await screen.findByText(/Đã gửi yêu cầu DEMO-/)).toBeVisible()
})

it('lọc tồn kho, tìm kiếm và xóa bộ lọc khi không có kết quả', async () => {
  render(<ProductsPage />)
  const search = await screen.findByRole('searchbox', { name: 'Tìm sản phẩm' })
  await screen.findByRole('columnheader', { name: 'Giá bán' })
  const sort = screen.getByRole('combobox', { name: 'Sắp xếp' })
  fireEvent.change(sort, { target: { value: 'name' } })
  expect(sort).toHaveValue('name')
  fireEvent.click(screen.getByRole('button', { name: /^Hết hàng/ }))
  fireEvent.change(search, { target: { value: 'unknown-qa-900000' } })
  expect(screen.getByText('Không có sản phẩm phù hợp')).toBeVisible()
  fireEvent.click(screen.getByRole('button', { name: 'Xóa bộ lọc' }))
  expect(search).toHaveValue('')
  expect(screen.getByRole('button', { name: /^Tất cả \d/ })).toHaveAttribute('aria-pressed', 'true')
  expect(screen.getAllByRole('row').length).toBeGreaterThan(1)
})

it('tách rõ hết hàng, chạm ngưỡng và đủ hàng', () => {
  expect([-1, 0, 1, 5, 6].map((available) => stockLevel({ available, reorderPoint: 5 }))).toEqual([
    'out',
    'out',
    'low',
    'low',
    'ready',
  ])
})
it('kết hợp loại hình với tìm kiếm, xóa lọc cả khi đang có kết quả', async () => {
  render(<ProductsPage />)
  await screen.findByRole('columnheader', { name: 'Giá bán' })
  const filter = screen.getByRole('combobox', { name: 'Lọc loại hình' })
  const search = screen.getByRole('searchbox')
  const product = createDemoCatalog().read(DEMO_ACCESS).products[0]
  fireEvent.change(filter, { target: { value: product.fulfillmentMode } })
  fireEvent.change(search, { target: { value: product.sku } })
  expect(screen.getByRole('button', { name: product.name })).toBeVisible()
  fireEvent.change(filter, {
    target: { value: product.fulfillmentMode === 'gift' ? 'stocked' : 'gift' },
  })
  expect(screen.getByRole('status', { name: 'Không có kết quả' })).toBeVisible()
  fireEvent.change(filter, { target: { value: product.fulfillmentMode } })
  fireEvent.click(screen.getByRole('button', { name: 'Xóa bộ lọc' }))
  expect(search).toHaveValue('')
  expect(filter).toHaveValue('')
})
