import type { QuotationInput, QuotationParty } from '../../../types/quotation'
import { operationsErrorMessage } from '../../../lib/operationErrors'
import { quotationCatalogService } from '../../../services/quotationCatalog'
import type { QuotationCatalogProduct } from '../../../services/quotationCatalog'
import { InventoryApiError } from '../../../services/inventory'
import { validateQuotation } from '../../../lib/quotation'
import { downloadQuotationPdf } from '../../../services/quotationPdf'
import { useQuotationCatalog } from './useQuotationCatalog'
import type { Props } from './quotationEditorTypes'

export function useQuotationActions({
  customer,
  conversation,
  initialWarehouseId = '',
  expectedScope,
  onSessionExpired,
  onClose,
  onNotify,
}: Props) {
  const previous = useQuotationCatalog({
    customer,
    conversation,
    initialWarehouseId,
    expectedScope,
    onSessionExpired,
    onClose,
    onNotify,
  })
  const {
    t,
    locale,
    catalog,
    setCatalog,
    setProducts,
    warehouseId,
    setNeedsLogin,
    loading,
    loadError,
    setLoadError,
    setStep,
    setError,
    setBusy,
    exportLock,
    selectedSource,
    catalogScope,
    mounted,
    form,
    setForm,
    selected,
  } = previous

  const toggleProduct = (
    product: QuotationCatalogProduct | QuotationInput['items'][number]['product'],
  ) => {
    setError('')
    if (!selected.has(product.id) && form.items.length >= 200) {
      setError(
        t(
          'Mỗi báo giá chọn tối đa 200 sản phẩm.',
          'Each quotation can include up to 200 products.',
        ),
      )
      return
    }
    if (selected.has(product.id)) selectedSource.current.delete(product.id)
    else
      selectedSource.current.set(product.id, {
        ...product,
        warrantyMonths: product.warrantyMonths ?? null,
      })
    setForm((value) => ({
      ...value,
      items: selected.has(product.id)
        ? value.items.filter((item) => item.product.id !== product.id)
        : [...value.items, { product: { ...product, price: product.price ?? NaN }, quantity: 1 }],
    }))
  }
  const updateParty = (
    party: 'seller' | 'customer',
    field: keyof QuotationParty,
    value: string,
  ) => {
    setForm((current) => ({ ...current, [party]: { ...current[party], [field]: value } }))
  }
  const review = () => {
    setError('')
    try {
      if (loading || loadError || !catalog)
        throw new Error(
          t(
            'Tải danh mục kho thành công trước khi lập báo giá.',
            'Load the inventory catalog before preparing a quotation.',
          ),
        )
      if (form.items.some(({ product }) => !Number.isFinite(product.price)))
        throw new Error(
          t(
            'Nhập giá báo cho các sản phẩm chưa có giá bán trước khi tiếp tục.',
            'Enter a quote price for products without a sale price before continuing.',
          ),
        )
      validateQuotation(form)
      setStep('review')
    } catch (cause) {
      setError(operationsErrorMessage(cause, locale))
    }
  }
  const exportPdf = async () => {
    if (exportLock.current) return
    setError('')
    try {
      if (loading || loadError || !catalog)
        throw new Error(
          t(
            'Tải danh mục kho thành công trước khi xuất PDF.',
            'Load the inventory catalog before exporting PDF.',
          ),
        )
      validateQuotation(form)
      exportLock.current = true
      setBusy(true)
      const current = await quotationCatalogService.load(warehouseId ? { warehouseId } : {})
      if (JSON.stringify([current.tenant.id, current.actor.userId]) !== catalogScope.current) {
        setProducts([])
        setCatalog(null)
        setForm((value) => ({ ...value, items: [] }))
        onSessionExpired?.()
        throw new Error(
          t(
            'Phiên doanh nghiệp đã thay đổi. Tải lại kho và chọn lại sản phẩm.',
            'Your business session changed. Reload the catalog and select products again.',
          ),
        )
      }
      if (
        form.items.some(({ product }) => !current.products.some((item) => item.id === product.id))
      )
        throw new Error(
          t(
            'Có SKU đã ngừng hoạt động hoặc không còn được phép báo giá. Tải lại danh mục để kiểm tra.',
            'Some SKUs are no longer active or available for quotation. Reload the catalog to review.',
          ),
        )
      const currentById = new Map(current.products.map((product) => [product.id, product]))
      const publicFields = [
        'sku',
        'name',
        'price',
        'unit',
        'category',
        'description',
        'imageUrl',
        'sourceUrl',
        'warrantyMonths',
        'specifications',
      ] as const
      const changed = form.items.some(({ product }) => {
        const previous = selectedSource.current.get(product.id)
        const next = currentById.get(product.id)!
        return (
          previous &&
          publicFields.some(
            (field) => JSON.stringify(previous[field]) !== JSON.stringify(next[field]),
          )
        )
      })
      if (changed) {
        const updatedItems = form.items.map(({ product, quantity }) => {
          const previous = selectedSource.current.get(product.id)
          const next = currentById.get(product.id)!
          const quotePrice = product.price === previous?.price ? (next.price ?? NaN) : product.price
          selectedSource.current.set(product.id, next)
          return { product: { ...next, price: quotePrice }, quantity }
        })
        setCatalog(current)
        setProducts(current.products)
        setForm((value) => ({ ...value, items: updatedItems }))
        setStep('products')
        throw new Error(
          t(
            'Giá hoặc thông tin sản phẩm trong kho đã thay đổi. Kiểm tra lại sản phẩm và báo giá trước khi xuất PDF.',
            'Inventory prices or product details changed. Review the updated products and quotation before exporting PDF.',
          ),
        )
      }
      if (!mounted.current) return
      const result = await downloadQuotationPdf(form)
      if (mounted.current)
        onNotify(
          result.missingImageCount
            ? t(
                `Đã tải PDF báo giá. ${result.missingImageCount} sản phẩm chưa có ảnh, đã được ghi rõ trong file.`,
                `Quotation PDF downloaded. ${result.missingImageCount} products have no image and are labelled in the file.`,
              )
            : t('Đã tải file PDF báo giá.', 'Quotation PDF downloaded.'),
        )
    } catch (cause) {
      if (mounted.current) {
        if (cause instanceof InventoryApiError && cause.status === 401) {
          setProducts([])
          setCatalog(null)
          setNeedsLogin(true)
          setLoadError(operationsErrorMessage(cause, locale))
          setForm((value) => ({ ...value, items: [] }))
          onSessionExpired?.()
        }
        const message = operationsErrorMessage(cause, locale)
        setError(message)
        onNotify(message, 'error')
      }
    } finally {
      exportLock.current = false
      if (mounted.current) setBusy(false)
    }
  }
  return { ...previous, customer, onClose, toggleProduct, updateParty, review, exportPdf }
}
