import { useState } from 'react'
import type { FormEvent } from 'react'
import { Modal } from '../../../../components/shared'
import { useI18n } from '../../../../i18n'
import type { InventorySnapshot, StockCount } from '../../types'
import { INV } from '../../../../components/inventoryShellClasses'

export type RunCommand = (
  action: string,
  input: Record<string, unknown>,
) => Promise<InventorySnapshot>
export type FormKind =
  'warehouse' | 'location' | 'supplier' | 'sku' | 'document' | 'reservation' | 'count' | 'warranty'

export interface Field {
  name: string
  label: string
  type?: 'text' | 'number' | 'email' | 'checkbox' | 'textarea' | 'select'
  control?: React.ReactNode
  options?: { value: string; label: string }[]
  required?: boolean
  min?: number
  max?: number
  maxLength?: number
  initial?: string | number | boolean
  onChange?: (value: string) => void
}

export function SimpleCommandForm({
  title,
  fields,
  action,
  run,
  onClose,
  transform,
}: {
  title: string
  fields: Field[]
  action: string
  run: RunCommand
  onClose: () => void
  transform?: (values: Record<string, unknown>) => Record<string, unknown>
}) {
  const { t } = useI18n()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (busy) return
    const form = new FormData(event.currentTarget)
    const input = Object.fromEntries(
      fields.map((field) => {
        const value = form.get(field.name)
        return [
          field.name,
          field.type === 'number'
            ? value === '' && !field.required
              ? undefined
              : Number(value)
            : field.type === 'checkbox'
              ? value === 'on'
              : String(value ?? '').trim(),
        ]
      }),
    )
    setBusy(true)
    setError('')
    try {
      await run(action, transform ? transform(input) : input)
      onClose()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t('Không thể lưu.', 'Unable to save.'))
    } finally {
      setBusy(false)
    }
  }
  return (
    <Modal
      title={title}
      onClose={() => {
        if (!busy) onClose()
      }}
    >
      <form className={INV.form} onSubmit={(event) => void submit(event)}>
        <fieldset disabled={busy}>
          {fields.map(
            (field) =>
              field.control ?? (
                <label key={field.name} className={field.type === 'checkbox' ? INV.checkbox : ''}>
                  <span>
                    {field.label}
                    {field.required ? ' *' : ''}
                  </span>
                  {field.type === 'select' ? (
                    <select
                      key={`${field.name}-${field.options?.map((option) => option.value).join(',')}`}
                      name={field.name}
                      required={field.required}
                      defaultValue={typeof field.initial === 'boolean' ? '' : (field.initial ?? '')}
                      onChange={(event) => field.onChange?.(event.target.value)}
                    >
                      <option value="">{t('Chọn…', 'Select…')}</option>
                      {field.options?.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  ) : field.type === 'textarea' ? (
                    <textarea
                      name={field.name}
                      required={field.required}
                      maxLength={field.maxLength ?? 2000}
                      rows={3}
                      defaultValue={typeof field.initial === 'string' ? field.initial : ''}
                    />
                  ) : (
                    <input
                      name={field.name}
                      type={field.type ?? 'text'}
                      required={field.required}
                      min={field.min}
                      max={field.max}
                      step={field.type === 'number' ? 1 : undefined}
                      maxLength={field.type === 'number' ? undefined : (field.maxLength ?? 500)}
                      defaultValue={
                        field.type === 'checkbox'
                          ? undefined
                          : (field.initial as string | number | undefined)
                      }
                      defaultChecked={
                        field.type === 'checkbox' ? Boolean(field.initial) : undefined
                      }
                    />
                  )}
                </label>
              ),
          )}
        </fieldset>
        {error && (
          <p className={INV.formError} role="alert">
            {error}
          </p>
        )}
        <div className={INV.formActions}>
          <button
            type="button"
            className="button button-secondary"
            disabled={busy}
            onClick={onClose}
          >
            {t('Hủy', 'Cancel')}
          </button>
          <button className="button button-primary" disabled={busy}>
            {busy ? t('Đang lưu…', 'Saving…') : t('Lưu', 'Save')}
          </button>
        </div>
      </form>
    </Modal>
  )
}

export function InventoryConfigForm({
  data,
  run,
  onClose,
}: {
  data: InventorySnapshot
  run: RunCommand
  onClose: () => void
}) {
  const { t } = useI18n()
  const config = data.tenant.config
  return (
    <SimpleCommandForm
      title={t('Cấu hình phân hệ kho', 'Inventory module configuration')}
      action="config.update"
      run={run}
      onClose={onClose}
      fields={[
        {
          name: 'inventoryEnabled',
          label: t('Bật phân hệ quản lý kho', 'Enable inventory module'),
          type: 'checkbox',
          initial: config.inventoryEnabled !== false,
        },
        {
          name: 'multiWarehouseEnabled',
          label: t('Cho phép nhiều kho và điều chuyển', 'Enable multiple warehouses and transfers'),
          type: 'checkbox',
          initial: config.multiWarehouseEnabled !== false,
        },
        {
          name: 'staleDays',
          label: t(
            'Số ngày không biến động để cảnh báo hàng tồn lâu',
            'Days without movement before stale-stock alert',
          ),
          type: 'number',
          required: true,
          min: 1,
          max: 3650,
          initial: typeof config.staleDays === 'number' ? config.staleDays : 90,
        },
      ]}
      transform={(values) => ({ config: values })}
    />
  )
}

export function CountRecordForm({
  count,
  data,
  run,
  onClose,
}: {
  count: StockCount
  data: InventorySnapshot
  run: RunCommand
  onClose: () => void
}) {
  const { t } = useI18n()
  const positions = count.lines?.length
    ? count.lines
    : data.skus
        .filter((sku) => sku.active)
        .map((sku) => ({ skuId: sku.id, locationId: null, expectedQuantity: 0 }))
  const fields = positions.flatMap((position, index) => [
    {
      name: `line-${index}`,
      label: `${data.skus.find((sku) => sku.id === position.skuId)?.name ?? position.skuId} · ${data.locations.find((location) => location.id === position.locationId)?.code ?? t('Mặc định', 'Default')} (${t('Hệ thống', 'System')}: ${position.expectedQuantity})`,
      type: 'number' as const,
      required: true,
      min: 0,
    },
    ...(position.expectedQuantity === 0
      ? [
          {
            name: `cost-${index}`,
            label: t(
              'Giá vốn đơn vị nếu phát hiện tồn mới (VND)',
              'Unit cost if new stock is found (VND)',
            ),
            type: 'number' as const,
            min: 0,
          },
        ]
      : []),
  ])
  return (
    <SimpleCommandForm
      title={t('Ghi số kiểm kê thực tế', 'Record physical count')}
      action="count.record"
      fields={fields}
      run={run}
      onClose={onClose}
      transform={(values) => ({
        id: count.id,
        lines: positions.map((position, index) => ({
          skuId: position.skuId,
          ...(position.locationId ? { locationId: position.locationId } : {}),
          countedQuantity: values[`line-${index}`],
          ...(values[`cost-${index}`] === undefined ? {} : { unitCost: values[`cost-${index}`] }),
        })),
      })}
    />
  )
}
