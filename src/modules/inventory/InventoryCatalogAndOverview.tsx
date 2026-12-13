import {
  AlertTriangle,
  ArrowDownToLine,
  ArrowUpFromLine,
  Boxes,
  Search,
  Warehouse,
  Wallet,
} from 'lucide-react'
import { Metrics } from '../../components/OperationsUI'
import { money } from '../../lib/operationDomain'
import type { useInventoryDerived } from './useInventoryDerived'
import type { useInventoryPageController } from './useInventoryPageController'
import { WarrantyAgingPanel } from './WarrantyAgingPanel'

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
  const { skus, balances, lowSkus, inPeriod } = derived
  if (!data) return null
  const showValues =
    typeof data.metrics.totalInventoryValue === 'number' ||
    balances.some((row) => row.inventoryValue !== undefined)
  return (
    <>
      <WarrantyAgingPanel />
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
            {[...new Set(data.skus.map((sku) => sku.category).filter(Boolean))].map((category) => (
              <option key={category} value={category}>
                {category}
              </option>
            ))}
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
      <p className="inv-note">
        {t(
          'Tồn kho là số hiện tại. Khoảng ngày lọc chứng từ và sổ biến động theo UTC; không thay đổi số dư hiện tại.',
          'Stock shows current balances. Date filters apply to documents and ledger in UTC; current balances remain current.',
        )}
      </p>
      <Metrics
        items={[
          { label: t('SKU đang quản lý', 'Managed SKUs'), value: skus.length, icon: Boxes },
          {
            label: t('Tồn thực tế', 'On hand'),
            value: balances.reduce((total, balance) => total + balance.onHand, 0).toLocaleString(),
            icon: Warehouse,
          },
          {
            label: t('Giá trị tồn (giá vốn)', 'Inventory value (cost)'),
            value: money(
              showValues
                ? balances.reduce((total, balance) => total + (balance.inventoryValue ?? 0), 0)
                : undefined,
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
        ]}
      />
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
            {showValues
              ? money(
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
                )
              : '—'}
          </strong>
        </span>
        <span>
          <ArrowUpFromLine size={14} />
          {t('Giá trị xuất trong kỳ', 'Issue value in period')}:{' '}
          <strong>
            {showValues
              ? money(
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
                )
              : '—'}
          </strong>
        </span>
      </div>
    </>
  )
}
