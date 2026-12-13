import { useCallback, useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useI18n } from '../../i18n'
import { InventoryApiError, inventoryService } from './service'
import type {
  InventorySnapshot,
  PurchaseOrder,
  StockRestockRequest,
  StockBalance,
  StockCount,
  StockDocument,
} from './types'
import type { FormKind } from './InventoryForms'

export type InventoryTab = 'overview' | 'fulfillment' | 'stock' | 'purchasing' | 'records'

export type InventoryPanel =
  | 'stock'
  | 'documents'
  | 'purchaseOrders'
  | 'warehouses'
  | 'reservations'
  | 'counts'
  | 'serials'
  | 'history'

export function useInventoryPageController() {
  const { t, locale } = useI18n()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const navigateRef = useRef(navigate)
  navigateRef.current = navigate
  const pathnameRef = useRef(pathname)
  const [data, setData] = useState<InventorySnapshot | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [connectionFailed, setConnectionFailed] = useState(false)
  const [tab, setTab] = useState<InventoryTab>('overview')
  const [panel, setPanel] = useState<InventoryPanel>('stock')
  const [form, setForm] = useState<FormKind | null>(null)
  const [editRecord, setEditRecord] = useState<{
    kind: 'warehouse' | 'supplier' | 'sku'
    id: string
  } | null>(null)
  const [configOpen, setConfigOpen] = useState(false)
  const [purchaseOrderCreateOpen, setPurchaseOrderCreateOpen] = useState(false)
  const [restockRequestCreateOpen, setRestockRequestCreateOpen] = useState(false)
  const [restockRequestForOrder, setRestockRequestForOrder] = useState<StockRestockRequest | null>(
    null,
  )
  const [purchaseOrderReceive, setPurchaseOrderReceive] = useState<PurchaseOrder | null>(null)
  const [productImportOpen, setProductImportOpen] = useState(false)
  const [ledgerLoading, setLedgerLoading] = useState(false)
  const [selectedDocument, setSelectedDocument] = useState<StockDocument | null>(null)
  const [recordCount, setRecordCount] = useState<StockCount | null>(null)
  const [warrantyChange, setWarrantyChange] = useState<string | null>(null)
  const [qualityChange, setQualityChange] = useState<StockBalance | null>(null)
  const [warehouseFilter, setWarehouseFilter] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('')
  const [search, setSearch] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const mutation = useRef(false)
  const requestGeneration = useRef(0)
  const operationGeneration = useRef(0)
  const hadSession = useRef(false)

  useEffect(() => {
    pathnameRef.current = pathname
  }, [pathname])

  const clearWorkspace = useCallback(() => {
    setData(null)
    setForm(null)
    setEditRecord(null)
    setConfigOpen(false)
    setPurchaseOrderCreateOpen(false)
    setRestockRequestCreateOpen(false)
    setRestockRequestForOrder(null)
    setPurchaseOrderReceive(null)
    setProductImportOpen(false)
    setLedgerLoading(false)
    setSelectedDocument(null)
    setRecordCount(null)
    setWarrantyChange(null)
    setQualityChange(null)
    setWarehouseFilter('')
    setCategoryFilter('')
    setSearch('')
    setFrom('')
    setTo('')
    setNotice('')
  }, [])
  const redirectToLogin = useCallback(
    () => navigateRef.current('/login', { replace: true, state: { from: pathnameRef.current } }),
    [],
  )
  const authExpired = useCallback(() => {
    requestGeneration.current++
    operationGeneration.current++
    mutation.current = false
    clearWorkspace()
    hadSession.current = false
    setLoading(false)
    setBusy(false)
    setConnectionFailed(false)
    setError(
      t(
        'Phiên đăng nhập đã hết hạn hoặc bị thu hồi. Đăng nhập lại để tiếp tục.',
        'Your session expired or was revoked. Sign in again to continue.',
      ),
    )
    redirectToLogin()
  }, [clearWorkspace, redirectToLogin, t])
  const refresh = useCallback(async () => {
    const generation = ++requestGeneration.current
    setLoading(true)
    setLedgerLoading(false)
    setError('')
    setConnectionFailed(false)
    try {
      const next = await inventoryService.load()
      if (generation === requestGeneration.current) {
        setData(next)
        hadSession.current = true
      }
    } catch (cause) {
      if (generation !== requestGeneration.current) return
      if (cause instanceof InventoryApiError && cause.status === 401) {
        if (hadSession.current) authExpired()
        else {
          clearWorkspace()
          redirectToLogin()
        }
        return
      }
      setConnectionFailed(true)
      setError(cause instanceof Error ? cause.message : 'Inventory API error')
    } finally {
      if (generation === requestGeneration.current) setLoading(false)
    }
  }, [authExpired, clearWorkspace, redirectToLogin])
  useEffect(() => {
    const generationRef = requestGeneration
    void refresh()
    return () => {
      generationRef.current++
    }
  }, [refresh])
  const loadOlderLedger = async () => {
    const cursor = data?.pagination?.nextBeforeSequence
    if (!cursor || !data || busy || loading || ledgerLoading) return
    const generation = ++requestGeneration.current
    const operation = ++operationGeneration.current
    const scope = `${data.tenant.id}:${data.actor.userId}`
    setLedgerLoading(true)
    setBusy(true)
    setError('')
    try {
      const page = await inventoryService.load({ ledgerLimit: 200, beforeSequence: cursor })
      if (
        generation !== requestGeneration.current ||
        `${page.tenant.id}:${page.actor.userId}` !== scope
      )
        return
      setData((current) => {
        if (!current || `${current.tenant.id}:${current.actor.userId}` !== scope) return current
        const byId = new Map(current.ledger.map((entry) => [entry.id, entry]))
        for (const entry of page.ledger) byId.set(entry.id, entry)
        return {
          ...current,
          ledger: [...byId.values()].sort((left, right) => right.sequence - left.sequence),
          pagination: page.pagination,
        }
      })
    } catch (cause) {
      if (generation === requestGeneration.current) {
        if (cause instanceof InventoryApiError && cause.status === 401) authExpired()
        else setError(cause instanceof Error ? cause.message : 'Inventory API error')
      }
    } finally {
      if (generation === requestGeneration.current) setLedgerLoading(false)
      if (operation === operationGeneration.current) setBusy(false)
    }
  }
  const inventoryEnabled = data?.tenant.config.inventoryEnabled !== false
  const run = async (action: string, input: Record<string, unknown>) => {
    if (mutation.current || loading || busy)
      throw new Error(t('Vui lòng chờ thao tác đang xử lý.', 'Please wait for the current action.'))
    if (action !== 'config.update' && !inventoryEnabled)
      throw new Error(
        t(
          'Phân hệ kho đang tắt. Bật lại trong cấu hình doanh nghiệp để tiếp tục.',
          'Inventory is disabled. Re-enable it in business configuration to continue.',
        ),
      )
    mutation.current = true
    const operation = ++operationGeneration.current
    const generation = ++requestGeneration.current
    setLedgerLoading(false)
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const next = await inventoryService.command(action, input)
      if (generation !== requestGeneration.current)
        throw new Error(
          t(
            'Phiên hoặc yêu cầu đã thay đổi. Tải lại kho để kiểm tra.',
            'The session or request changed. Reload inventory to verify.',
          ),
        )
      setData(next)
      setNotice(
        t(
          'Máy chủ đã xác nhận thao tác và lưu nhật ký.',
          'The server confirmed the operation and saved its audit log.',
        ),
      )
      return next
    } catch (cause) {
      if (generation === requestGeneration.current) {
        if (cause instanceof InventoryApiError && cause.status === 401) authExpired()
        else setError(cause instanceof Error ? cause.message : 'Inventory API error')
      }
      throw cause
    } finally {
      if (operation === operationGeneration.current) {
        mutation.current = false
        setBusy(false)
      }
    }
  }
  const execute = (action: string, id: string) => {
    void run(action, { id }).catch(() => {})
  }

  return {
    t,
    locale,
    data,
    loading,
    busy,
    error,
    notice,
    connectionFailed,
    tab,
    setTab,
    panel,
    setPanel,
    form,
    setForm,
    editRecord,
    setEditRecord,
    configOpen,
    setConfigOpen,
    purchaseOrderCreateOpen,
    setPurchaseOrderCreateOpen,
    restockRequestCreateOpen,
    setRestockRequestCreateOpen,
    restockRequestForOrder,
    setRestockRequestForOrder,
    purchaseOrderReceive,
    setPurchaseOrderReceive,
    productImportOpen,
    setProductImportOpen,
    ledgerLoading,
    selectedDocument,
    setSelectedDocument,
    recordCount,
    setRecordCount,
    warrantyChange,
    setWarrantyChange,
    qualityChange,
    setQualityChange,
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
    inventoryEnabled,
    refresh,
    loadOlderLedger,
    run,
    execute,
  }
}
