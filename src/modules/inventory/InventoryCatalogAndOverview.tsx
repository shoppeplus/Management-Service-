import {
  AlertTriangle,
  ArrowDownToLine,
  ArrowUpFromLine,
  Boxes,
  ClipboardList,
  Plus,
  Search,
  Warehouse,
  Wallet,
} from 'lucide-react'
import { Metrics } from '../../components/OperationsUI'
import { money } from '../../lib/operationDomain'
import { Panel, Table } from './ui/InventoryPrimitives'
import type { useInventoryDerived } from './useInventoryDerived'
import type { useInventoryPageController } from './useInventoryPageController'

type Controller = ReturnType<typeof useInventoryPageController>
type Derived = ReturnType<typeof useInventoryDerived>

export function InventoryOverview({
  controller,
  derived,
}: {
  controller: Controller
  derived: Derived
}) {
  const {
    catalogOnly,
    data,
    t,
    locale,
    busy,
    loading,
    warehouseFilter,
    setWarehouseFilter,
    categoryFilter,
    setCategoryFilter,
    search,
    setSearch,
    from,
    setFrom,
    to,
    setTo,
  } = controller
  const { skus, balances, availableBySku, lowSkus, inPeriod } = derived
  if (!data) return null
  return (
    <>
      {!catalogOnly && (
        <fieldset className="inv-filters" disabled={busy || loading}>
          <label className="inv-search">
            <Search size={16} />
            <input
              aria-label={t('Tìm tên hàng hoặc SKU', 'Search item or SKU')}
              placeholder={t('Tìm tên hàng hoặc SKU…', 'Search item or SKU…')}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>
          <label>
            <span>{t('Kho', 'Warehouse')}</span>
            <select
              value={warehouseFilter}
              onChange={(event) => setWarehouseFilter(event.target.value)}
            >
              <option value="">{t('Tất cả kho', 'All warehouses')}</option>
              {data.warehouses.map((warehouse) => (
                <option key={warehouse.id} value={warehouse.id}>
                  {warehouse.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>{t('Nhóm hàng', 'Category')}</span>
            <select
              value={categoryFilter}
              onChange={(event) => setCategoryFilter(event.target.value)}
            >
              <option value="">{t('Tất cả nhóm', 'All categories')}</option>
              {[...new Set(data.skus.map((sku) => sku.category).filter(Boolean))].map(
                (category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ),
              )}
            </select>
          </label>
          <label>
            <span>{t('Từ ngày (UTC)', 'From date (UTC)')}</span>
            <input
              type="date"
              value={from}
              max={to || undefined}
              onChange={(event) => setFrom(event.target.value)}
            />
          </label>
          <label>
            <span>{t('Đến ngày (UTC)', 'To date (UTC)')}</span>
            <input
              type="date"
              value={to}
              min={from || undefined}
              onChange={(event) => setTo(event.target.value)}
            />
          </label>
        </fieldset>
      )}
      <p className="inv-note">
        {t(
          'Tồn kho là số hiện tại. Khoảng ngày lọc chứng từ và sổ biến động theo UTC; không thay đổi số dư hiện tại.',
          'Stock shows current balances. Date filters apply to documents and ledger in UTC; current balances remain current.',
        )}
      </p>
      <Metrics
        items={
          catalogOnly
            ? [
                { label: t('Sản phẩm', 'Products'), value: skus.length, icon: Boxes },
                {
                  label: t('Có thể bán', 'Available to sell'),
                  value: [...availableBySku.values()]
                    .reduce((total, quantity) => total + quantity, 0)
                    .toLocaleString(),
                  icon: Warehouse,
                },
                {
                  label: t('Nhóm hàng', 'Categories'),
                  value: new Set(skus.map((sku) => sku.category).filter(Boolean)).size,
                  icon: ClipboardList,
                },
                {
                  label: t('Sắp hết hàng', 'Low stock'),
                  value: lowSkus.length,
                  icon: AlertTriangle,
                  color: 'amber',
                },
              ]
            : [
                { label: t('SKU đang quản lý', 'Managed SKUs'), value: skus.length, icon: Boxes },
                {
                  label: t('Tồn thực tế', 'On hand'),
                  value: balances
                    .reduce((total, balance) => total + balance.onHand, 0)
                    .toLocaleString(),
                  icon: Warehouse,
                },
                {
                  label: t('Giá trị tồn (giá vốn)', 'Inventory value (cost)'),
                  value: money(
                    balances.reduce((total, balance) => total + balance.inventoryValue, 0),
                    locale,
                  ),
                  icon: Wallet,
                },
                {
                  label: t('SKU chạm ngưỡng nhập', 'SKUs at reorder point'),
                  value: lowSkus.length,
                  hint: t('Theo mức tối thiểu từng SKU', 'Based on each SKU threshold'),
                  icon: AlertTriangle,
                  color: 'amber',
                },
              ]
        }
      />
      {!catalogOnly && (
        <div className="inv-summary">
          <span>
            {t('Khả dụng', 'Available')}:{' '}
            <strong>{balances.reduce((total, balance) => total + balance.available, 0)}</strong>
          </span>
          <span>
            {t('Đã giữ chỗ', 'Reserved')}:{' '}
            <strong>{balances.reduce((total, balance) => total + balance.reserved, 0)}</strong>
          </span>
          <span>
            {t('Hàng lỗi / bảo hành', 'Damaged / warranty')}:{' '}
            <strong>
              {balances.reduce(
                (total, balance) => total + (balance.damaged ?? 0) + (balance.warranty ?? 0),
                0,
              )}
            </strong>
          </span>
          <span>
            <ArrowDownToLine size={14} />
            {t('Giá trị nhập trong kỳ', 'Receipt value in period')}:{' '}
            <strong>
              {money(
                data.documents
                  .filter(
                    (document) =>
                      document.type === 'receipt' &&
                      document.status === 'posted' &&
                      document.postedAt &&
                      inPeriod(document.postedAt) &&
                      (!warehouseFilter || document.warehouseId === warehouseFilter),
                  )
                  .flatMap((document) => document.lines)
                  .filter((line) => derived.skuIds.has(line.skuId))
                  .reduce((total, line) => total + (line.inventoryValue ?? 0), 0),
                locale,
              )}
            </strong>
          </span>
          <span>
            <ArrowUpFromLine size={14} />
            {t('Giá trị xuất trong kỳ', 'Issue value in period')}:{' '}
            <strong>
              {money(
                Math.abs(
                  data.documents
                    .filter(
                      (document) =>
                        document.type === 'issue' &&
                        document.status === 'posted' &&
                        document.postedAt &&
                        inPeriod(document.postedAt) &&
                        (!warehouseFilter || document.warehouseId === warehouseFilter),
                    )
                    .flatMap((document) => document.lines)
                    .filter((line) => derived.skuIds.has(line.skuId))
                    .reduce((total, line) => total + (line.inventoryValue ?? 0), 0),
                ),
                locale,
              )}
            </strong>
          </span>
        </div>
      )}
    </>
  )
}

export function InventoryCatalogPanel({
  controller,
  derived,
}: {
  controller: Controller
  derived: Derived
}) {
  const {
    data,
    t,
    locale,
    busy,
    loading,
    inventoryEnabled,
    setProductImportOpen,
    setEditRecord,
    setForm,
  } = controller
  const { skus, availableBySku, lowSkus, empty } = derived
  const can = (action: string) => Boolean(data?.permissions.includes(action))
  const actionButton = (kind: Parameters<typeof setForm>[0], action: string, label: string) =>
    can(action) && (
      <button
        className="button button-secondary"
        disabled={busy || loading || !inventoryEnabled}
        onClick={() => setForm(kind)}
      >
        <Plus size={14} />
        {label}
      </button>
    )
  if (!data) return null
  return (
    <Panel
      title={t('Danh mục sản phẩm', 'Product catalog')}
      action={
        <div className="inv-actions">
          {can('sku.import') && (
            <button
              className="button button-secondary"
              disabled={busy || loading || !inventoryEnabled}
              onClick={() => setProductImportOpen(true)}
            >
              {t('Nhập từ Excel', 'Import from Excel')}
            </button>
          )}
          {actionButton('sku', 'sku.create', t('Thêm sản phẩm', 'Add product'))}
        </div>
      }
    >
      <Table
        columns={[
          t('Sản phẩm', 'Product'),
          'SKU',
          t('Nhóm hàng', 'Category'),
          t('Có thể bán', 'Available'),
          t('Giá bán', 'Selling price'),
          t('Trạng thái', 'Status'),
          t('Thao tác', 'Actions'),
        ]}
        empty={!skus.length ? empty : undefined}
      >
        {skus.map((sku) => (
          <tr key={sku.id}>
            <td>
              <strong>{sku.name}</strong>
              <small>{sku.unit}</small>
            </td>
            <td>{sku.sku}</td>
            <td>{sku.category || '—'}</td>
            <td>
              <strong className={lowSkus.includes(sku) ? 'inv-warning-text' : ''}>
                {availableBySku.get(sku.id) ?? 0}
              </strong>
            </td>
            <td>
              {sku.priceKnown && sku.price !== undefined
                ? money(sku.price, locale)
                : t('Chưa thiết lập', 'Not set')}
            </td>
            <td>
              <span className={`inv-tag ${sku.active ? 'inv-tag-posted' : 'inv-tag-cancelled'}`}>
                {sku.active ? t('Đang kinh doanh', 'Active') : t('Ngừng kinh doanh', 'Inactive')}
              </span>
            </td>
            <td>
              {can('sku.update') && (
                <button
                  className="button button-secondary"
                  disabled={busy || loading || !inventoryEnabled}
                  onClick={() => setEditRecord({ kind: 'sku', id: sku.id })}
                >
                  {t('Sửa', 'Edit')}
                </button>
              )}
            </td>
          </tr>
        ))}
      </Table>
    </Panel>
  )
}
