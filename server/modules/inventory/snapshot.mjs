import { reservationPage, summarizeStock } from './workspace-pages.mjs'
import { stockPage } from './stock-page.mjs'
import { compactSku, needsTable, normalize, workspace } from './workspace.mjs'
import {
  canViewInventoryCost,
  hasProductScope,
  productVisibilityAsync,
} from '../../lib/product-visibility.mjs'
import { withoutInventoryCosts } from './cost-visibility.mjs'
import { snapshotDocuments } from './snapshot-documents.mjs'
import { buildSnapshotMetrics } from './snapshot-metrics.mjs'

export function createInventorySnapshot({ helpers, sales, purchaseLinePending }) {
  const {
    asyncDb,
    add,
    own,
    integer,
    record,
    authorize,
    requireRecord,
    configuration,
    keys,
    all,
    get,
    activityInputs,
    permissionsForUser,
  } = helpers
  async function snapshotData(actor, filters = {}, options) {
    const view = options?.view
    keys(filters, ['warehouseId', 'skuId', 'ledgerLimit', 'beforeSequence'])
    const tenant = record(await get('SELECT * FROM tenants WHERE id = ?', actor.tenantId))
    tenant.config = await configuration(actor.tenantId)
    const actorPermissions = await permissionsForUser(
      asyncDb,
      actor.tenantId,
      actor.userId,
      actor.role,
    )
    const rows = async (table, order = '') =>
      !needsTable(view, table)
        ? []
        : (await all(`SELECT * FROM ${table} WHERE tenant_id = ? ${order}`, actor.tenantId)).map(
            record,
          )
    const warehouses = await rows('warehouses', 'ORDER BY code')
    const locations = await rows('locations', 'ORDER BY warehouse_id,code')
    const suppliers = await rows('suppliers', 'ORDER BY code')
    const scoped = hasProductScope(actor.role)
    const { visible } = await productVisibilityAsync(asyncDb, actor)
    const limited = [
      'orders',
      'history',
      'documents',
      'stock',
      'catalog',
      'settings',
      'reservations',
      'counts',
      'serials',
      'returns',
      'channels',
      'fulfillment',
    ].includes(view)
    const skus =
      limited && !scoped ? [] : (await rows('inventory_skus', 'ORDER BY sku')).filter(visible)
    const stock = ['stock', 'catalog', 'settings'].includes(view)
      ? await stockPage(helpers, actor.tenantId, options, scoped ? skus : null)
      : null
    const related = async (table, key, ids, order = '') =>
      ids.length
        ? (
            await all(
              `SELECT * FROM ${table} WHERE tenant_id=? AND ${key} IN (SELECT value FROM json_each(?)) ${order}`,
              actor.tenantId,
              JSON.stringify([...new Set(ids)]),
            )
          ).map(record)
        : []
    const skuIds = new Set(skus.map((sku) => sku.id))
    const visibleIds = scoped ? skuIds : null
    const visibleLine = (row) => !scoped || skuIds.has(row.skuId)
    const lotsByBalance = new Map()
    const lotOrder = 'ORDER BY warranty_ends_at IS NULL,warranty_ends_at,received_at,id'
    const lotRows = stock?.balances
      ? await related(
          'stock_lots',
          'sku_id',
          stock.balances.map((b) => b.skuId),
          lotOrder,
        )
      : await rows('stock_lots', lotOrder)
    for (const lot of lotRows.filter(visibleLine)) {
      if (lot.quantityRemaining <= 0) continue
      const key = `${lot.warehouseId}:${lot.locationId}:${lot.skuId}`
      const lots = lotsByBalance.get(key) ?? []
      lots.push(lot)
      lotsByBalance.set(key, lots)
    }
    const lastMovement = view
      ? []
      : await all(
          `SELECT warehouse_id,location_id,sku_id,MAX(created_at) AS last_movement_at,
      MAX(CASE WHEN kind='receipt' THEN created_at END) AS last_receipt_at,
      MAX(CASE WHEN kind='issue' THEN created_at END) AS last_issue_at
      FROM ledger WHERE tenant_id=? AND quantity != 0 GROUP BY warehouse_id,location_id,sku_id`,
          actor.tenantId,
        )
    const staleDays = tenant.config.staleDays
    const rawBalances = stock?.balances ?? (await rows('balances'))
    const balances = rawBalances.filter(visibleLine).map((row) => {
      const lots = lotsByBalance.get(`${row.warehouseId}:${row.locationId}:${row.skuId}`) ?? []
      const activity = lastMovement.find(
        (item) =>
          item.warehouse_id === row.warehouseId &&
          item.location_id === row.locationId &&
          item.sku_id === row.skuId,
      )
      const lastMovementAt = activity?.last_movement_at ?? row.updatedAt
      const lastReceiptAt = activity?.last_receipt_at ?? null
      const lastIssueAt = activity?.last_issue_at ?? null
      const lastReceiptOrIssue =
        [lastReceiptAt, lastIssueAt].filter(Boolean).sort().at(-1) ?? lastMovementAt
      const daysSinceLastMovement = Math.max(
        0,
        Math.floor((Date.now() - Date.parse(lastMovementAt)) / 86400000),
      )
      const daysSinceReceiptOrIssue = Math.max(
        0,
        Math.floor((Date.now() - Date.parse(lastReceiptOrIssue)) / 86400000),
      )
      return {
        ...row,
        lots,
        nearestWarrantyEndsAt:
          lots.find((lot) => lot.warrantyEndsAt !== null)?.warrantyEndsAt ?? null,
        available: row.onHand - row.reserved - row.damaged - row.warranty,
        averageCost: row.onHand ? Math.round(row.inventoryValue / row.onHand) : 0,
        lastMovementAt,
        lastReceiptAt,
        lastIssueAt,
        daysSinceLastMovement,
        daysSinceReceiptOrIssue,
        stale: row.onHand > 0 && daysSinceReceiptOrIssue >= staleDays,
      }
    })
    const { docPage, documentLines, documents, purchaseOrders, purchaseRequests } =
      await snapshotDocuments({
        helpers,
        actor,
        actorPermissions,
        options,
        rows,
        visibleIds,
        visibleLine,
        purchaseLinePending,
      })
    const countsLines = (await rows('stock_count_lines')).filter(visibleLine)
    const counts = (await rows('stock_counts', 'ORDER BY created_at DESC')).map((row) => ({
      ...row,
      lines: countsLines.filter((line) => line.countId === row.id),
    }))
    const held =
      view === 'reservations'
        ? await reservationPage(helpers, actor.tenantId, options.page, visibleIds)
        : null
    const reservations =
      held?.rows ??
      (
        await rows(
          'reservations',
          view === 'overview' ? "AND status IN ('active','partial')" : 'ORDER BY created_at DESC',
        )
      ).filter(visibleLine)
    const serialIssues = await rows('serial_issues', 'ORDER BY sequence DESC')
    const serials = (await rows('serials', 'ORDER BY serial_number'))
      .filter(visibleLine)
      .map((serial) => {
        const issue = serialIssues.find((issue) => issue.serialId === serial.id)
        return {
          ...serial,
          warrantyMonths: issue?.warrantyMonths ?? null,
          warrantyStartAt: issue?.createdAt ?? null,
          warrantyEndAt: issue?.warrantyEndsAt ?? null,
          supplierWarrantyEndsAt: serial.supplierWarrantyEndsAt ?? null,
        }
      })
    const serialIds = new Set(serials.map((row) => row.id))
    const salesLineIds = new Set(
      (await rows('sales_order_lines')).filter(visibleLine).map((line) => line.id),
    )
    const warranties = (await rows('warranties', 'ORDER BY created_at DESC')).filter(
      (row) => !scoped || serialIds.has(row.serialId) || salesLineIds.has(row.salesOrderLineId),
    )
    const ledgerLimit = integer(filters.ledgerLimit ?? 200, 'Giới hạn sổ kho', 1, 1000)
    let ledgerSql = 'SELECT * FROM ledger WHERE tenant_id = ?'
    const params = [actor.tenantId]
    if (scoped) {
      ledgerSql += ' AND sku_id IN (SELECT value FROM json_each(?))'
      params.push(JSON.stringify([...skuIds]))
    }
    if (own(filters, 'warehouseId')) {
      await requireRecord('warehouses', actor.tenantId, filters.warehouseId, 'Kho')
      ledgerSql += ' AND warehouse_id = ?'
      params.push(filters.warehouseId)
    }
    if (own(filters, 'skuId')) {
      await requireRecord('inventory_skus', actor.tenantId, filters.skuId, 'SKU')
      ledgerSql += ' AND sku_id = ?'
      params.push(filters.skuId)
    }
    if (filters.beforeSequence !== undefined) {
      ledgerSql += ' AND sequence < ?'
      params.push(integer(filters.beforeSequence, 'Mốc sổ kho', 1))
    }
    const ledger =
      view && view !== 'history'
        ? []
        : (await all(`${ledgerSql} ORDER BY sequence DESC LIMIT ?`, ...params, ledgerLimit)).map(
            record,
          )
    // Command details can contain full SKU imports across several categories.
    const auditEvents =
      view && view !== 'history'
        ? []
        : scoped
          ? (
              await all(
                `SELECT id,sequence,action,entity_id,actor_id,created_at FROM audit_events
        WHERE tenant_id = ? AND (actor_id=? OR (action IN ('sku.create','sku.update') AND entity_id IN (SELECT value FROM json_each(?))))
        ORDER BY sequence DESC LIMIT 100`,
                actor.tenantId,
                actor.userId,
                JSON.stringify([...skuIds]),
              )
            ).map(record)
          : await rows('audit_events', 'ORDER BY sequence DESC LIMIT 100')
    const { salesOrders, orderMeta } =
      !view ||
      ['overview', 'orders', 'fulfillment'].includes(view) ||
      (view === 'serials' && warranties.some((w) => w.salesOrderLineId))
        ? await sales.snapshot(actor, options, normalize)
        : { salesOrders: [] }
    const result = {
      tenant,
      actor: { userId: actor.userId, role: actor.role },
      permissions: actorPermissions,
      salesOrders,
      warehouses,
      locations,
      suppliers,
      skus,
      balances,
      documents,
      purchaseRequests,
      purchaseOrders: actorPermissions.some((permission) =>
        [
          'purchaseOrder.create',
          'purchaseOrder.approve',
          'purchaseOrder.cancel',
          'purchaseOrder.receive',
        ].includes(permission),
      )
        ? purchaseOrders
        : [],
      ledger,
      reservations,
      counts,
      serials,
      warranties,
      auditEvents,
      metrics: view
        ? { pendingIncoming: [] }
        : await buildSnapshotMetrics({
            add,
            activityInputs,
            actor,
            warehouses,
            skus,
            balances,
            documents,
            purchaseOrders,
            reservations,
            warranties,
          }),
      pagination: {
        ledgerLimit,
        nextBeforeSequence: ledger.length === ledgerLimit ? ledger.at(-1).sequence : null,
      },
    }
    if (options) workspace(result, options, docPage?.meta ?? stock?.meta ?? held?.meta, orderMeta)
    if (view === 'overview' && (skus.length > 100 || balances.length > 100))
      summarizeStock(result, options.warehouse, add)
    if (view === 'purchasing' && (skus.length > 100 || balances.length > 100)) {
      const needed = new Set(
        [...result.purchaseOrders, ...result.purchaseRequests].flatMap((o) =>
          o.lines.map((l) => l.skuId),
        ),
      )
      result.skus = result.skus.filter((s) => needed.has(s.id))
      result.balances = result.balances.filter((b) => needed.has(b.skuId))
    }
    if (limited) {
      const items =
        {
          orders: result.salesOrders.flatMap((o) => o.lines),
          documents: documentLines,
          history: ledger,
          stock: balances,
          counts: countsLines,
          serials,
          reservations,
        }[view] ?? []
      const ids = items.filter(visibleLine).map((line) => line.skuId)
      const fallbackSkus = stock?.skus
        ? null
        : (await related('inventory_skus', 'id', ids, 'ORDER BY sku')).map(compactSku)
      result.skus =
        (view === 'settings' ? stock.skus : stock?.skus?.map(compactSku)) ?? fallbackSkus
      if (view === 'catalog' && options.availability) {
        const skuBalances = await related(
          'balances',
          'sku_id',
          result.skus.map((s) => s.id),
        )
        result.balances = skuBalances.map((b) => ({
          ...b,
          available: b.onHand - b.reserved - b.damaged - b.warranty,
        }))
      }
      if (view === 'orders') {
        result.balances = (await related('balances', 'sku_id', ids)).map((b) => ({
          ...b,
          available: b.onHand - b.reserved - b.damaged - b.warranty,
        }))
        const issues = result.salesOrders.map((o) => o.fulfillmentDocumentId).filter(Boolean)
        result.documents = (
          await related('stock_documents', 'id', issues, 'ORDER BY created_at DESC,id DESC')
        ).map((row) => ({ ...row, lines: [], sourceDocumentId: null, purchaseOrderId: null }))
        result.workspace.counts.documents = (
          await get(
            "SELECT count(*) AS n FROM stock_documents WHERE tenant_id=? AND status='draft'",
            actor.tenantId,
          )
        ).n
      }
    }
    return canViewInventoryCost(actor.role, actorPermissions)
      ? result
      : withoutInventoryCosts(result)
  }

  return {
    snapshotData,
    snapshot(actor, filters = {}, options) {
      // A read transaction keeps metrics and rows on one consistent database snapshot.
      return asyncDb.transaction(
        async () => snapshotData(await authorize(actor), filters, options),
        { mode: 'repeatable' },
      )
    },
  }
}
