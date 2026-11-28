import { useState } from 'react'
import type { FormEvent } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { Modal } from '../../../../components/shared'
import { useI18n } from '../../../../i18n'
import type { InventorySnapshot } from '../../types'
import type { RunCommand } from './SimpleForms'

export function ProductForm({
  record,
  data,
  run,
  onClose,
}: {
  record?: InventorySnapshot['skus'][number]
  data: InventorySnapshot
  run: RunCommand
  onClose: () => void
}) {
  const { t } = useI18n()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (busy) return
    const form = new FormData(event.currentTarget)
    const specificationLines = String(form.get('specifications') ?? '')
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
    if (specificationLines.length > 12) {
      setError(t('Tối đa 12 thông số sản phẩm.', 'Use at most 12 product specifications.'))
      return
    }
    const specifications = []
    for (const line of specificationLines) {
      const colon = line.indexOf(':')
      if (colon <= 0 || !line.slice(colon + 1).trim()) {
        setError(
          t('Mỗi thông số cần có dạng Tên: Giá trị.', 'Each specification must use Label: Value.'),
        )
        return
      }
      specifications.push({
        label: line.slice(0, colon).trim(),
        value: line.slice(colon + 1).trim(),
      })
    }
    const priceValue = String(form.get('price') ?? '').trim()
    const warrantyValue = String(form.get('warrantyMonths') ?? '').trim()
    const openingQuantityValue = String(form.get('openingQuantity') ?? '').trim()
    const openingCostValue = String(form.get('openingCost') ?? '').trim()
    const warehouseId = String(form.get('openingWarehouse') ?? '').trim()
    const openingQuantity = openingQuantityValue === '' ? 0 : Number(openingQuantityValue)
    const openingCost = openingCostValue === '' ? undefined : Number(openingCostValue)
    if (
      !record &&
      (!Number.isSafeInteger(openingQuantity) ||
        openingQuantity < 0 ||
        (openingQuantity > 0 &&
          (!warehouseId || !Number.isSafeInteger(openingCost) || Number(openingCost) < 0)))
    ) {
      setError(
        t(
          'Chọn kho và nhập số lượng nguyên cùng giá vốn hợp lệ để ghi nhận tồn đầu kỳ.',
          'Select a warehouse and enter a whole quantity and valid unit cost for opening stock.',
        ),
      )
      return
    }
    const input = {
      ...(record ? { id: record.id } : {}),
      sku: String(form.get('sku') ?? '').trim(),
      name: String(form.get('name') ?? '').trim(),
      category: String(form.get('category') ?? '').trim(),
      unit: String(form.get('unit') ?? '').trim(),
      price: priceValue === '' ? null : Number(priceValue),
      reorderPoint: Number(form.get('reorderPoint')),
      maxStock: Number(form.get('maxStock')),
      leadTimeDays: Number(form.get('leadTimeDays')),
      serialTracked: form.has('serialTracked'),
      warrantyMonths: warrantyValue === '' ? null : Number(warrantyValue),
      imageUrl: String(form.get('imageUrl') ?? '').trim(),
      description: String(form.get('description') ?? '').trim(),
      specifications,
      sourceUrl: String(form.get('sourceUrl') ?? '').trim(),
      ...(record ? { active: form.has('active') } : {}),
    }
    setBusy(true)
    setError('')
    try {
      if (!record && openingQuantity > 0) {
        await run('sku.import', {
          warehouseId,
          rows: [{ ...input, quantity: openingQuantity, cost: openingCost }],
        })
      } else {
        await run(record ? 'sku.update' : 'sku.create', input)
      }
      onClose()
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : t('Không thể lưu sản phẩm.', 'Unable to save product.'),
      )
    } finally {
      setBusy(false)
    }
  }
  return (
    <Modal
      title={record ? t('Chỉnh sửa sản phẩm', 'Edit product') : t('Thêm sản phẩm', 'Add product')}
      wide
      className="modal-product"
      onClose={() => {
        if (!busy) onClose()
      }}
    >
      <form
        className="inv-form inv-product-form modal-body"
        onSubmit={(event) => void submit(event)}
      >
        <p className="inv-product-intro">
          {t(
            'Thông tin này được dùng trong danh mục, nhập kho và đơn bán. Tồn thực tế chỉ thay đổi qua chứng từ kho.',
            'Product details are used in the catalog, receipts and sales orders. On-hand stock changes only through inventory documents.',
          )}
        </p>
        <fieldset disabled={busy}>
          <section className="inv-product-section">
            <header>
              <span>01</span>
              <div>
                <h3>{t('Thông tin cơ bản', 'Product details')}</h3>
                <p>
                  {t(
                    'Mã định danh và giá bán của sản phẩm.',
                    'Product identity and selling price.',
                  )}
                </p>
              </div>
            </header>
            <div className="inv-product-grid">
              <label>
                <span>SKU *</span>
                <input
                  name="sku"
                  required
                  maxLength={50}
                  defaultValue={record?.sku ?? ''}
                  autoFocus
                />
              </label>
              <label>
                <span>{t('Tên sản phẩm', 'Product name')} *</span>
                <input name="name" required maxLength={200} defaultValue={record?.name ?? ''} />
              </label>
              <label>
                <span>{t('Danh mục', 'Category')}</span>
                <input name="category" maxLength={200} defaultValue={record?.category ?? ''} />
              </label>
              <label>
                <span>{t('Đơn vị tính', 'Unit')} *</span>
                <input
                  name="unit"
                  required
                  maxLength={200}
                  defaultValue={record?.unit ?? t('Cái', 'Item')}
                />
              </label>
              <label className="inv-product-price">
                <span>{t('Giá bán (VND)', 'Selling price (VND)')}</span>
                <input
                  name="price"
                  type="number"
                  min={0}
                  step={1}
                  placeholder={t('Để trống nếu chưa có giá', 'Leave blank if not set')}
                  defaultValue={record?.priceKnown ? record.price : ''}
                />
                <small>
                  {t(
                    'Giá 0 đồng khác với chưa thiết lập giá.',
                    'A zero price is different from an unset price.',
                  )}
                </small>
              </label>
            </div>
          </section>
          <section className="inv-product-section">
            <header>
              <span>02</span>
              <div>
                <h3>{t('Quản lý tồn kho', 'Stock controls')}</h3>
                <p>
                  {t(
                    'Thiết lập cảnh báo và theo dõi sản phẩm.',
                    'Configure replenishment alerts and traceability.',
                  )}
                </p>
              </div>
            </header>
            <div className="inv-product-grid">
              <label>
                <span>{t('Mức tồn tối thiểu', 'Minimum stock')} *</span>
                <input
                  name="reorderPoint"
                  type="number"
                  min={0}
                  step={1}
                  required
                  defaultValue={record?.reorderPoint ?? 5}
                />
              </label>
              <label>
                <span>{t('Mức tồn tối đa', 'Maximum stock')} *</span>
                <input
                  name="maxStock"
                  type="number"
                  min={0}
                  step={1}
                  required
                  defaultValue={record?.maxStock ?? 100}
                />
              </label>
              <label>
                <span>{t('Thời gian nhập (ngày)', 'Lead time (days)')} *</span>
                <input
                  name="leadTimeDays"
                  type="number"
                  min={0}
                  step={1}
                  required
                  defaultValue={record?.leadTimeDays ?? 7}
                />
              </label>
              <label>
                <span>{t('Thời hạn bảo hành (tháng)', 'Warranty period (months)')}</span>
                <input
                  name="warrantyMonths"
                  type="number"
                  min={0}
                  max={1200}
                  step={1}
                  defaultValue={record?.warrantyMonths ?? ''}
                />
              </label>
              <label className="inv-product-toggle">
                <input
                  name="serialTracked"
                  type="checkbox"
                  defaultChecked={Boolean(record?.serialTracked)}
                />
                <span>{t('Theo dõi từng Serial Number', 'Track individual serial numbers')}</span>
              </label>
              {record && (
                <label className="inv-product-toggle">
                  <input name="active" type="checkbox" defaultChecked={Boolean(record.active)} />
                  <span>{t('Đang kinh doanh', 'Available for sale')}</span>
                </label>
              )}
            </div>
          </section>
          <section className="inv-product-section">
            <header>
              <span>03</span>
              <div>
                <h3>{t('Thông tin hiển thị', 'Customer-facing details')}</h3>
                <p>
                  {t(
                    'Mô tả và thông số đã xác minh để nhân viên tư vấn chính xác.',
                    'Verified descriptions and specifications for accurate customer advice.',
                  )}
                </p>
              </div>
            </header>
            <div className="inv-product-grid">
              <label className="inv-product-wide">
                <span>{t('Mô tả sản phẩm', 'Product description')}</span>
                <textarea
                  name="description"
                  rows={3}
                  maxLength={4000}
                  defaultValue={record?.metadata?.description ?? ''}
                />
              </label>
              <label className="inv-product-wide">
                <span>
                  {t(
                    'Thông số (mỗi dòng: Tên: Giá trị, tối đa 12 dòng)',
                    'Specifications (one Label: Value per line, up to 12)',
                  )}
                </span>
                <textarea
                  name="specifications"
                  rows={4}
                  maxLength={4000}
                  placeholder={t(
                    'Ví dụ: Chất liệu: Thép không gỉ',
                    'Example: Material: Stainless steel',
                  )}
                  defaultValue={
                    record?.metadata?.specifications
                      ?.map((spec) => `${spec.label}: ${spec.value}`)
                      .join('\n') ?? ''
                  }
                />
              </label>
              <label>
                <span>{t('URL hình ảnh', 'Image URL')}</span>
                <input
                  type="url"
                  name="imageUrl"
                  maxLength={2048}
                  defaultValue={record?.metadata?.imageUrl ?? ''}
                />
              </label>
              <label>
                <span>{t('URL nguồn tham khảo', 'Reference URL')}</span>
                <input
                  type="url"
                  name="sourceUrl"
                  maxLength={2048}
                  defaultValue={record?.metadata?.sourceUrl ?? ''}
                />
              </label>
            </div>
          </section>
          {!record && data.permissions.includes('sku.import') && (
            <section className="inv-product-section">
              <header>
                <span>04</span>
                <div>
                  <h3>{t('Tồn đầu kỳ (không bắt buộc)', 'Opening stock (optional)')}</h3>
                  <p>
                    {t(
                      'Ghi nhận tồn qua phiếu nhập đã duyệt và ghi sổ; giá vốn 0 chỉ dùng nếu hàng miễn phí.',
                      'Opening stock is recorded through an approved and posted receipt; zero cost is only for free goods.',
                    )}
                  </p>
                </div>
              </header>
              <div className="inv-product-grid">
                <label>
                  <span>{t('Kho nhập', 'Receiving warehouse')}</span>
                  <select
                    name="openingWarehouse"
                    defaultValue={data.warehouses.find((item) => item.active)?.id ?? ''}
                  >
                    <option value="">{t('Chọn kho', 'Select warehouse')}</option>
                    {data.warehouses
                      .filter((item) => item.active)
                      .map((warehouse) => (
                        <option key={warehouse.id} value={warehouse.id}>
                          {warehouse.name}
                        </option>
                      ))}
                  </select>
                </label>
                <label>
                  <span>{t('Số lượng ban đầu', 'Opening quantity')}</span>
                  <input name="openingQuantity" type="number" min={0} step={1} defaultValue={0} />
                </label>
                <label>
                  <span>{t('Giá vốn / đơn vị (VND)', 'Unit cost (VND)')}</span>
                  <input name="openingCost" type="number" min={0} step={1} />
                </label>
              </div>
            </section>
          )}
        </fieldset>
        {error && (
          <p className="inv-error" role="alert">
            {error}
          </p>
        )}
        <div className="inv-actions">
          <button
            type="button"
            className="button button-secondary"
            disabled={busy}
            onClick={onClose}
          >
            {t('Hủy', 'Cancel')}
          </button>
          <button className="button button-primary" disabled={busy}>
            {busy
              ? t('Đang lưu…', 'Saving…')
              : record
                ? t('Lưu thay đổi', 'Save changes')
                : t('Tạo sản phẩm', 'Create product')}
          </button>
        </div>
      </form>
    </Modal>
  )
}

