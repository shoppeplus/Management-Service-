import { useEffect, useMemo, useRef, useState } from 'react'
import type { QuotationInput } from '../../../types/quotation'
import { operationsErrorMessage } from '../../../lib/operationErrors'
import { APP_MODE } from '../../../services/inboxService'
import { quotationCatalogService } from '../../../services/quotationCatalog'
import type { QuotationCatalog, QuotationCatalogProduct } from '../../../services/quotationCatalog'
import { createDemoQuotationCatalog } from '../../../lib/productCategories'
import { InventoryApiError } from '../../../services/inventory'
import { money } from '../../../lib/operationDomain'
import { filterQuotationProducts, quotationTotals } from '../../../lib/quotation'
import { useI18n } from '../../../i18n'
import type { Props } from './quotationEditorTypes'
import { PAGE_SIZE } from './quotationEditorTypes'

export function useQuotationCatalog({
  customer,
  conversation,
  initialWarehouseId = '',
  expectedScope,
  onSessionExpired,
  onClose,
  onNotify,
}: Props) {
  const { t, locale } = useI18n()
  const expectedTenantId = expectedScope?.tenantId
  const expectedUserId = expectedScope?.userId
  const [catalog, setCatalog] = useState<QuotationCatalog | null>(null)
  const [products, setProducts] = useState<QuotationCatalogProduct[]>([])
  const [warehouseId, setWarehouseId] = useState(initialWarehouseId)
  const [needsLogin, setNeedsLogin] = useState(false)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [reload, setReload] = useState(0)
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('all')
  const [page, setPage] = useState(1)
  const [step, setStep] = useState<'products' | 'details' | 'review'>('products')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [unavailableImages, setUnavailableImages] = useState<Set<string>>(() => new Set())
  const exportLock = useRef(false)
  const selectedSource = useRef(new Map<string, QuotationCatalogProduct>())
  const catalogScope = useRef<string | null>(null)
  const mounted = useRef(true)
  const errorRef = useRef<HTMLParagraphElement>(null)
  const [form, setForm] = useState<QuotationInput>(() => {
    const now = new Date()
    const date = (value: Date) =>
      `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`
    const expiry = new Date(now)
    expiry.setDate(expiry.getDate() + 7)
    return {
      number: `BG-${date(now).replaceAll('-', '')}-${String(now.getTime()).slice(-4)}`,
      issuedAt: date(now),
      validUntil: date(expiry),
      seller: { name: '', phone: '', email: '', address: '' },
      customer: {
        name: customer?.name ?? '',
        phone: customer?.phone ?? '',
        email: customer?.email ?? '',
        address: customer?.location ?? '',
      },
      conversationId: conversation?.id ?? '',
      items: [],
      discount: 0,
      shippingFee: 0,
      notes: '',
      paymentTerms: '',
      deliveryTerms: '',
    }
  })

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  useEffect(() => {
    let active = true
    setLoading(true)
    setLoadError('')
    setNeedsLogin(false)
    quotationCatalogService
      .load(warehouseId ? { warehouseId } : {})
      .then((data) => {
        if (!active) return
        if (
          expectedTenantId &&
          (data.tenant.id !== expectedTenantId || data.actor.userId !== expectedUserId)
        )
          throw new InventoryApiError(
            401,
            'SESSION_CHANGED',
            t(
              'Phiên doanh nghiệp đã thay đổi. Tải lại kho trước khi lập báo giá.',
              'Your business session changed. Reload inventory before preparing a quotation.',
            ),
          )
        const scope = JSON.stringify([data.tenant.id, data.actor.userId])
        const changedScope = catalogScope.current !== scope
        if (changedScope) selectedSource.current.clear()
        catalogScope.current = scope
        setCatalog(data)
        setProducts(data.products)
        setForm((current) => ({
          ...current,
          ...(changedScope
            ? { items: [], seller: { name: data.tenant.name, phone: '', email: '', address: '' } }
            : {}),
        }))
      })
      .catch((cause: unknown) => {
        if (!active) return
        const isTestEnv = import.meta.env.MODE === 'test' || import.meta.env.VITEST === true
        if (!isTestEnv && APP_MODE === 'demo') {
          const demoCatalog = createDemoQuotationCatalog(warehouseId || null)
          catalogScope.current = JSON.stringify([demoCatalog.tenant.id, demoCatalog.actor.userId])
          setCatalog(demoCatalog)
          setProducts(demoCatalog.products)
          setForm((current) => ({
            ...current,
            seller: {
              name: current.seller.name || demoCatalog.tenant.name,
              phone: current.seller.phone,
              email: current.seller.email,
              address: current.seller.address,
            },
          }))
          return
        }
        setProducts([])
        setLoadError(operationsErrorMessage(cause, locale))
        if (cause instanceof InventoryApiError && [401, 403].includes(cause.status)) {
          setNeedsLogin(cause.status === 401)
          setCatalog(null)
          catalogScope.current = null
          setForm((current) => ({
            ...current,
            items: [],
            seller: { name: '', phone: '', email: '', address: '' },
          }))
          if (cause.status === 401) onSessionExpired?.()
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [reload, locale, warehouseId, expectedTenantId, expectedUserId, onSessionExpired, t])

  useEffect(() => {
    if (error) errorRef.current?.focus()
  }, [error])

  const filtered = useMemo(
    () => filterQuotationProducts(products, search, category),
    [products, search, category],
  )
  const categories = useMemo(
    () =>
      [
        ...new Set(
          products
            .map((product) => product.category)
            .filter((value): value is string => Boolean(value)),
        ),
      ].sort(),
    [products],
  )
  const selected = useMemo(() => new Set(form.items.map((item) => item.product.id)), [form.items])
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const currentPage = Math.min(page, pageCount)
  const visible = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)
  const totals = quotationTotals(form)
  const missingImages = form.items.filter(
    (item) => !item.product.imageUrl || unavailableImages.has(item.product.id),
  ).length
  const displayMoney = (value: number) => (Number.isFinite(value) ? money(value, locale) : '—')
  const markImageUnavailable = (id: string) =>
    setUnavailableImages((value) => (value.has(id) ? value : new Set([...value, id])))
  return {
    customer,
    onSessionExpired,
    onClose,
    onNotify,
    t,
    locale,
    catalog,
    setCatalog,
    products,
    setProducts,
    warehouseId,
    setWarehouseId,
    needsLogin,
    setNeedsLogin,
    loading,
    loadError,
    setLoadError,
    setReload,
    search,
    setSearch,
    category,
    setCategory,
    page,
    setPage,
    step,
    setStep,
    error,
    setError,
    busy,
    setBusy,
    exportLock,
    selectedSource,
    catalogScope,
    mounted,
    errorRef,
    form,
    setForm,
    filtered,
    categories,
    selected,
    pageCount,
    currentPage,
    visible,
    totals,
    missingImages,
    displayMoney,
    markImageUnavailable,
  }
}
