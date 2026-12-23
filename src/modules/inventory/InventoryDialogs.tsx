import { CatalogDialog } from './CatalogDialog'
import { Modal } from '../../components/shared'
import { useNavigate } from 'react-router-dom'
import { money } from '../../lib/operationDomain'
import {
  CountRecordForm,
  DocumentForm,
  InventoryConfigForm,
  SetupForm,
  SimpleCommandForm,
} from './InventoryForms'
import {
  PurchaseOrderCreateForm,
  PurchaseOrderReceiveForm,
  RestockRequestCreateForm,
} from './PurchaseOrderForms'
import ProductImportForm from './ProductImportForm'
import { Table } from './ui/InventoryPrimitives'
import type { useInventoryDerived } from './useInventoryDerived'
import type { useInventoryPageController } from './useInventoryPageController'
import type { CategoryBranch } from '../../types/productCatalog'
import { INV } from '../../components/inventoryShellClasses'

type Controller = ReturnType<typeof useInventoryPageController>
type Derived = ReturnType<typeof useInventoryDerived>

export function InventoryDialogs({
  controller,
  derived,
  categories,
}: {
  controller: Controller
  derived: Derived
  categories: CategoryBranch[]
}) {
  const navigate = useNavigate()
  const {
    data,
    t,
    locale,
    form,
    setForm,
    editRecord,
    setEditRecord,
    configOpen,
    setConfigOpen,
    purchaseOrderCreateOpen,
    setPurchaseOrderCreateOpen,
    restockRequestCreateOpen,
    setRestockRequestCreateOpen,
    restockRequestForOrder,
    setRestockRequestForOrder,
    purchaseOrderReceive,
    setPurchaseOrderReceive,
    productImportOpen,
    setProductImportOpen,
    recordCount,
    setRecordCount,
    warrantyChange,
    setWarrantyChange,
    qualityChange,
    setQualityChange,
    selectedDocument,
    setSelectedDocument,
    run,
  } = controller
  const { canCreateStandaloneReceipt, skuName, statusName, typeName, warehouseName } = derived
  if (!data) return null
  return (
    <>
      {form === 'document' && (
        <CatalogDialog data={data} close={() => setForm(null)}>
          {(catalog) => (
            <DocumentForm
              data={catalog}
              run={run}
              onClose={() => setForm(null)}
              canCreateStandaloneReceipt={canCreateStandaloneReceipt}
            />
          )}
        </CatalogDialog>
      )}
      {form === 'reservation' && (
        <CatalogDialog data={data} close={() => setForm(null)}>
          {(catalog) => (
            <SetupForm kind="reservation" data={catalog} run={run} onClose={() => setForm(null)} />
          )}
        </CatalogDialog>
      )}
      {form && form !== 'document' && form !== 'reservation' && (
        <SetupForm kind={form} data={data} run={run} onClose={() => setForm(null)} />
      )}
      {editRecord && (
        <SetupForm
          key={`${editRecord.kind}-${editRecord.id}`}
          kind={editRecord.kind}
          recordId={editRecord.id}
          data={data}
          run={run}
          onClose={() => setEditRecord(null)}
        />
      )}
      {configOpen && (
        <InventoryConfigForm data={data} run={run} onClose={() => setConfigOpen(false)} />
      )}
      {purchaseOrderCreateOpen && (
        <CatalogDialog data={data} close={() => setPurchaseOrderCreateOpen(false)}>
          {(catalog) => (
            <PurchaseOrderCreateForm
              data={catalog}
              request={restockRequestForOrder ?? undefined}
              run={run}
              onClose={() => {
                setPurchaseOrderCreateOpen(false)
                setRestockRequestForOrder(null)
              }}
            />
          )}
        </CatalogDialog>
      )}
      {restockRequestCreateOpen && (
        <CatalogDialog availability data={data} close={() => setRestockRequestCreateOpen(false)}>
          {(catalog) => (
            <RestockRequestCreateForm
              data={catalog}
              run={run}
              onClose={() => setRestockRequestCreateOpen(false)}
            />
          )}
        </CatalogDialog>
      )}
      {purchaseOrderReceive && (
        <PurchaseOrderReceiveForm
          key={purchaseOrderReceive.id}
          data={data}
          purchaseOrder={purchaseOrderReceive}
          run={run}
          onClose={() => setPurchaseOrderReceive(null)}
          onReceiptCreated={() => {
            navigate('/inventory/documents')
          }}
        />
      )}
      {productImportOpen && (
        <CatalogDialog data={data} close={() => setProductImportOpen(false)}>
          {(catalog) => (
            <ProductImportForm
              data={catalog}
              categories={categories}
              onClose={() => setProductImportOpen(false)}
            />
          )}
        </CatalogDialog>
      )}
      {recordCount && (
        <CountRecordForm
          count={recordCount}
          data={data}
          run={run}
          onClose={() => setRecordCount(null)}
        />
      )}
      {warrantyChange && (
        <SimpleCommandForm
          title={t('Cập nhật bảo hành', 'Update warranty')}
          action="warranty.transition"
          run={run}
          onClose={() => setWarrantyChange(null)}
          fields={[
            {
              name: 'status',
              label: t('Trạng thái tiếp theo', 'Next status'),
              type: 'select',
              required: true,
              options: [
                { value: 'received', label: t('Đã tiếp nhận', 'Received') },
                { value: 'repairing', label: t('Đang sửa', 'Repairing') },
                { value: 'completed', label: t('Đã sửa xong', 'Completed') },
                { value: 'returned', label: t('Đã trả khách', 'Returned to customer') },
                { value: 'rejected', label: t('Từ chối', 'Rejected') },
              ].filter((option) => {
                const current =
                  data.warranties.find((item) => item.id === warrantyChange)?.status ?? ''
                const transitions: Record<string, string[]> = {
                  received: ['repairing', 'rejected', 'returned'],
                  repairing: ['completed', 'rejected'],
                  completed: ['returned'],
                  rejected: ['returned'],
                }
                return transitions[current]?.includes(option.value)
              }),
            },
            {
              name: 'note',
              label: t('Nội dung xử lý', 'Resolution note'),
              type: 'textarea',
              required: true,
            },
          ]}
          transform={(values) => ({ ...values, id: warrantyChange })}
        />
      )}
      {qualityChange && (
        <SimpleCommandForm
          title={`${t('Phân loại tồn', 'Classify stock')} · ${skuName(qualityChange.skuId)}`}
          action="quality.reclassify"
          run={run}
          onClose={() => setQualityChange(null)}
          fields={[
            {
              name: 'from',
              label: t('Từ nhóm', 'From bucket'),
              type: 'select',
              required: true,
              options: [
                { value: 'available', label: t('Khả dụng', 'Available') },
                { value: 'damaged', label: t('Hàng lỗi', 'Damaged') },
                { value: 'warranty', label: t('Bảo hành', 'Warranty') },
              ],
            },
            {
              name: 'to',
              label: t('Sang nhóm', 'To bucket'),
              type: 'select',
              required: true,
              options: [
                { value: 'available', label: t('Khả dụng', 'Available') },
                { value: 'damaged', label: t('Hàng lỗi', 'Damaged') },
                { value: 'warranty', label: t('Bảo hành', 'Warranty') },
              ],
            },
            {
              name: 'quantity',
              label: t('Số lượng', 'Quantity'),
              type: 'number',
              min: 1,
              initial: '1',
              required: true,
            },
            {
              name: 'reason',
              label: t('Lý do (ít nhất 5 ký tự)', 'Reason (at least 5 characters)'),
              required: true,
            },
            ...(data.skus.find((sku) => sku.id === qualityChange.skuId)?.serialTracked
              ? [
                  {
                    name: 'serialNumbers',
                    label: t('Serial, mỗi dòng một mã', 'Serials, one per line'),
                    type: 'textarea' as const,
                    required: true,
                  },
                ]
              : []),
          ]}
          transform={(values) => ({
            ...values,
            ...(typeof values.serialNumbers === 'string'
              ? {
                  serialNumbers: values.serialNumbers
                    .split(/[\n,;]+/)
                    .map((value) => value.trim())
                    .filter(Boolean),
                }
              : {}),
            warehouseId: qualityChange.warehouseId,
            locationId: qualityChange.locationId,
            skuId: qualityChange.skuId,
          })}
        />
      )}
      {selectedDocument && (
        <Modal
          title={`${selectedDocument.number} · ${typeName(selectedDocument.type)}`}
          wide
          onClose={() => setSelectedDocument(null)}
        >
          <div className="modal-body">
            <p className={INV.note}>
              {warehouseName(selectedDocument.warehouseId)}
              {selectedDocument.targetWarehouseId
                ? ` → ${warehouseName(selectedDocument.targetWarehouseId)}`
                : ''}{' '}
              · {statusName(selectedDocument.status)}
            </p>
            <p className={INV.note}>
              {selectedDocument.reason || selectedDocument.reference || '—'}
            </p>
            <Table
              layout="operations"
              columns={[
                'SKU',
                t('Số lượng', 'Quantity'),
                t('Giá trị ghi sổ', 'Posted value'),
                t('Số sê-ri', 'Serial number'),
              ]}
            >
              {selectedDocument.lines.map((line) => (
                <tr key={line.id}>
                  <td>{skuName(line.skuId)}</td>
                  <td>{line.quantity}</td>
                  <td>
                    {line.inventoryValue === null
                      ? t('Chưa ghi sổ', 'Not posted')
                      : money(line.inventoryValue, locale)}
                  </td>
                  <td>{line.serialNumbers.join(', ') || '—'}</td>
                </tr>
              ))}
            </Table>
          </div>
        </Modal>
      )}
    </>
  )
}
