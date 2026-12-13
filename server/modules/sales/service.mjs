import { randomUUID } from 'node:crypto'
import { hasPermission, SALES_ACTIONS } from '../../access-control.mjs'
import { createBusinessDataScope } from '../../lib/business-data-scope.mjs'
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
    throw new TypeError('createSales requires a synchronous raw inventory executor')
  const repo = createSalesRepository(db)
  const businessDataScope = createBusinessDataScope(db)
  const stamp = () => now().toISOString()
  const tenant = (actor) => {
    if (!actor || typeof actor.tenantId !== 'string' || typeof actor.userId !== 'string')
      fail('UNAUTHENTICATED', 'Cần đăng nhập để thao tác đơn hàng.', 401)
    return actor.tenantId
  }
  const authorize = (actor, action) => {
    const tenantId = tenant(actor)
    const user = repo.userRole(tenantId, actor.userId)
    if (!user || (actor.role !== undefined && actor.role !== user.role))
      fail('FORBIDDEN', 'Người dùng không có quyền truy cập doanh nghiệp này.', 403)
    if (action && !hasPermission(db, tenantId, actor.userId, user.role, action))
      fail('FORBIDDEN', 'Vai trò của bạn không được thực hiện thao tác đơn hàng này.', 403)
    const config = repo.tenantConfig(tenantId)
    if (action && config && JSON.parse(config.config_json).inventoryEnabled === false)
      fail('MODULE_DISABLED', 'Phân hệ kho đang tắt trong cấu hình doanh nghiệp.', 403)
    return { ...actor, role: user.role }
  }
  const order = (actor, id) =>
    repo.order(tenant(actor), id) ??
    fail('NOT_FOUND', 'Đơn bán không tồn tại trong doanh nghiệp.', 404)
  const warehouse = (actor, id) =>
    repo.warehouse(tenant(actor), id) ??
    fail('NOT_FOUND', 'Kho không tồn tại hoặc đã ngừng hoạt động.', 404)
  const roleAllowed = (actor, action) => {
    if (!hasPermission(db, actor.tenantId, actor.userId, actor.role, action))
      fail('FORBIDDEN', 'Vai trò của bạn không được thực hiện thao tác đơn hàng này.', 403)
  }
  const context = {
    db,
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

  function execute(actor, action, input) {
    if (!SALES_ACTIONS.includes(action))
      fail('UNKNOWN_ACTION', 'Thao tác đơn hàng không được hỗ trợ.', 404)
    const authorized = authorize(actor, action)
    roleAllowed(authorized, action)
    const parsed = action === 'salesOrder.create' ? input : parseSalesCommand(action, input)
    if (action === 'salesOrder.create') return orders.create(authorized, parsed)
    if (action === 'salesOrder.confirm') return orders.confirm(authorized, parsed)
    if (action === 'salesOrder.cancel') return orders.cancel(authorized, parsed)
    if (action === 'salesOrder.fulfill') return fulfillment.fulfill(authorized, parsed)
    return returns.returnStock(authorized, parsed)
  }

  return {
    supports: (action) => SALES_ACTIONS.includes(action),
    execute,
    snapshot: createSalesSnapshot({ repo, businessDataScope, authorize, tenant }),
  }
}
