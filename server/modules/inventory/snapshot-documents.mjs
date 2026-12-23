import { returnPage } from './workspace-pages.mjs'
import { documentPage } from './workspace.mjs'

export async function snapshotDocuments({
  helpers,
  actor,
  actorPermissions,
  options,
  rows,
  visibleIds,
  visibleLine,
  purchaseLinePending,
}) {
  const { all, get, record } = helpers
  const view = options?.view
  const docPage =
    view === 'returns'
      ? await returnPage(helpers, actor.tenantId, options, visibleIds)
      : view === 'documents'
        ? await documentPage(helpers, actor.tenantId, options, visibleIds)
        : null
  const documentLines = (docPage?.lines ?? (await rows('stock_document_lines'))).filter(visibleLine)
  const purchaseOrderLines = (
    await rows('purchase_order_lines', 'ORDER BY purchase_order_id,line_number')
  ).filter(visibleLine)
  const purchaseOrderReceipts = await rows('purchase_order_receipts')
  const purchaseReceiptLines = await rows('purchase_receipt_lines')
  const reservationAllocations = await rows('reservation_allocations')
  const purchaseOrders = []
  for (const row of await rows('purchase_orders', 'ORDER BY created_at DESC,id DESC')) {
    const lines = []
    for (const line of purchaseOrderLines.filter((item) => item.purchaseOrderId === row.id)) {
      lines.push({
        ...line,
        outstandingQuantity: line.quantity - line.receivedQuantity,
        pendingReceiptQuantity: await purchaseLinePending(actor.tenantId, line.id),
      })
    }
    purchaseOrders.push({
      ...row,
      lines,
      receiptDocumentIds: purchaseOrderReceipts
        .filter((link) => link.purchaseOrderId === row.id)
        .map((link) => link.documentId),
    })
  }
  const requestRows =
    view && view !== 'purchasing'
      ? []
      : actorPermissions.includes('purchaseRequest.manage')
        ? await rows('stock_restock_requests', 'ORDER BY created_at DESC,id DESC')
        : actorPermissions.includes('purchaseRequest.read')
          ? (
              await all(
                'SELECT * FROM stock_restock_requests WHERE tenant_id=? AND created_by=? ORDER BY created_at DESC,id DESC',
                actor.tenantId,
                actor.userId,
              )
            ).map(record)
          : []
  const requestLines = (
    await rows('stock_restock_request_lines', 'ORDER BY request_id,line_number')
  ).filter(visibleLine)
  const purchaseRequests = []
  for (const request of requestRows) {
    const order = await get(
      "SELECT id,number,status FROM purchase_orders WHERE tenant_id=? AND restock_request_id=? AND status!='cancelled' ORDER BY created_at DESC,id DESC LIMIT 1",
      actor.tenantId,
      request.id,
    )
    const status = order ? (order.status === 'draft' ? 'proposed' : order.status) : request.status
    purchaseRequests.push({
      ...request,
      status,
      purchaseOrderId: order?.id ?? null,
      purchaseOrderNumber: order?.number ?? null,
      lines: requestLines
        .filter((line) => line.requestId === request.id)
        .map((line) => ({
          id: line.id,
          skuId: line.skuId,
          requestedQuantity: line.requestedQuantity,
        })),
    })
  }
  const returnSources = await rows('stock_document_returns')
  const linesByDocument = Map.groupBy(documentLines, (line) => line.documentId)
  const documentHeaders =
    docPage?.headers ??
    (await rows(
      'stock_documents',
      view === 'overview' ? "AND status='draft'" : 'ORDER BY created_at DESC,id DESC',
    ))
  const documents = documentHeaders.map((row) => ({
    ...row,
    sourceDocumentId:
      returnSources.find((source) => source.documentId === row.id)?.sourceDocumentId ?? null,
    purchaseOrderId: (() => {
      const link = purchaseReceiptLines.find((link) =>
        documentLines.some((line) => line.id === link.documentLineId && line.documentId === row.id),
      )
      return (
        purchaseOrderLines.find((line) => line.id === link?.purchaseOrderLineId)?.purchaseOrderId ??
        null
      )
    })(),
    lines: (linesByDocument.get(row.id) ?? []).map((line) => ({
      ...line,
      purchaseOrderLineId:
        purchaseReceiptLines.find((link) => link.documentLineId === line.id)?.purchaseOrderLineId ??
        null,
      reservationAllocations: reservationAllocations.filter(
        (allocation) => allocation.documentLineId === line.id,
      ),
    })),
  }))
  return { docPage, documentLines, documents, purchaseOrders, purchaseRequests }
}
