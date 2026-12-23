import { Package, Search, ShoppingBag } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { ConversationSalesViewState } from './useConversationSalesModel'
import { SALES } from '../inboxSalesClasses'

export function renderSalesAnalysisControls(model: ConversationSalesViewState) {
  const {
    t,
    locale,
    analysis,
    stale,
    inventoryProducts,
    linked,
    analyze,
    openOrder,
    summary,
    statusLabel,
  } = model
  return (
    <>
      <div className={SALES.analysisControls}>
        <span className={SALES.mode}>
          {t('Đối chiếu từ khóa trong tin nhắn', 'Match keywords in customer messages')}
        </span>
        <button
          className="button button-secondary"
          disabled={inventoryProducts.length === 0}
          onClick={analyze}
        >
          <Search size={13} />
          {analysis
            ? t('Tìm lại sản phẩm', 'Search again')
            : t('Tìm sản phẩm trong tin nhắn', 'Find products in messages')}
        </button>
      </div>
      {!inventoryProducts.length && (
        <p className={SALES.warning} role="status">
          {t(
            'Chưa có sản phẩm đang kinh doanh với giá bán đã thiết lập trong kho.',
            'There are no active inventory products with a selling price set.',
          )}
        </p>
      )}
      {!analysis && inventoryProducts.length > 0 && (
        <p className={SALES.muted}>
          {t(
            'Gợi ý chỉ dùng sản phẩm có giá bán trong danh mục kho. Kiểm tra đơn trước khi lưu.',
            'Suggestions use only products with an inventory selling price. Review each order before saving.',
          )}
        </p>
      )}
      {stale && (
        <p className={SALES.warning} role="status">
          {t(
            'Hội thoại đã thay đổi. Phân tích lại để cập nhật nhu cầu mới nhất.',
            'The conversation has changed. Analyze again for the latest request.',
          )}
        </p>
      )}
      {analysis && !stale && (
        <div className="purchase-result">
          <strong
            className={analysis.intent === 'purchase' ? SALES.intentPurchase : SALES.intentBase}
          >
            {summary[analysis.intent]}
          </strong>
          <p>{analysis.summary}</p>
          {analysis.items.map((item) => {
            const product = inventoryProducts.find((record) => record.id === item.productId)
            if (!product) return null
            return (
              <article className={SALES.product} key={item.productId}>
                <Package size={15} />
                <div>
                  <strong>{product.name}</strong>
                  <small>
                    {product.sku} ·{' '}
                    {new Intl.NumberFormat(locale === 'vi' ? 'vi-VN' : 'en-GB').format(
                      product.price,
                    )}{' '}
                    VND · {t(`Còn ${product.stock}`, `${product.stock} available`)}
                  </small>
                  <span>
                    {t('Số lượng', 'Quantity')}:{' '}
                    {item.quantity ?? t('Chưa rõ — cần nhập', 'Unknown — enter manually')} ·{' '}
                    {item.confidence === 'high'
                      ? t('Có lời đề nghị mua', 'Explicit request')
                      : t('Cần xác nhận nhu cầu', 'Confirm intent')}
                  </span>
                  <blockquote>“{item.quote}”</blockquote>
                  {(product.stock === 0 ||
                    (item.quantity !== null && item.quantity > product.stock)) && (
                    <p className={SALES.warning}>
                      {t(
                        'Tồn khả dụng chưa đủ. Đơn nháp chưa giữ kho.',
                        'Available stock is insufficient. Draft orders do not reserve inventory.',
                      )}
                    </p>
                  )}
                </div>
              </article>
            )
          })}
          {!analysis.items.length && (
            <p className={SALES.muted}>
              {t(
                'Chưa đủ thông tin để điền sản phẩm. Bạn vẫn có thể chọn sản phẩm thủ công.',
                'There is not enough information to fill products. You can still select products manually.',
              )}
            </p>
          )}
          {analysis.items.length > 0 && ['purchase', 'inquiry'].includes(analysis.intent) && (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button className="button button-primary" onClick={() => openOrder(true)}>
                <ShoppingBag size={14} />
                {t('Điền đơn từ gợi ý', 'Fill order from suggestions')}
              </button>
            </div>
          )}
        </div>
      )}
      <div className={SALES.linkedOrders}>
        <strong>
          {t('Đơn của hội thoại này', 'Orders in this conversation')} <span>{linked.length}</span>
        </strong>
        {linked.map((order) => (
          <Link key={order.id} to="/orders">
            <span>
              {order.number} · {statusLabel(order.status)}
            </span>
            <strong>
              {new Intl.NumberFormat(locale === 'vi' ? 'vi-VN' : 'en-GB').format(
                order.lines.reduce((sum, line) => sum + line.quantity * line.unitPrice, 0),
              )}{' '}
              VND
            </strong>
          </Link>
        ))}
        {!linked.length && (
          <p className={SALES.muted}>{t('Chưa có đơn liên kết.', 'No linked orders yet.')}</p>
        )}
      </div>
    </>
  )
}
