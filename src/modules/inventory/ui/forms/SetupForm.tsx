import { WarrantyLinePicker } from './WarrantyLinePicker'
import { useState } from 'react'
import { useI18n } from '../../../../i18n'
import type { WorkspaceData } from '../../service'
import { SimpleCommandForm, type Field, type FormKind, type RunCommand } from './SimpleForms'
import { ProductForm } from './ProductForm'

export function SetupForm({
  kind,
  data,
  recordId,
  run,
  onClose,
}: {
  kind: Exclude<FormKind, 'document'>
  data: WorkspaceData
  recordId?: string
  run: RunCommand
  onClose: () => void
}) {
  const { t } = useI18n()
  const [reservationWarehouseId, setReservationWarehouseId] = useState('')
  const warehouseRecord =
    kind === 'warehouse' ? data.warehouses.find((item) => item.id === recordId) : undefined
  const supplierRecord =
    kind === 'supplier' ? data.suppliers.find((item) => item.id === recordId) : undefined
  const skuRecord = kind === 'sku' ? data.skus.find((item) => item.id === recordId) : undefined
  const existing = warehouseRecord ?? supplierRecord ?? skuRecord
  if (kind === 'sku')
    return <ProductForm record={skuRecord} data={data} run={run} onClose={onClose} />
  const warehouses = data.warehouses
    .filter((warehouse) => warehouse.active)
    .map((warehouse) => ({ value: warehouse.id, label: `${warehouse.code} · ${warehouse.name}` }))
  const skuOptions = data.skus
    .filter((sku) => sku.active)
    .map((sku) => ({ value: sku.id, label: `${sku.sku} · ${sku.name}` }))
  const warrantyLineOptions = data.salesOrders
    .filter((order) => order.status === 'fulfilled')
    .flatMap((order) =>
      order.lines
        .filter((line) => line.customerWarrantyStatus !== 'not_applicable')
        .map((line) => ({
          value: line.id,
          label: `${order.number} · ${line.sku} · ${line.name}`,
        })),
    )
  const definitions: Record<
    Exclude<FormKind, 'document' | 'sku'>,
    { title: string; action: string; fields: Field[] }
  > = {
    warehouse: {
      title: existing ? t('Chỉnh sửa kho', 'Edit warehouse') : t('Tạo kho', 'Create warehouse'),
      action: existing ? 'warehouse.update' : 'warehouse.create',
      fields: [
        {
          name: 'code',
          label: t('Mã kho', 'Warehouse code'),
          required: true,
          initial: warehouseRecord ? warehouseRecord.code : '',
        },
        {
          name: 'name',
          label: t('Tên kho', 'Warehouse name'),
          required: true,
          initial: warehouseRecord ? warehouseRecord.name : '',
        },
        {
          name: 'address',
          label: t('Địa chỉ', 'Address'),
          initial: warehouseRecord ? warehouseRecord.address : '',
        },
        ...(existing
          ? [
              {
                name: 'active',
                label: t('Kho đang hoạt động', 'Warehouse active'),
                type: 'checkbox' as const,
                initial: Boolean(existing.active),
              },
            ]
          : []),
      ],
    },
    location: {
      title: t('Tạo vị trí lưu trữ', 'Create storage location'),
      action: 'location.create',
      fields: [
        {
          name: 'warehouseId',
          label: t('Kho', 'Warehouse'),
          type: 'select',
          options: warehouses,
          required: true,
        },
        { name: 'code', label: t('Mã khu / kệ / ô', 'Area / shelf / bin code'), required: true },
        { name: 'name', label: t('Tên vị trí', 'Location name'), required: true },
      ],
    },
    supplier: {
      title: existing
        ? t('Chỉnh sửa nhà cung cấp', 'Edit supplier')
        : t('Thêm nhà cung cấp', 'Add supplier'),
      action: existing ? 'supplier.update' : 'supplier.create',
      fields: [
        {
          name: 'code',
          label: t('Mã nhà cung cấp', 'Supplier code'),
          required: true,
          initial: supplierRecord ? supplierRecord.code : '',
        },
        {
          name: 'name',
          label: t('Tên nhà cung cấp', 'Supplier name'),
          required: true,
          initial: supplierRecord ? supplierRecord.name : '',
        },
        {
          name: 'phone',
          label: t('Điện thoại', 'Phone'),
          initial: supplierRecord ? (supplierRecord.phone ?? '') : '',
        },
        {
          name: 'email',
          label: 'Email',
          type: 'email',
          initial: supplierRecord ? (supplierRecord.email ?? '') : '',
        },
        {
          name: 'address',
          label: t('Địa chỉ', 'Address'),
          initial: supplierRecord ? (supplierRecord.address ?? '') : '',
        },
        ...(existing
          ? [
              {
                name: 'active',
                label: t('Nhà cung cấp đang hoạt động', 'Supplier active'),
                type: 'checkbox' as const,
                initial: Boolean(existing.active),
              },
            ]
          : []),
      ],
    },
    reservation: {
      title: t('Giữ chỗ tồn kho', 'Reserve stock'),
      action: 'reservation.create',
      fields: [
        {
          name: 'warehouseId',
          label: t('Kho', 'Warehouse'),
          type: 'select',
          options: warehouses,
          required: true,
          onChange: setReservationWarehouseId,
        },
        {
          name: 'locationId',
          label: t('Vị trí giữ hàng', 'Reservation location'),
          type: 'select',
          options: data.locations
            .filter((location) => location.warehouseId === reservationWarehouseId)
            .map((location) => ({
              value: location.id,
              label: `${location.code} · ${location.name}`,
            })),
        },
        {
          name: 'skuId',
          label: t('Hàng hóa', 'Item'),
          type: 'select',
          options: skuOptions,
          required: true,
        },
        {
          name: 'quantity',
          label: t('Số lượng', 'Quantity'),
          type: 'number',
          min: 1,
          initial: '1',
          required: true,
        },
        { name: 'reference', label: t('Mã đơn / tham chiếu', 'Order / reference'), required: true },
      ],
    },
    count: {
      title: t('Tạo đợt kiểm kê', 'Create stock count'),
      action: 'count.create',
      fields: [
        {
          name: 'warehouseId',
          label: t('Kho', 'Warehouse'),
          type: 'select',
          options: warehouses,
          required: true,
        },
        { name: 'name', label: t('Tên đợt kiểm kê', 'Count name'), required: true },
      ],
    },
    warranty: {
      title: t('Tiếp nhận bảo hành', 'Open warranty case'),
      action: 'warranty.create',
      fields: [
        {
          name: 'serialId',
          label: 'Serial Number',
          type: 'select',
          required: false,
          options: data.serials.map((serial) => ({ value: serial.id, label: serial.serialNumber })),
        },
        {
          name: 'salesOrderLineId',
          label: t('Dòng đơn bán (hàng không serial)', 'Sales order line (non-serial item)'),
          type: 'select',
          required: false,
          options: warrantyLineOptions,
          control: data.workspace ? (
            <WarrantyLinePicker key="salesOrderLineId" data={data} />
          ) : undefined,
        },
        {
          name: 'quantity',
          label: t('Số lượng tiếp nhận', 'Quantity received'),
          type: 'number',
          min: 1,
          initial: 1,
        },
        { name: 'customerName', label: t('Tên khách hàng', 'Customer name'), required: true },
        { name: 'issue', label: t('Mô tả lỗi', 'Issue'), type: 'textarea', required: true },
      ],
    },
  }
  return (
    <SimpleCommandForm
      {...definitions[kind]}
      run={run}
      onClose={onClose}
      transform={
        existing && ['warehouse', 'supplier'].includes(kind)
          ? (values) => ({ ...values, id: existing.id })
          : kind === 'warranty'
            ? (values) =>
                Object.fromEntries(
                  Object.entries(values).filter(
                    ([key, value]) =>
                      !['serialId', 'salesOrderLineId'].includes(key) ||
                      (typeof value === 'string' && value !== ''),
                  ),
                )
            : kind === 'reservation'
              ? (values) => {
                  const next = { ...values }
                  if (!next.locationId) delete next.locationId
                  return next
                }
              : undefined
      }
    />
  )
}
