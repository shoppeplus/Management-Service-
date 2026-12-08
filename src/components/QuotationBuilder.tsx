import { Modal } from './shared'
import '../quotation.css'
import { useQuotationBuilderModel } from './quotation/editor/useQuotationBuilderModel'
import { renderQuotationBuilder } from './quotation/editor/renderQuotationBuilder'
import type { Props } from './quotation/editor/quotationEditorTypes'

export default function QuotationBuilder({
  customer,
  conversation,
  initialWarehouseId = '',
  expectedScope,
  onSessionExpired,
  onClose,
  onNotify,
}: Props) {
  const model = useQuotationBuilderModel({
    customer,
    conversation,
    initialWarehouseId,
    expectedScope,
    onSessionExpired,
    onClose,
    onNotify,
  })
  const { t, exportLock } = model
  return (
    <Modal
      title={t('Tạo báo giá sản phẩm', 'Create product quotation')}
      wide
      onClose={() => {
        if (!exportLock.current) onClose()
      }}
    >
      {renderQuotationBuilder(model)}
    </Modal>
  )
}
