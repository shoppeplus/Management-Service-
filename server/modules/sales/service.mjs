import { randomUUID } from 'node:crypto'
import { hasPermissionAsync, SALES_ACTIONS } from '../../access-control.mjs'
import { createAsyncDatabase } from '../../lib/async-database.mjs'
import { createBusinessDataScopeAsync } from '../../lib/business-data-scope-async.mjs'
import { createSalesRepository } from './repository.mjs'
import { createSalesOrderCommands } from './order-commands.mjs'
import { createSalesFulfillmentCommands } from './fulfillment-commands.mjs'
import { createSalesReturnCommands } from './return-commands.mjs'
import { createSalesSnapshot } from './snapshot.mjs'
import { fail, salesPermissions } from './helpers.mjs'
import { parseSalesCommand } from './schema.mjs'

export { SALES_ACTIONS, salesPermissions }

export function createSales(db, { executeInventory, now = () => new Date() } = {}) {
  if (typeof executeInventory !== 'function')
    throw new TypeError('createSales requires an inventory executor')
  const asyncDb = createAsyncDatabase(db)
  const repo = createSalesRepository(asyncDb)
  const businessDataScope = createBusinessDataScopeAsync(asyncDb)
  const stamp = () => now().toISOString()
  const tenant = (actor) => {
    if (!actor || typeof actor.tenantId !== 'string' || typeof actor.userId !== 'string')
      fail('UNAUTHENTICATED', 'Cần đăng nhập để thao tác đơn hàng.', 401)
    return actor.tenantId
  }
  const authorize = async (actor, action) => {
    const tenantId = tenant(actor)
    const user = await repo.userRole(tenantId, actor.userId)
    if (!user || (actor.role !== undefined && actor.role !== user.role))
      fail('FORBIDDEN', 'Người dùng không có quyền truy cập doanh nghiệp này.', 403)
    if (action && !(await hasPermissionAsync(asyncDb, tenantId, actor.userId, user.role, action)))
      fail('FORBIDDEN', 'Vai trò của bạn không được thực hiện thao tác đơn hàng này.', 403)
    const config = await repo.tenantConfig(tenantId)
    if (action && config && JSON.parse(config.config_json).inventoryEnabled === false)
      fail('MODULE_DISABLED', 'Phân hệ kho đang tắt trong cấu hình doanh nghiệp.', 403)
    return { ...actor, role: user.role }
  }
  const order = async (actor, id) =>
    (await repo.order(tenant(actor), id)) ??
    fail('NOT_FOUND', 'Đơn bán không tồn tại trong doanh nghiệp.', 404)
  const warehouse = async (actor, id) =>
    (await repo.warehouse(tenant(actor), id)) ??
    fail('NOT_FOUND', 'Kho không tồn tại hoặc đã ngừng hoạt động.', 404)
  const roleAllowed = async (actor, action) => {
    if (!(await hasPermissionAsync(asyncDb, actor.tenantId, actor.userId, actor.role, action)))
      fail('FORBIDDEN', 'Vai trò của bạn không được thực hiện thao tác đơn hàng này.', 403)
  }
  const context = {
    db: asyncDb,
    repo,
    executeInventory,
    tenant,
    order,
    warehouse,
    stamp,
    newId: () => randomUUID(),
  }
  const orders = createSalesOrderCommands(context)
  const fulfillment = createSalesFulfillmentCommands(context)
  const returns = createSalesReturnCommands(context)

  async function execute(actor, action, input) {
    if (!SALES_ACTIONS.includes(action))
      fail('UNKNOWN_ACTION', 'Thao tác đơn hàng không được hỗ trợ.', 404)
    const authorized = await authorize(actor, action)
    await roleAllowed(authorized, action)
    const parsed = action === 'salesOrder.create' ? input : parseSalesCommand(action, input)
    if (action === 'salesOrder.create') return orders.create(authorized, parsed)
    const { tenantId } = authorized
    if (
      (action === 'salesOrder.cancel' || action === 'salesOrder.fulfill') &&
      (await repo.get(
        "SELECT id FROM shipments WHERE tenant_id=? AND sales_order_id=? AND status='ready'",
        tenantId,
        parsed.id,
      ))
    )
      fail('SHIPMENT_PENDING', 'Hãy xử lý phiếu vận chuyển đang chờ lấy hàng trước.', 409)

    if (
      action === 'salesOrder.return' &&
      (await repo.get(
        "SELECT id FROM shipments WHERE tenant_id=? AND sales_order_id=? AND status IN ('in_transit','exception')",
        tenantId,
        parsed.id,
      ))
    )
      fail('SHIPMENT_PENDING', 'Hãy cập nhật phiếu vận chuyển trước khi nhận hàng trả.', 409)
    const handler = {
      'salesOrder.confirm': orders.confirm,
      'salesOrder.cancel': orders.cancel,
      'salesOrder.fulfill': fulfillment.fulfill,
      'salesOrder.return': returns.returnStock,
    }[action]
    const result = await handler(authorized, parsed)
    // Stay inside the inventory transaction. Partial returns leave the delivery status intact.
    const current = await order(authorized, result.id)
    if (action !== 'salesOrder.return' || current.status === 'returned') {
      await repo.run(
        'UPDATE sales_order_contexts SET fulfillment_status=?,updated_at=? WHERE tenant_id=? AND sales_order_id=?',
        current.status === 'fulfilled' ? 'shipped' : current.status,
        current.updated_at,
        tenantId,
        result.id,
      )
    }
    return result
  }

  return {
    supports: (action) => SALES_ACTIONS.includes(action),
    execute,
    snapshot: createSalesSnapshot({ repo, businessDataScope, authorize, tenant }),
  }
}
