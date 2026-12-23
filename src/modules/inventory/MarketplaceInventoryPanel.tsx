import { useCallback, useEffect, useState } from 'react'
import { AlertTriangle, RefreshCw } from 'lucide-react'
import { useI18n } from '../../i18n'
import { isAdministrator, useAppAccess } from '../../lib/access'
import type { CategoryBranch } from '../../types/productCatalog'
import type { Warehouse } from '../../types/inventory'
import {
  loadMarketplaceReconciliation,
  type MarketplaceReconciliation,
} from '../../services/marketplaceInventory'
import { MarketplaceBootstrapWizard } from './MarketplaceBootstrapWizard'
import { MarketplaceShopCard } from './MarketplaceShopCard'
import { INV } from '../../components/inventoryShellClasses'

type Props = {
  warehouses: Warehouse[]
  categories: CategoryBranch[]
  onChanged?: () => void
  onRiskCount?: (count: number | null) => void
  onErrorChange?: (error: string) => void
  hidden?: boolean
}

export function MarketplaceInventoryPanel({
  warehouses,
  categories,
  onChanged,
  onRiskCount,
  onErrorChange,
  hidden = false,
}: Props) {
  const { t } = useI18n()
  const access = useAppAccess()
  const admin = isAdministrator(access)
  const canStage =
    admin ||
    access.permissions.includes('sku.import') ||
    access.permissions.includes('document.create')
  const [report, setReport] = useState<MarketplaceReconciliation | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [wizardOpen, setWizardOpen] = useState(false)

  const refresh = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      setReport(await loadMarketplaceReconciliation())
      setError('')
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : t('Không tải được đối soát.', 'Unable to load reconciliation.'),
      )
    } finally {
      setLoading(false)
    }
  }, [t])

  useEffect(() => {
    void refresh()
  }, [refresh])

  const riskCount =
    report?.variants.filter((item) => item.driftStatus === 'OVERSOLD_RISK').length ?? 0
  useEffect(() => {
    onRiskCount?.(loading ? null : riskCount)
  }, [onRiskCount, riskCount, loading])
  useEffect(() => {
    onErrorChange?.(error)
  }, [error, onErrorChange])
  return (
    <section
      className={`${INV.panel} gap-4 [&>header]:items-start [&_.catalog-import-step]:max-w-full [&_.catalog-import-step_input]:min-h-10 [&_.catalog-import-step_input]:w-full [&_.catalog-import-step_input]:min-w-0 [&_.catalog-import-step_input]:rounded-[0.55rem] [&_.catalog-import-step_input]:border [&_.catalog-import-step_input]:border-[var(--border,#dcd9e7)] [&_.catalog-import-step_input]:bg-white [&_.catalog-import-step_input]:px-[0.6rem] [&_.catalog-import-step_input]:py-[0.45rem] [&_.catalog-import-step_select]:min-h-10 [&_.catalog-import-step_select]:w-full [&_.catalog-import-step_select]:min-w-0 [&_.catalog-import-step_select]:rounded-[0.55rem] [&_.catalog-import-step_select]:border [&_.catalog-import-step_select]:border-[var(--border,#dcd9e7)] [&_.catalog-import-step_select]:bg-white [&_.catalog-import-step_select]:px-[0.6rem] [&_.catalog-import-step_select]:py-[0.45rem] [&_.catalog-import-step_table]:min-w-[62rem] [&_.catalog-import-step_td_input]:min-w-[8rem] [&_.catalog-import-step_td_select]:min-w-[8rem]`}
      hidden={hidden}
    >
      <header>
        <div>
          <h2>
            {t('Đồng bộ & đối soát tồn sàn TikTok Shop', 'TikTok Shop stock sync & reconciliation')}
          </h2>
          <p className={INV.panelNote}>
            {t(
              'Đối chiếu tồn sàn với tồn khả dụng trong kho và quản lý tồn đệm an toàn.',
              'Compare marketplace stock with warehouse availability and configure safety buffers.',
            )}
          </p>
        </div>
        <div className={INV.actions}>
          {admin && (
            <button
              type="button"
              className="button button-secondary"
              onClick={() => setWizardOpen(true)}
            >
              {t('Kéo sản phẩm & tồn từ sàn', 'Import products & stock')}
            </button>
          )}
          <button
            type="button"
            className="button button-secondary"
            disabled={loading}
            onClick={() => void refresh()}
          >
            <RefreshCw size={15} /> {t('Tải lại', 'Refresh')}
          </button>
        </div>
      </header>
      {error && (
        <p className={INV.error} role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p className={INV.success} role="status">
          {notice}
        </p>
      )}
      {riskCount > 0 && (
        <p className={INV.error} role="alert">
          <AlertTriangle size={16} />
          {t(
            `${riskCount} SKU có nguy cơ bán lố trên sàn.`,
            `${riskCount} SKUs risk overselling on the marketplace.`,
          )}
        </p>
      )}
      {loading ? (
        <p role="status">
          {t('Đang tải đối soát tồn sàn…', 'Loading marketplace reconciliation…')}
        </p>
      ) : report?.shops.length ? (
        report.shops.map((shop) => (
          <MarketplaceShopCard
            key={shop.shopId}
            shop={shop}
            rows={report.variants.filter((row) => row.shopId === shop.shopId)}
            savedPolicy={report.policies.find((policy) => policy.shopId === shop.shopId)}
            warehouses={warehouses}
            canStage={canStage}
            canManage={admin}
            busy={busy}
            onBusy={setBusy}
            onError={setError}
            onNotice={setNotice}
            onChanged={() => {
              void refresh()
              onChanged?.()
            }}
          />
        ))
      ) : (
        <p className={INV.panelNote}>
          {t(
            'Chưa có TikTok Shop được kết nối hoặc chưa đồng bộ danh mục.',
            'No TikTok Shops connected or catalog not synced yet.',
          )}
        </p>
      )}
      {wizardOpen && (
        <MarketplaceBootstrapWizard
          shops={report?.shops ?? []}
          warehouses={warehouses}
          categories={categories}
          close={() => setWizardOpen(false)}
          onStaged={(id) => {
            setWizardOpen(false)
            setNotice(t(`Đã tạo lô ${id} chờ duyệt.`, `Batch ${id} is awaiting approval.`))
            void refresh()
            onChanged?.()
          }}
        />
      )}
    </section>
  )
}
