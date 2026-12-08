import { Panel, Table } from './ui/InventoryPrimitives'
import type { useInventoryDerived } from './useInventoryDerived'
import type { useInventoryPageController } from './useInventoryPageController'

type Controller = ReturnType<typeof useInventoryPageController>
type Derived = ReturnType<typeof useInventoryDerived>

export function SetupPanels({ controller, derived }: { controller: Controller; derived: Derived }) {
  const { data, t, tab, busy, loading, inventoryEnabled, setConfigOpen, setEditRecord, setForm } =
    controller
  const { skus, empty } = derived
  const can = (action: string) => Boolean(data?.permissions.includes(action))
  if (!data) return null
  const actionButton = (kind: Parameters<typeof setForm>[0], action: string, label: string) =>
    can(action) && (
      <button
        className="button button-secondary"
        disabled={busy || loading || !inventoryEnabled}
        onClick={() => setForm(kind)}
      >
        {label}
      </button>
    )
  return (
    <>
      {tab === 'warehouses' && (
        <>
          <Panel
            title={t('Cấu hình doanh nghiệp', 'Business configuration')}
            action={
              can('config.update') && (
                <button
                  className="button button-secondary"
                  disabled={busy || loading}
                  onClick={() => setConfigOpen(true)}
                >
                  {t('Chỉnh cấu hình kho', 'Edit inventory configuration')}
                </button>
              )
            }
          >
            <p className="inv-note inv-panel-note">
              {t('Phân hệ kho', 'Inventory module')}:{' '}
              <strong>
                {inventoryEnabled ? t('Đang bật', 'Enabled') : t('Đang tắt', 'Disabled')}
              </strong>{' '}
              · {t('Nhiều kho', 'Multiple warehouses')}:{' '}
              <strong>
                {data.tenant.config.multiWarehouseEnabled !== false
                  ? t('Đang bật', 'Enabled')
                  : t('Đang tắt', 'Disabled')}
              </strong>{' '}
              · {t('Cảnh báo tồn lâu sau', 'Stale stock after')}{' '}
              <strong>{String(data.tenant.config.staleDays ?? 90)}</strong> {t('ngày', 'days')}.{' '}
              {t(
                'Tắt phân hệ sẽ chặn thao tác nghiệp vụ; người có quyền cấu hình có thể bật lại.',
                'Disabling the module blocks inventory mutations; users with configuration permission can re-enable it.',
              )}
            </p>
          </Panel>
          <Panel
            title={t('Kho và vị trí lưu trữ', 'Warehouses and storage locations')}
            action={
              <div className="inv-actions">
                {actionButton('location', 'location.create', t('Thêm vị trí', 'Add location'))}
                {actionButton('warehouse', 'warehouse.create', t('Tạo kho', 'Create warehouse'))}
              </div>
            }
          >
            <Table
              columns={[
                t('Mã kho', 'Code'),
                t('Tên / địa chỉ', 'Name / address'),
                t('Vị trí', 'Locations'),
                t('Trạng thái', 'Status'),
                t('Thao tác', 'Actions'),
              ]}
              empty={!data.warehouses.length ? empty : undefined}
            >
              {data.warehouses.map((warehouse) => (
                <tr key={warehouse.id}>
                  <td>{warehouse.code}</td>
                  <td>
                    <strong>{warehouse.name}</strong>
                    <small>{warehouse.address || '—'}</small>
                  </td>
                  <td>
                    {data.locations
                      .filter((location) => location.warehouseId === warehouse.id)
                      .map((location) => location.code)
                      .join(', ') || '—'}
                  </td>
                  <td>
                    {warehouse.active ? t('Hoạt động', 'Active') : t('Ngừng hoạt động', 'Inactive')}
                  </td>
                  <td>
                    {can('warehouse.update') && (
                      <button
                        className="button button-secondary"
                        disabled={busy || loading || !inventoryEnabled}
                        onClick={() => setEditRecord({ kind: 'warehouse', id: warehouse.id })}
                      >
                        {t('Sửa kho', 'Edit warehouse')}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </Table>
          </Panel>
          <Panel
            title={t('Danh tính SKU dùng trong kho', 'Inventory SKU identities')}
            action={actionButton('sku', 'sku.create', t('Đăng ký SKU', 'Register SKU'))}
          >
            <p className="inv-note inv-panel-note">
              {t(
                'Danh tính hàng hóa cho giao dịch kho. Danh mục sản phẩm, biến thể và thuộc tính động thuộc giai đoạn Sản phẩm.',
                'Item identities for inventory transactions. Product catalog, variants and dynamic attributes belong to the Product phase.',
              )}
            </p>
            <Table
              columns={[
                'SKU',
                t('Tên hàng', 'Item name'),
                t('Nhóm', 'Category'),
                t('Định mức min / max', 'Min / max'),
                'Serial',
                t('Trạng thái', 'Status'),
                t('Thao tác', 'Actions'),
              ]}
              empty={!skus.length ? empty : undefined}
            >
              {skus.map((sku) => (
                <tr key={sku.id}>
                  <td>{sku.sku}</td>
                  <td>
                    {sku.name}
                    <small>{sku.unit}</small>
                  </td>
                  <td>{sku.category || '—'}</td>
                  <td>
                    {sku.reorderPoint} / {sku.maxStock}
                  </td>
                  <td>
                    {sku.serialTracked
                      ? t('Bắt buộc', 'Required')
                      : t('Không theo dõi', 'Not tracked')}
                  </td>
                  <td>
                    {sku.active ? t('Hoạt động', 'Active') : t('Ngừng hoạt động', 'Inactive')}
                  </td>
                  <td>
                    {can('sku.update') && (
                      <button
                        className="button button-secondary"
                        disabled={busy || loading || !inventoryEnabled}
                        onClick={() => setEditRecord({ kind: 'sku', id: sku.id })}
                      >
                        {t('Sửa SKU', 'Edit SKU')}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </Table>
          </Panel>
          <Panel
            title={t('Nhà cung cấp', 'Suppliers')}
            action={actionButton(
              'supplier',
              'supplier.create',
              t('Thêm nhà cung cấp', 'Add supplier'),
            )}
          >
            <Table
              columns={[
                t('Mã', 'Code'),
                t('Tên', 'Name'),
                t('Liên hệ', 'Contact'),
                t('Trạng thái', 'Status'),
                t('Thao tác', 'Actions'),
              ]}
              empty={!data.suppliers.length ? empty : undefined}
            >
              {data.suppliers.map((supplier) => (
                <tr key={supplier.id}>
                  <td>{supplier.code}</td>
                  <td>{supplier.name}</td>
                  <td>
                    {supplier.phone || '—'}
                    <small>{supplier.email}</small>
                  </td>
                  <td>
                    {supplier.active !== false && supplier.active !== 0
                      ? t('Hoạt động', 'Active')
                      : t('Ngừng hoạt động', 'Inactive')}
                  </td>
                  <td>
                    {can('supplier.update') && (
                      <button
                        className="button button-secondary"
                        disabled={busy || loading || !inventoryEnabled}
                        onClick={() => setEditRecord({ kind: 'supplier', id: supplier.id })}
                      >
                        {t('Sửa nhà cung cấp', 'Edit supplier')}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </Table>
          </Panel>
        </>
      )}
    </>
  )
}
