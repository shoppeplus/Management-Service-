import { CheckCheck, Package } from 'lucide-react'
import { Panel } from '../DashboardCharts'
import type { DashboardPageViewState } from './useDashboardPageModel'
export function DashboardStockPanel({ model }: { model: DashboardPageViewState }) {
  const { t, overview } = model
  return (
    <Panel
      title={t('Lưu ý tồn kho', 'Stock watch')}
      description={t(
        'Sản phẩm còn tối đa 10 đơn vị ở thời điểm hiện tại.',
        'Products with 10 or fewer units currently in stock.',
      )}
      className="dashboard-stock"
      action={
        <span
          className={`dashboard-stock-count ${overview.workload.lowStockProducts.length ? 'has-items' : ''}`}
        >
          <Package size={15} />
          {overview.workload.lowStockProducts.length} {t('sản phẩm', 'products')}
        </span>
      }
    >
      {overview.workload.lowStockProducts.length ? (
        <>
          <div className="dashboard-stock-grid">
            {overview.workload.lowStockProducts.slice(0, 6).map((product) => (
              <article key={product.id}>
                <span
                  className={`dashboard-stock-indicator ${product.stock === 0 ? 'is-empty' : ''}`}
                >
                  <Package size={18} />
                </span>
                <div>
                  <strong>{product.name}</strong>
                  <small>{product.sku}</small>
                </div>
                <span className={`dashboard-stock-value ${product.stock === 0 ? 'is-empty' : ''}`}>
                  {product.stock === 0
                    ? t('Hết hàng', 'Out of stock')
                    : `${product.stock} ${product.unit || t('đơn vị', 'units')}`}
                </span>
              </article>
            ))}
          </div>
          {overview.workload.lowStockProducts.length > 6 && (
            <p className="dashboard-panel-note">
              {t(
                `Và ${overview.workload.lowStockProducts.length - 6} sản phẩm khác cần kiểm tra tồn kho.`,
                `And ${overview.workload.lowStockProducts.length - 6} more products need a stock check.`,
              )}
            </p>
          )}
        </>
      ) : (
        <div className="dashboard-stock-clear">
          <CheckCheck size={19} />
          <span>
            {t(
              'Tồn kho đang ổn định. Chưa có sản phẩm ở mức cảnh báo.',
              'Stock looks healthy. No products are below the alert threshold.',
            )}
          </span>
        </div>
      )}
    </Panel>
  )
}
