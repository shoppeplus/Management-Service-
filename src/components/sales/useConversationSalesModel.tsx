import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'

import type { Product } from '../../types/operations'
import type { PurchaseAnalysis } from '../../types/purchase'
import type { InventorySnapshot } from '../../types/inventory'
import { inventoryService, InventoryApiError } from '../../services/inventory'
import { APP_MODE } from '../../services/inboxService'
import { createDemoInventorySnapshot } from '../../lib/productCategories'
import { analyzePurchaseDemo, conversationRevision } from '../../lib/purchase'
import { useI18n } from '../../i18n'
import type { Props } from './Props'
import type { SalesDraft } from './SalesDraft'

export function useConversationSalesModel({ conversation, customer, onNotify, onClose }: Props) {
  const { t, locale } = useI18n()
  const navigate = useNavigate()
  const [data, setData] = useState<InventorySnapshot | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [analysis, setAnalysis] = useState<PurchaseAnalysis | null>(null)
  const [form, setForm] = useState<SalesDraft | null>(null)
  const [createdId, setCreatedId] = useState('')
  const loadLock = useRef(false)
  const mutationLock = useRef(false)
  const mounted = useRef(true)
  const revision = conversationRevision(conversation)
  const stale = analysis !== null && analysis.revision !== revision
  const inventoryProducts = useMemo(() => {
    if (!data) return []
    return data.skus
      .filter((sku) => sku.active && sku.priceKnown)
      .map((sku): Product => ({
        id: sku.id,
        sku: sku.sku,
        name: sku.name,
        price: sku.price ?? 0,
        stock: data.balances
          .filter((balance) => balance.skuId === sku.id)
          .reduce((total, balance) => total + balance.available, 0),
        imageUrl: sku.metadata?.imageUrl,
        description: sku.metadata?.description,
        unit: sku.unit,
        category: sku.category,
      }))
  }, [data])
  const linked =
    data?.salesOrders.filter((order) => order.reference === `conversation:${conversation.id}`) ?? []
  const created = data?.salesOrders.find((order) => order.id === createdId)
  const isTestEnv = import.meta.env.MODE === 'test' || import.meta.env.VITEST === true
  const load = useCallback(async () => {
    if (loadLock.current) return
    loadLock.current = true
    setLoading(true)
    setError('')
    try {
      const next = await inventoryService.load()
      if (mounted.current) setData(next)
    } catch (cause) {
      if (!mounted.current) return
      if (!isTestEnv && APP_MODE === 'demo') {
        setData(createDemoInventorySnapshot())
      } else if (cause instanceof InventoryApiError && cause.status === 401) {
        navigate('/login', { replace: true, state: { from: '/inbox' } })
      } else {
        setError(cause instanceof Error ? cause.message : 'Inventory API error')
      }
    } finally {
      loadLock.current = false
      if (mounted.current) setLoading(false)
    }
  }, [isTestEnv, navigate])
  useEffect(() => {
    mounted.current = true
    void load()
    return () => {
      mounted.current = false
    }
  }, [load])
  const analyze = () => {
    if (!data) return
    setError('')
    try {
      setAnalysis(analyzePurchaseDemo(conversation, inventoryProducts))
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : t('Không tìm được sản phẩm trong tin nhắn.', 'Unable to match products in messages.'),
      )
    }
  }
  const openOrder = (fromAnalysis: boolean) => {
    const suggestions = fromAnalysis && analysis && !stale ? analysis : null
    const lines = suggestions
      ? suggestions.items.map((item) => ({
          skuId: item.productId,
          quantity: item.quantity === null ? '' : String(item.quantity),
        }))
      : []
    const note = suggestions
      ? [
          suggestions.phone ? `${t('Điện thoại', 'Phone')}: ${suggestions.phone.value}` : '',
          suggestions.shippingAddress
            ? `${t('Địa chỉ giao hàng', 'Shipping address')}: ${suggestions.shippingAddress.value}`
            : '',
        ]
          .filter(Boolean)
          .join('\n')
      : ''
    setForm({ lines, note })
  }
  const run = async (action: string, input: Record<string, unknown>) => {
    if (mutationLock.current)
      throw new Error(t('Đơn đang được xử lý.', 'Order is being processed.'))
    mutationLock.current = true
    setError('')
    try {
      const next = await inventoryService.command(action, input)
      if (mounted.current) setData(next)
      onNotify(
        t('Đơn bán đã được lưu trên hệ thống kho.', 'Sales order saved to the inventory system.'),
      )
      return next
    } catch (cause) {
      const isTestEnv = import.meta.env.MODE === 'test' || import.meta.env.VITEST === true
      if (!isTestEnv && APP_MODE === 'demo' && data && action === 'salesOrder.create') {
        const nowIso = new Date().toISOString()
        const rawLines = Array.isArray(input.lines)
          ? (input.lines as { skuId: string; quantity: number; locationId?: string }[])
          : []
        const orderLines: InventorySnapshot['salesOrders'][number]['lines'] = rawLines.map(
          (line, index) => {
            const skuItem = data.skus.find((item) => item.id === line.skuId)
            return {
              id: `SOL-DEMO-${Date.now()}-${index}`,
              skuId: line.skuId,
              sku: skuItem?.sku ?? 'SKU-DEMO',
              name: skuItem?.name ?? 'Sản phẩm TikTok Shop',
              quantity: Number(line.quantity) || 1,
              unitPrice: Number(skuItem?.price ?? 0),
              locationId: line.locationId || 'LOC-HN-A1',
              reservationId: null,
              returnedQuantity: 0,
              returnableQuantity: 0,
            }
          },
        )
        const wh = data.warehouses.find((w) => w.id === input.warehouseId) ?? data.warehouses[0]
        const newOrder: InventorySnapshot['salesOrders'][number] = {
          id: `SO-DEMO-${Date.now()}`,
          number: `SO-TT-${String(2049 + data.salesOrders.length)}`,
          warehouseId: wh?.id ?? 'WH-DEMO-HN',
          customerReference: String(input.customerReference ?? customer.name),
          reference: String(input.reference ?? `conversation:${conversation.id}`),
          note: String(input.note ?? ''),
          status: 'draft',
          fulfillmentDocumentId: null,
          createdAt: nowIso,
          lines: orderLines,
        }
        const next: InventorySnapshot = {
          ...data,
          salesOrders: [newOrder, ...data.salesOrders],
          result: { id: newOrder.id, number: newOrder.number },
        }
        if (mounted.current) setData(next)
        onNotify(
          t(
            `Đã tạo đơn nháp ${newOrder.number} (Chế độ Demo).`,
            `Created draft order ${newOrder.number} (Demo Mode).`,
          ),
        )
        return next
      }
      const message =
        cause instanceof Error ? cause.message : t('Không thể lưu đơn.', 'Unable to save order.')
      onNotify(message, 'error')
      throw cause
    } finally {
      mutationLock.current = false
    }
  }
  const summary: Record<PurchaseAnalysis['intent'], string> = {
    purchase: t('Khách có nhu cầu mua hàng', 'Purchase intent detected'),
    inquiry: t('Khách đang tìm hiểu sản phẩm', 'Customer is exploring products'),
    support: t('Khách cần hỗ trợ đơn đã mua', 'Customer needs help with an existing order'),
    none: t('Chưa có nhu cầu mua rõ ràng', 'No clear purchase intent'),
  }
  const statusLabel = (status: (typeof linked)[number]['status']) =>
    ({
      draft: t('Nháp', 'Draft'),
      confirmed: t('Đã giữ hàng', 'Reserved'),
      fulfilled: t('Đã xuất kho', 'Fulfilled'),
      returned: t('Đã nhận trả', 'Returned'),
      cancelled: t('Đã hủy', 'Cancelled'),
    })[status]
  return {
    conversation,
    customer,
    onClose,
    t,
    locale,
    data,
    loading,
    error,
    analysis,
    form,
    setForm,
    setCreatedId,
    stale,
    inventoryProducts,
    linked,
    created,
    load,
    analyze,
    openOrder,
    run,
    summary,
    statusLabel,
  }
}
export type ConversationSalesViewState = ReturnType<typeof useConversationSalesModel>
