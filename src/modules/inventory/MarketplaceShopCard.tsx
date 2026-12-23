import { useMemo, useState } from 'react'
import { ShieldCheck } from 'lucide-react'
import { useI18n } from '../../i18n'
import { INV } from '../../components/inventoryShellClasses'
import type { Warehouse } from '../../types/inventory'
import {
  stageMarketplaceReconciliation,
  updateMarketplacePolicy,
  type MarketplaceReconciliation,
} from '../../services/marketplaceInventory'

type Props = {
  shop: MarketplaceReconciliation['shops'][number]
  rows: MarketplaceReconciliation['variants']
  savedPolicy?: MarketplaceReconciliation['policies'][number]
  warehouses: Warehouse[]
  canStage: boolean
  canManage: boolean
  busy: boolean
  onChanged: () => void
  onBusy: (busy: boolean) => void
  onError: (message: string) => void
  onNotice: (message: string) => void
}

type PolicyEdit = {
  syncMode: 'mirror' | 'warehouse_master'
  defaultWarehouseId: string | null
  safetyBuffer: string
  allocationPercent: string
}

const integer = (value: string, label: string) => {
  if (!/^\d+$/.test(value)) throw new Error(`${label}: cần nhập số nguyên không âm.`)
  const parsed = Number(value)
  if (!Number.isSafeInteger(parsed)) throw new Error(`${label}: giá trị vượt giới hạn an toàn.`)
  return parsed
}

const driftBadgeTone: Record<string, string> = {
  oversold_risk: 'bg-[#fee2e2] text-[#b42318]',
  under_published: 'bg-[#fef3c7] text-[#92400e]',
  in_sync: 'bg-[#dcfce7] text-[#166534]',
}

const policyControlClass =
  'w-full min-w-0 min-h-10 px-[0.6rem] py-[0.45rem] border border-[var(--border,#dcd9e7)] rounded-[0.55rem] bg-white text-inherit'

const policyLabelClass =
  'grid gap-[0.35rem] text-[var(--text-muted,#626071)] text-[0.8rem] font-[650]'

export function MarketplaceShopCard({
  shop,
  rows,
  savedPolicy,
  warehouses,
  canStage,
  canManage,
  busy,
  onChanged,
  onBusy,
  onError,
  onNotice,
}: Props) {
  const { t } = useI18n()
  const activeWarehouses = useMemo(
    () => warehouses.filter((warehouse) => Boolean(warehouse.active)),
    [warehouses],
  )
  const [edit, setEdit] = useState<PolicyEdit | null>(null)
  const policy: PolicyEdit = edit ?? {
    syncMode: savedPolicy?.syncMode ?? 'warehouse_master',
    defaultWarehouseId: savedPolicy?.defaultWarehouseId ?? null,
    safetyBuffer: String(savedPolicy?.safetyBuffer ?? 0),
    allocationPercent: String(savedPolicy?.allocationPercent ?? 100),
  }
  const change = <K extends keyof PolicyEdit>(field: K, value: PolicyEdit[K]) =>
    setEdit((current) => ({ ...(current ?? policy), [field]: value }))
  const save = async () => {
    onBusy(true)
    onError('')
    onNotice('')
    try {
      await updateMarketplacePolicy(shop.shopId, {
        syncMode: policy.syncMode,
        defaultWarehouseId: policy.defaultWarehouseId,
        safetyBuffer: integer(policy.safetyBuffer, 'Tồn đệm'),
        allocationPercent: integer(policy.allocationPercent, 'Tỷ lệ phân bổ'),
      })
      setEdit(null)
      onNotice(t('Đã lưu chính sách tồn sàn.', 'Marketplace stock policy saved.'))
      onChanged()
    } catch (cause) {
      onError(
        cause instanceof Error
          ? cause.message
          : t('Không lưu được chính sách.', 'Unable to save policy.'),
      )
    } finally {
      onBusy(false)
    }
  }
  const stage = async () => {
    const warehouseId = policy.defaultWarehouseId ?? activeWarehouses[0]?.id ?? ''
    if (!warehouseId) {
      onError(
        t(
          'Cần tạo kho hoạt động trước khi cân bằng.',
          'Create an active warehouse before reconciling.',
        ),
      )
      return
    }
    onBusy(true)
    onError('')
    try {
      const batch = await stageMarketplaceReconciliation(shop.shopId, warehouseId)
      onNotice(t(`Đã tạo lô ${batch.id} chờ kiểm duyệt.`, `Batch ${batch.id} is awaiting review.`))
      onChanged()
    } catch (cause) {
      onError(
        cause instanceof Error
          ? cause.message
          : t('Không tạo được lô cân bằng.', 'Unable to stage reconciliation.'),
      )
    } finally {
      onBusy(false)
    }
  }

  return (
    <article className="grid gap-[0.85rem] rounded-[0.8rem] border border-[var(--border,#e5e2ed)] bg-white p-4">
      <h3 className="m-0 text-[var(--text-strong,#29263a)]">{shop.shopName}</h3>
      <div className="grid grid-cols-[repeat(4,minmax(9rem,1fr))_auto] items-end gap-3 max-[900px]:grid-cols-2 max-[560px]:grid-cols-1">
        <label className={policyLabelClass}>
          {t('Chế độ đồng bộ', 'Sync mode')}
          <select
            className={policyControlClass}
            value={policy.syncMode}
            disabled={!canManage}
            onChange={(event) => change('syncMode', event.target.value as PolicyEdit['syncMode'])}
          >
            <option value="warehouse_master">{t('Kho trung tâm', 'Warehouse master')}</option>
            <option value="mirror">
              {t('Mirror · lấy tồn sàn làm chuẩn', 'Mirror · marketplace stock is authoritative')}
            </option>
          </select>
        </label>
        <label className={policyLabelClass}>
          {t('Kho mặc định', 'Default warehouse')}
          <select
            className={policyControlClass}
            value={policy.defaultWarehouseId ?? ''}
            disabled={!canManage}
            onChange={(event) => change('defaultWarehouseId', event.target.value || null)}
          >
            <option value="">{t('Tất cả kho', 'All warehouses')}</option>
            {activeWarehouses.map((warehouse) => (
              <option key={warehouse.id} value={warehouse.id}>
                {warehouse.name}
              </option>
            ))}
          </select>
        </label>
        <label className={policyLabelClass}>
          {t('Tồn đệm an toàn', 'Safety buffer')}
          <input
            className={policyControlClass}
            type="number"
            disabled={!canManage}
            min="0"
            step="1"
            value={policy.safetyBuffer}
            onChange={(event) => change('safetyBuffer', event.target.value)}
          />
        </label>
        <label className={policyLabelClass}>
          {t('Tỷ lệ phân bổ (%)', 'Allocation (%)')}
          <input
            className={policyControlClass}
            type="number"
            disabled={!canManage}
            min="1"
            max="100"
            step="1"
            value={policy.allocationPercent}
            onChange={(event) => change('allocationPercent', event.target.value)}
          />
        </label>
        {canManage && (
          <button
            type="button"
            className="button button-secondary"
            disabled={busy}
            onClick={() => void save()}
          >
            {t('Lưu chính sách', 'Save policy')}
          </button>
        )}
      </div>
      <div className={INV.tableScroll}>
        <table className={INV.table}>
          <thead>
            <tr>
              <th>SKU</th>
              <th>{t('Tồn nội bộ', 'Internal')}</th>
              <th>{t('Tồn sàn', 'Marketplace')}</th>
              <th>{t('Có thể bán', 'Publishable')}</th>
              <th>{t('Trạng thái', 'Status')}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={`${row.productId}-${row.externalSkuId}`}>
                <td>
                  <strong>{row.sku}</strong>
                  <small>{row.name}</small>
                </td>
                <td>{row.internalAvailable}</td>
                <td>{row.remoteQuantity ?? '—'}</td>
                <td>{row.publishableStock}</td>
                <td>
                  <span
                    className={`inline-flex rounded-full px-2 py-1 text-[0.72rem] font-bold whitespace-nowrap ${
                      driftBadgeTone[row.driftStatus.toLowerCase()] ?? 'bg-[#eef2f6] text-[#475569]'
                    }`}
                  >
                    {row.driftStatus}
                  </span>
                </td>
              </tr>
            ))}
            {!rows.length && (
              <tr>
                <td className={INV.empty} colSpan={5}>
                  {t('Chưa có SKU đã liên kết.', 'No linked SKUs yet.')}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {canStage && rows.some((row) => row.remoteQuantity !== null) && (
        <button
          type="button"
          className="button button-secondary"
          disabled={busy}
          onClick={() => void stage()}
        >
          <ShieldCheck size={15} />{' '}
          {t('Tạo lô cân bằng theo tồn sàn', 'Stage reconciliation from marketplace stock')}
        </button>
      )}
    </article>
  )
}
