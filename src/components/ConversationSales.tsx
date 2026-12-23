import { CheckCircle2, LoaderCircle, Plus, RefreshCw, ShoppingBag } from 'lucide-react'
import { SalesOrderCreateForm } from './SalesOrderCreateForm'
import { Modal } from './shared'
import { useConversationSalesModel } from './sales/useConversationSalesModel'
import { renderSalesAnalysisControls } from './sales/renderSalesAnalysisControls'
import type { Props } from './sales/Props'
import { SALES } from './inboxSalesClasses'

export default function ConversationSales({ conversation, customer, onNotify, onClose }: Props) {
  const model = useConversationSalesModel({ conversation, customer, onNotify, onClose })
  const { t, data, loading, error, form, setForm, setCreatedId, created, load, openOrder, run } =
    model
  if (form && data) {
    return (
      <SalesOrderCreateForm
        data={data}
        run={run}
        initialCustomerReference={`${customer.name} (${customer.id})`}
        initialReference={`conversation:${conversation.id}`}
        initialNote={form.note}
        initialLines={form.lines}
        formClassName={SALES.orderForm}
        modalClassName={SALES.orderModal}
        onClose={() => setForm(null)}
        onCreated={(id) => {
          setCreatedId(id)
          setForm(null)
        }}
      />
    )
  }
  return (
    <Modal title={t('Tạo đơn nhanh', 'Quick order')} onClose={onClose}>
      <div className={SALES.dialog}>
        <div className={SALES.heading}>
          <div className={SALES.customerContext}>
            <ShoppingBag size={18} />
            <div>
              <strong>{customer.name}</strong>
              <p>
                {t('Lên đơn gắn với hội thoại này', 'Create an order linked to this conversation')}
              </p>
            </div>
          </div>
          <button
            className="button button-primary sales-quick-create"
            disabled={loading || !data || !data.permissions.includes('salesOrder.create')}
            onClick={() => openOrder(false)}
          >
            <Plus size={14} />
            {t('Tạo đơn thủ công', 'Create order manually')}
          </button>
        </div>
        {created && (
          <div className={SALES.created} role="status">
            <CheckCircle2 size={15} />
            <span>
              {t('Đã tạo đơn nháp', 'Draft created')} <strong>{created.number}</strong>
            </span>
          </div>
        )}
        <div className={SALES.body}>
          {loading && (
            <p className={SALES.muted} role="status">
              <LoaderCircle size={13} className="spin" />
              {t(
                'Đang tải sản phẩm và đơn hàng từ kho…',
                'Loading products and orders from inventory…',
              )}
            </p>
          )}
          {data && renderSalesAnalysisControls(model)}
          {error && (
            <div className={SALES.warning} role="alert">
              <p>{error}</p>
              <button
                className="button button-secondary"
                disabled={loading}
                onClick={() => void load()}
              >
                <RefreshCw size={12} />
                {t('Tải lại dữ liệu', 'Reload data')}
              </button>
            </div>
          )}
        </div>
      </div>
    </Modal>
  )
}
