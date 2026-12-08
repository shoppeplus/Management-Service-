import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { useI18n } from '../../../../i18n'
import { normalizeSearch } from '../../../../lib/operationDomain'
import { InventoryApiError, inventoryService } from '../../../inventory/service'
import type { InventorySnapshot } from '../../../inventory/types'
import { useOperations } from '../../../../lib/operationsContext'
import type { CreateOrderInput } from '../../../operations/types'
import type { OperationsData } from '../../../operations/types'
import type { OrderStatus } from './orderTypes'
import type { SalesAction } from './orderTypes'

export function useLiveOrdersWorkspaceModel() {
  const { t, locale } = useI18n()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const {
    inbox,
    data: operationsData,
    service: operationsService,
    busy: operationsBusy,
    run: runOperations,
  } = useOperations()
  const [data, setData] = useState<InventorySnapshot | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [search, setSearch] = useState('')
  const [warehouseFilter, setWarehouseFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState<OrderStatus | 'all'>('all')
  const [creating, setCreating] = useState(false)
  const [operation, setOperation] = useState<{ id: string; kind: SalesAction } | null>(null)
  const requestGeneration = useRef(0)
  const mutation = useRef(false)
  const createRequested = params.get('create') === '1'
  const initialCustomerId = params.get('customer') || undefined

  const redirectToLogin = useCallback(
    () => navigate('/login', { replace: true, state: { from: pathname } }),
    [navigate, pathname],
  )

  const refresh = useCallback(async () => {
    const generation = ++requestGeneration.current
    setLoading(true)
    setError('')
    try {
      const next = await inventoryService.load()
      if (generation === requestGeneration.current) setData(next)
    } catch (cause) {
      if (generation !== requestGeneration.current) return
      if (cause instanceof InventoryApiError && cause.status === 401) {
        redirectToLogin()
        return
      }
      setError(
        cause instanceof Error
          ? cause.message
          : t('Không tải được đơn hàng.', 'Unable to load orders.'),
      )
    } finally {
      if (generation === requestGeneration.current) setLoading(false)
    }
  }, [redirectToLogin, t])

  useEffect(() => {
    const generation = requestGeneration
    void refresh()
    return () => {
      generation.current++
    }
  }, [refresh])

  useEffect(() => {
    if (createRequested && data) setCreating(true)
  }, [createRequested, data])

  const run = async (action: string, input: Record<string, unknown>) => {
    if (mutation.current || loading)
      throw new Error(t('Vui lòng chờ thao tác đang xử lý.', 'Please wait for the current action.'))
    mutation.current = true
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const next = await inventoryService.command(action, input)
      setData(next)
      setNotice(t('Đã cập nhật đơn hàng.', 'Order updated.'))
      return next
    } catch (cause) {
      if (cause instanceof InventoryApiError && cause.status === 401) redirectToLogin()
      setError(
        cause instanceof Error
          ? cause.message
          : t('Không thể cập nhật đơn hàng.', 'Unable to update order.'),
      )
      throw cause
    } finally {
      mutation.current = false
      setBusy(false)
    }
  }

  const orders = useMemo(() => {
    if (!data) return []
    const query = normalizeSearch(search)
    return data.salesOrders
      .filter((order) => {
        if (warehouseFilter && order.warehouseId !== warehouseFilter) return false
        if (statusFilter !== 'all' && order.status !== statusFilter) return false
        if (!query) return true
        const itemText = order.lines.map((line) => `${line.sku} ${line.name}`).join(' ')
        return normalizeSearch(
          `${order.number} ${order.customerReference} ${order.reference} ${itemText}`,
        ).includes(query)
      })
      .sort((left, right) => right.createdAt.localeCompare(left.createdAt))
  }, [data, search, statusFilter, warehouseFilter])

  const selectedOrder = data?.salesOrders.find((order) => order.id === operation?.id)
  const can = (permission: string) =>
    Boolean(
      data?.tenant.config.inventoryEnabled !== false && data?.permissions.includes(permission),
    )
  const statusLabel = (status: OrderStatus) =>
    ({
      draft: t('Nháp', 'Draft'),
      confirmed: t('Đã giữ hàng', 'Reserved'),
      fulfilled: t('Đã xuất kho', 'Fulfilled'),
      returned: t('Đã nhận trả', 'Returned'),
      cancelled: t('Đã hủy', 'Cancelled'),
    })[status]
  const warehouseName = (id: string) =>
    data?.warehouses.find((warehouse) => warehouse.id === id)?.name ?? '—'
  const closeCreate = () => {
    setCreating(false)
    if (createRequested) {
      const next = new URLSearchParams(params)
      next.delete('create')
      next.delete('customer')
      setParams(next, { replace: true })
    }
  }
  const createBusinessOrder = async (input: CreateOrderInput): Promise<OperationsData> => {
    const result = await runOperations(
      () => operationsService.createOrder(input),
      t('Đã tạo đơn nháp.', 'Draft order created.'),
    )
    await refresh()
    return result
  }
  return {
    t,
    locale,
    inbox,
    operationsData,
    operationsBusy,
    data,
    loading,
    busy,
    error,
    notice,
    search,
    setSearch,
    warehouseFilter,
    setWarehouseFilter,
    statusFilter,
    setStatusFilter,
    creating,
    setCreating,
    operation,
    setOperation,
    initialCustomerId,
    refresh,
    run,
    orders,
    selectedOrder,
    can,
    statusLabel,
    warehouseName,
    closeCreate,
    createBusinessOrder,
  }
}
export type LiveOrdersWorkspaceViewState = ReturnType<typeof useLiveOrdersWorkspaceModel>
