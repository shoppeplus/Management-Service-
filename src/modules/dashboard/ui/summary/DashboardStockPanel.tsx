import { CheckCheck, Package } from 'lucide-react'
import { Panel } from '../DashboardCharts'
import { DB } from '../classes'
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
          className={`${DB.stockCount} ${overview.workload.lowStockProducts.length ? DB.stockCountHasItems : ''}`}
        >
          <Package size={15} />
          {overview.workload.lowStockProducts.length} {t('sản phẩm', 'products')}
        </span>
      }
    >
      {overview.workload.lowStockProducts.length ? (
        <>
          <div className={DB.stockGrid}>
            {overview.workload.lowStockProducts.slice(0, 6).map((product) => (
              <article key={product.id}>
                <span
                  className={`${DB.stockIndicator} ${product.stock === 0 ? DB.stockIndicatorEmpty : ''}`}
                >
                  <Package size={18} />
                </span>
                <div>
                  <strong>{product.name}</strong>
                  <small>{product.sku}</small>
                </div>
                <span
                  className={`${DB.stockValue} ${product.stock === 0 ? DB.stockValueEmpty : ''}`}
                >
                  {product.stock === 0
                    ? t('Hết hàng', 'Out of stock')
                    : `${product.stock} ${product.unit || t('đơn vị', 'units')}`}
                </span>
              </article>
            ))}
          </div>
          {overview.workload.lowStockProducts.length > 6 && (
            <p className={DB.panelNote}>
              {t(
                `Và ${overview.workload.lowStockProducts.length - 6} sản phẩm khác cần kiểm tra tồn kho.`,
                `And ${overview.workload.lowStockProducts.length - 6} more products need a stock check.`,
              )}
            </p>
          )}
        </>
      ) : (
        <div className={DB.stockClear}>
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
