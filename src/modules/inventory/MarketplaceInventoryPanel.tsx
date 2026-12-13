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
import './marketplace-inventory.css'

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
    <section className="inv-panel marketplace-inventory-panel" hidden={hidden}>
      <header>
        <div>
          <h2>
            {t('Đồng bộ & đối soát tồn sàn TikTok Shop', 'TikTok Shop stock sync & reconciliation')}
          </h2>
          <p className="inv-panel-note">
            {t(
              'Đối chiếu tồn sàn với tồn khả dụng trong kho và quản lý tồn đệm an toàn.',
              'Compare marketplace stock with warehouse availability and configure safety buffers.',
            )}
          </p>
        </div>
        <div className="inv-actions">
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
        <p className="inv-error" role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p className="inv-success" role="status">
          {notice}
        </p>
      )}
      {riskCount > 0 && (
        <p className="inv-error" role="alert">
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
        <p className="inv-panel-note">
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
