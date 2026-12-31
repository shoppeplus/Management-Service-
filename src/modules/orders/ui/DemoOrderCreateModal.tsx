import { useMemo, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { Modal } from '../../../components/shared'
import { useI18n } from '../../../i18n'
import { money } from '../../../lib/operationDomain'
import { duplicateLineIndexes, mergeOrderProductLines } from '../../../lib/orderLines'
import { stockOptionSuffix } from '../../../lib/orderStockStatus'
import { OrderStockBadge } from '../../../components/OrderStockBadge'
import { operationsErrorMessage } from '../../../lib/operationErrors'
import { useOperations } from '../../../lib/operationsContext'
import type { CreateOrderInput } from '../../operations/types'
import { OPS } from '../../../components/operationsClasses'

type LineDraft = { key: number; productId: string; quantity: string }

export default function DemoOrderCreateModal({
  initialCustomerId,
  onClose,
  onCreated,
}: {
  initialCustomerId?: string
  onClose: () => void
  onCreated: (orderId: string) => void
}) {
  const { locale, t } = useI18n()
  const { inbox, data, service, busy, run } = useOperations()
  const initialCustomer = inbox.customers.find((item) => item.id === initialCustomerId)
  const [customerId, setCustomerId] = useState(initialCustomer?.id || '')
  const [recipientName, setRecipientName] = useState(initialCustomer?.name || '')
  const [recipientPhone, setRecipientPhone] = useState(initialCustomer?.phone || '')
  const [shippingAddress, setShippingAddress] = useState(initialCustomer?.location || '')
  const [paymentMethod, setPaymentMethod] = useState<CreateOrderInput['paymentMethod']>('cod')
  const [discount, setDiscount] = useState('0')
  const [shippingFee, setShippingFee] = useState('0')
  const [note, setNote] = useState('')
  const [lines, setLines] = useState<LineDraft[]>([{ key: 0, productId: '', quantity: '1' }])
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const nextKey = useRef(1)

  const products = useMemo(
    () => data.products.filter((item) => item.active !== false),
    [data.products],
  )
  const productMap = useMemo(
    () => new Map(products.map((product) => [product.id, product])),
    [products],
  )
  const duplicateIndexes = useMemo(
    () => duplicateLineIndexes(lines.map((line) => line.productId)),
    [lines],
  )
  const disabled = busy || submitting

  const selectCustomer = (id: string) => {
    setCustomerId(id)
    const found = inbox.customers.find((item) => item.id === id)
    if (found) {
      setRecipientName(found.name)
      setRecipientPhone(found.phone)
      setShippingAddress(found.location)
    }
  }

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (disabled) return
    setError('')
    const numericDiscount = Number(discount)
    const numericShippingFee = Number(shippingFee)
    if (!inbox.customers.some((item) => item.id === customerId)) {
      setError(t('Chọn khách hàng hợp lệ.', 'Select a valid customer.'))
      return
    }
    if (
      !lines.length ||
      lines.some(
        (line) =>
          !productMap.has(line.productId) ||
          !Number.isSafeInteger(Number(line.quantity)) ||
          Number(line.quantity) < 1,
      )
    ) {
      setError(t('Kiểm tra sản phẩm và số lượng.', 'Check the products and quantities.'))
      return
    }
    if (!recipientName.trim() || !recipientPhone.trim() || !shippingAddress.trim()) {
      setError(
        t('Nhập đủ thông tin người nhận và địa chỉ.', 'Complete recipient and address details.'),
      )
      return
    }
    const merged = mergeOrderProductLines(
      lines.map((line) => ({ productId: line.productId, quantity: Number(line.quantity) })),
      999,
    )
    if (!merged.ok) {
      setError(
        t(
          'Tổng số lượng của cùng một sản phẩm vượt giới hạn 999.',
          'Combined quantity for a product exceeds the 999 limit.',
        ),
      )
      return
    }
    setSubmitting(true)
    try {
      const beforeIds = new Set(data.orders.map((order) => order.id))
      let createdId = ''
      await run(
        async () => {
          const next = await service.createOrder({
            customerId,
            items: merged.items,
            discount: Number.isSafeInteger(numericDiscount) ? numericDiscount : 0,
            shippingFee: Number.isSafeInteger(numericShippingFee) ? numericShippingFee : 0,
            paymentMethod,
            shippingAddress: shippingAddress.trim(),
            recipientName: recipientName.trim(),
            recipientPhone: recipientPhone.trim(),
            note: note.trim(),
          })
          createdId = next.orders.find((order) => !beforeIds.has(order.id))?.id || ''
          return next
        },
        t('Đã tạo đơn nháp.', 'Draft order created.'),
      )
      onCreated(createdId)
    } catch (cause) {
      setError(operationsErrorMessage(cause, locale))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal
      title={t('Tạo đơn hàng', 'Create order')}
      wide
      onClose={() => {
        if (!disabled) onClose()
      }}
    >
      <form className={OPS.form} onSubmit={(event) => void submit(event)}>
        <div className="modal-body">
          <label className={OPS.field}>
            {t('Khách hàng', 'Customer')}
            <select
              required
              value={customerId}
              disabled={disabled}
              onChange={(event) => selectCustomer(event.target.value)}
            >
              <option value="">{t('Chọn khách hàng', 'Select a customer')}</option>
              {inbox.customers.map((customer) => (
                <option key={customer.id} value={customer.id}>
                  {customer.name} · {customer.phone}
                </option>
              ))}
            </select>
          </label>
          {lines.map((line, index) => (
            <section className={OPS.formSection} key={line.key}>
              <label className={OPS.field}>
                {t(`Sản phẩm ${index + 1}`, `Product ${index + 1}`)}
                <select
                  required
                  value={line.productId}
                  disabled={disabled}
                  onChange={(event) =>
                    setLines((prev) =>
                      prev.map((item) =>
                        item.key === line.key ? { ...item, productId: event.target.value } : item,
                      ),
                    )
                  }
                >
                  <option value="">{t('Chọn sản phẩm', 'Select a product')}</option>
                  {products.map((product) => (
                    <option key={product.id} value={product.id}>
                      {product.sku} · {product.name} · {money(product.price, locale)}
                      {stockOptionSuffix(product.stock, t)}
                    </option>
                  ))}
                </select>
              </label>
              <label className={OPS.field}>
                {t(`Số lượng ${index + 1}`, `Quantity ${index + 1}`)}
                <input
                  required
                  type="number"
                  min="1"
                  max="999"
                  step="1"
                  value={line.quantity}
                  disabled={disabled}
                  onChange={(event) =>
                    setLines((prev) =>
                      prev.map((item) =>
                        item.key === line.key ? { ...item, quantity: event.target.value } : item,
                      ),
                    )
                  }
                />
              </label>
              {(() => {
                const selectedProduct = productMap.get(line.productId)
                return selectedProduct ? (
                  <OrderStockBadge
                    available={selectedProduct.stock}
                    requested={Number(line.quantity) || 1}
                  />
                ) : null
              })()}
              {duplicateIndexes.has(index) && (
                <p className={OPS.formHint}>
                  {t(
                    'Trùng mã hàng — số lượng sẽ tự động gộp khi tạo đơn.',
                    'Duplicate SKU — quantities will merge automatically.',
                  )}
                </p>
              )}
              {lines.length > 1 && (
                <button
                  type="button"
                  className="button button-secondary"
                  disabled={disabled}
                  onClick={() => setLines((prev) => prev.filter((item) => item.key !== line.key))}
                >
                  <Trash2 size={14} />
                  {t('Xóa dòng', 'Remove line')}
                </button>
              )}
            </section>
          ))}
          <button
            type="button"
            className="button button-secondary"
            disabled={disabled}
            onClick={() =>
              setLines((prev) => [
                ...prev,
                { key: nextKey.current++, productId: '', quantity: '1' },
              ])
            }
          >
            <Plus size={14} />
            {t('Thêm sản phẩm', 'Add product')}
          </button>
          <label className={`${OPS.field} mt-3.5`}>
            {t('Người nhận', 'Recipient')}
            <input
              required
              value={recipientName}
              disabled={disabled}
              onChange={(event) => setRecipientName(event.target.value)}
            />
          </label>
          <label className={OPS.field}>
            {t('SĐT người nhận', 'Recipient phone')}
            <input
              required
              value={recipientPhone}
              disabled={disabled}
              onChange={(event) => setRecipientPhone(event.target.value)}
            />
          </label>
          <label className={OPS.field}>
            {t('Địa chỉ giao hàng', 'Shipping address')}
            <textarea
              required
              value={shippingAddress}
              disabled={disabled}
              onChange={(event) => setShippingAddress(event.target.value)}
            />
          </label>
          <div className={`${OPS.fieldGrid} my-3.5`}>
            <label className={OPS.fieldInGrid}>
              {t('Giảm giá (₫)', 'Discount (VND)')}
              <input
                type="number"
                min="0"
                step="1"
                value={discount}
                disabled={disabled}
                onChange={(event) => setDiscount(event.target.value)}
              />
            </label>
            <label className={OPS.fieldInGrid}>
              {t('Phí giao hàng (₫)', 'Shipping fee (VND)')}
              <input
                type="number"
                min="0"
                step="1"
                value={shippingFee}
                disabled={disabled}
                onChange={(event) => setShippingFee(event.target.value)}
              />
            </label>
          </div>
          <label className={OPS.field}>
            {t('Phương thức thanh toán', 'Payment method')}
            <select
              value={paymentMethod}
              disabled={disabled}
              onChange={(event) =>
                setPaymentMethod(event.target.value as CreateOrderInput['paymentMethod'])
              }
            >
              <option value="cod">{t('Thu hộ (COD)', 'Cash on delivery')}</option>
              <option value="bank_transfer">{t('Chuyển khoản', 'Bank transfer')}</option>
            </select>
          </label>
          <label className={OPS.field}>
            {t('Ghi chú', 'Note')}
            <textarea
              value={note}
              disabled={disabled}
              onChange={(event) => setNote(event.target.value)}
            />
          </label>
          {error && (
            <p className={OPS.formError} role="alert">
              {error}
            </p>
          )}
        </div>
        <div className="modal-actions">
          <button
            type="button"
            className="button button-secondary"
            disabled={disabled}
            onClick={onClose}
          >
            {t('Hủy', 'Cancel')}
          </button>
          <button type="submit" className="button button-primary" disabled={disabled}>
            {t('Tạo đơn nháp', 'Create draft')}
          </button>
        </div>
      </form>
    </Modal>
  )
}
