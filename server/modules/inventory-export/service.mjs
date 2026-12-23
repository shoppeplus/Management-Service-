import { randomUUID } from 'node:crypto'
import { DomainError } from '../../database.mjs'
import { createAsyncDatabase } from '../../lib/async-database.mjs'
import { canViewInventoryCost } from '../../lib/product-visibility.mjs'
import { buildExportDatasets } from './datasets.mjs'
import { datasetKeys, parseExportQuery } from './schema.mjs'

const MAX_ROWS = 10000
const PREVIEW_ROWS = 10
const costFields = new Set([
  'cost',
  'unitCost',
  'averageCost',
  'inventoryValue',
  'totalInventoryValue',
  'staleInventoryValue',
  'inTransitValue',
  'valueChange',
  'valueAfter',
  'receiptValue',
  'issueValue',
  'unitValue',
])
const fail = (status, code, message) => {
  throw new DomainError(status, code, message)
}
const stripCosts = (value) => {
  if (Array.isArray(value)) return value.map(stripCosts)
  if (!value || typeof value !== 'object') return value
  return Object.fromEntries(
    Object.entries(value)
      .filter(([key]) => !costFields.has(key))
      .map(([key, item]) => [key, stripCosts(item)]),
  )
}
const normalize = (value) =>
  String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .trim()
const matchesSku = (sku, filters) =>
  (!filters.category ||
    normalize(sku.category).includes(normalize(filters.category)) ||
    normalize(sku.subCategory).includes(normalize(filters.category))) &&
  (!filters.search ||
    normalize([sku.sku, sku.name, sku.category, sku.subCategory].join(' ')).includes(
      normalize(filters.search),
    ))
const canReadDataset = (permissions, dataset) => {
  if (['stock_balances', 'sku_catalog'].includes(dataset)) return true
  const allowedPermissions = {
    stock_documents: ['document.', 'accounting.read'],
    ledger: ['document.', 'accounting.read'],
    purchase_orders: ['purchaseOrder.', 'accounting.read'],
    counts_and_reservations: ['count.', 'reservation.', 'accounting.read'],
    serials_and_warranties: ['warranty.', 'accounting.read'],
  }
  return permissions.some((permission) =>
    allowedPermissions[dataset].some((prefix) =>
      prefix.endsWith('.') ? permission.startsWith(prefix) : permission === prefix,
    ),
  )
}
const exportDataset = (data, previewOnly) => {
  const rows = Array.isArray(data) ? data : data.rows
  const totalRows = Array.isArray(data) ? rows.length : data.totalRows
  return {
    rows: rows.slice(0, Math.min(MAX_ROWS, previewOnly ? PREVIEW_ROWS : MAX_ROWS)),
    totalRows,
    truncated: totalRows > MAX_ROWS,
  }
}

export function createInventoryExportService(db, inventory) {
  const asyncDb = createAsyncDatabase(db)
  return {
    async query(actor, input) {
      const payload = parseExportQuery(input)
      const snapshot = await inventory.snapshot(actor)
      if (
        payload.filters.warehouseId &&
        !snapshot.warehouses.some((row) => row.id === payload.filters.warehouseId)
      )
        fail(404, 'WAREHOUSE_NOT_FOUND', 'Kho không tồn tại trong doanh nghiệp.')
      if (
        payload.datasets.some(
          (dataset) =>
            !datasetKeys.includes(dataset) || !canReadDataset(snapshot.permissions, dataset),
        )
      )
        fail(403, 'FORBIDDEN', 'Bạn không có quyền xuất một hoặc nhiều bảng đã chọn.')
      const filters = payload.filters
      const warehouseBalances = snapshot.balances.filter(
        (row) => !filters.warehouseId || row.warehouseId === filters.warehouseId,
      )
      const totals = new Map()
      for (const row of warehouseBalances) {
        const total = totals.get(row.skuId) ?? { available: 0, stale: false }
        total.available += row.available
        total.stale ||= Boolean(row.stale)
        totals.set(row.skuId, total)
      }
      const matchingSkus = snapshot.skus.filter(
        (sku) =>
          matchesSku(sku, filters) &&
          (filters.lowOrStale
            ? (totals.get(sku.id)?.available ?? 0) <= sku.reorderPoint ||
              Boolean(totals.get(sku.id)?.stale)
            : filters.stockState === 'all' ||
              (filters.stockState === 'in_stock' && (totals.get(sku.id)?.available ?? 0) > 0) ||
              (filters.stockState === 'out_of_stock' &&
                (totals.get(sku.id)?.available ?? 0) <= 0) ||
              (filters.stockState === 'low_stock' &&
                (totals.get(sku.id)?.available ?? 0) <= sku.reorderPoint) ||
              (filters.stockState === 'stale' && Boolean(totals.get(sku.id)?.stale))),
      )
      const [rawDatasets, actorRow] = await Promise.all([
        buildExportDatasets(asyncDb, snapshot, filters, matchingSkus, payload.datasets),
        asyncDb
          .prepare('SELECT name FROM users WHERE tenant_id=? AND id=?')
          .get(snapshot.tenant.id, snapshot.actor.userId),
      ])
      const datasets = Object.fromEntries(
        payload.datasets.map((dataset) => {
          let rows = rawDatasets[dataset]
          if (
            dataset === 'counts_and_reservations' &&
            !snapshot.permissions.includes('accounting.read')
          )
            rows = rows.filter((row) =>
              row.recordType === 'Kiểm kê'
                ? snapshot.permissions.some((permission) => permission.startsWith('count.'))
                : snapshot.permissions.some((permission) => permission.startsWith('reservation.')),
            )
          return [dataset, exportDataset(rows, payload.previewOnly)]
        }),
      )
      const result = {
        tenantName: snapshot.tenant.name,
        actor: {
          ...snapshot.actor,
          name: actorRow?.name ?? snapshot.actor.userId,
        },
        generatedAt: new Date().toISOString(),
        canViewCost: canViewInventoryCost(snapshot.actor.role, snapshot.permissions),
        datasets,
      }
      const safeResult = result.canViewCost ? result : stripCosts(result)
      if (!payload.previewOnly) {
        const rowCounts = Object.fromEntries(
          Object.entries(safeResult.datasets).map(([key, value]) => [key, value.totalRows]),
        )
        await asyncDb
          .prepare(
            'INSERT INTO audit_events(id,tenant_id,actor_id,action,entity_id,details_json,created_at) VALUES (?,?,?,?,?,?,?)',
          )
          .run(
            randomUUID(),
            snapshot.tenant.id,
            snapshot.actor.userId,
            'inventory.export',
            null,
            JSON.stringify({ datasets: payload.datasets, filters, rowCounts }),
            new Date().toISOString(),
          )
      }
      return safeResult
    },
  }
}
