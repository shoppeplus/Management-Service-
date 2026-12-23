import { useEffect, useState } from 'react'
import { useI18n } from '../../../../i18n'
import { workspaceService, type WorkspaceData } from '../../service'
import { INV } from '../../../../components/inventoryShellClasses'

export function WarrantyLinePicker({ data }: { data: WorkspaceData }) {
  const { t } = useI18n()
  const [term, setTerm] = useState('')
  const [page, setPage] = useState(1)
  const [result, setResult] = useState<{ query: string; value?: WorkspaceData }>()
  const query = new URLSearchParams({
    view: 'orders',
    status: 'fulfilled',
    page: String(page),
    search: term,
  }).toString()
  useEffect(() => {
    let active = true
    const timer = setTimeout(() => {
      void workspaceService
        .load({ query, scope: data })
        .then((value) => {
          if (active) setResult({ query, value })
        })
        .catch(() => {
          if (active) setResult({ query })
        })
    }, 250)
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [query, data])
  const current = result?.query === query ? result.value : undefined
  const pages = current?.workspace?.pages ?? 1
  const label = t('Tìm đơn đã giao hoặc SKU', 'Search fulfilled orders or SKUs')
  return (
    <div>
      <input
        aria-label={label}
        placeholder={label}
        value={term}
        maxLength={200}
        onChange={(event) => {
          setTerm(event.target.value)
          setPage(1)
        }}
      />
      {result?.query === query && !current && (
        <p role="alert">{t('Không tải được đơn đã giao.', 'Unable to load fulfilled orders.')}</p>
      )}
      <label>
        <span>{t('Dòng đơn bán (hàng không serial)', 'Sales order line (non-serial item)')}</span>
        <select key={query} disabled={!current} name="salesOrderLineId">
          <option value="">
            {current ? t('Chọn…', 'Select…') : t('Chưa có dữ liệu', 'No data yet')}
          </option>
          {current?.salesOrders.flatMap((order) =>
            order.lines
              .filter((line) => line.customerWarrantyStatus !== 'not_applicable')
              .map((line) => (
                <option key={line.id} value={line.id}>
                  {order.number} · {line.sku} · {line.name}
                </option>
              )),
          )}
        </select>
      </label>
      {pages > 1 && (
        <nav className={INV.pagination}>
          <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)}>
            {t('Trước', 'Previous')}
          </button>
          <span>
            {page} / {pages}
          </span>
          <button type="button" disabled={page >= pages} onClick={() => setPage(page + 1)}>
            {t('Sau', 'Next')}
          </button>
        </nav>
      )}
    </div>
  )
}
