export const SALES_ACTIONS = [
  'salesOrder.create',
  'salesOrder.confirm',
  'salesOrder.cancel',
  'salesOrder.fulfill',
  'salesOrder.return',
]

const inventoryActions = [
  'warehouse.create',
  'warehouse.update',
  'location.create',
  'supplier.create',
  'supplier.update',
  'sku.create',
  'sku.update',
  'sku.import',
  'document.create',
  'document.approve',
  'document.post',
  'document.cancel',
  'document.transfer_receive',
  'reservation.create',
  'reservation.release',
  'reservation.expireStale',
  'purchaseRequest.create',
  'purchaseRequest.read',
  'purchaseRequest.manage',
  'purchaseOrder.create',
  'purchaseOrder.approve',
  'purchaseOrder.cancel',
  'purchaseOrder.receive',
  'count.create',
  'count.record',
  'count.approve',
  'warranty.create',
  'warranty.transition',
  'quality.reclassify',
  'config.update',
]
const basicActions = [
  'document.create',
  'reservation.create',
  'reservation.release',
  'count.create',
  'count.record',
  'warranty.create',
  'warranty.transition',
  'purchaseRequest.create',
  'purchaseRequest.read',
]
const salesManagerActions = [...SALES_ACTIONS]
const salesOperationalActions = ['salesOrder.create', 'salesOrder.confirm', 'salesOrder.cancel']
const businessActions = [
  'operations.read',
  'inbox.read',
  'inbox.manage',
  'inbox.message',
  'customers.manage',
  'crm.manage',
  'orders.manage',
  'logistics.manage',
  'care.manage',
]
const accountingActions = ['accounting.read', 'accounting.post']
export const TEAM_JOB_ACTIONS = [
  'team.read',
  'team.manage',
  'jobs.read',
  'jobs.assign',
  'jobs.assign_team',
  'jobs.execute',
]
export const ADMIN_CAPABILITIES = [
  'integrations.manage',
  'catalog.manage',
  'marketIntelligence.read',
  'inboxAssistant.manage',
  'settings.manage',
]

export const ROLE_HIERARCHY_TIER = {
  owner: 'F0',
  admin: 'F0',
  manager: 'F1',
  accountant: 'F2',
  staff: 'F2',
  receiver: 'F2',
  issuer: 'F2',
  counter: 'F2',
  approver: 'F2',
  viewer: 'F2',
}

export function hierarchyTierForRole(role) {
  return ROLE_HIERARCHY_TIER[role] ?? null
}

export const isAdminRole = (role) => hierarchyTierForRole(role) === 'F0'

export const ALL_PERMISSIONS = [
  ...inventoryActions,
  ...SALES_ACTIONS,
  ...businessActions,
  ...accountingActions,
  ...TEAM_JOB_ACTIONS,
  ...ADMIN_CAPABILITIES,
]
export const DEFAULT_ROLE_PERMISSIONS = {
  owner: ALL_PERMISSIONS,
  admin: [
    'operations.read',
    'inbox.read',
    'inbox.message',
    'accounting.read',
    ...TEAM_JOB_ACTIONS,
    ...ADMIN_CAPABILITIES,
  ],
  manager: ALL_PERMISSIONS.filter(
    (permission) =>
      ![
        'inbox.manage',
        'config.update',
        'accounting.post',
        'purchaseOrder.approve',
        'team.manage',
        'jobs.assign',
        ...ADMIN_CAPABILITIES,
      ].includes(permission),
  ),
  accountant: ['purchaseOrder.approve', 'accounting.read', 'jobs.read', 'jobs.execute'],
  receiver: [
    'sku.create',
    'sku.update',
    'sku.import',
    'document.transfer_receive',
    'warranty.create',
    'warranty.transition',
    'jobs.read',
    'jobs.execute',
  ],
  staff: [...basicActions, 'jobs.read', 'jobs.execute'],
  issuer: [...salesOperationalActions, 'jobs.read', 'jobs.execute'],
  counter: ['count.create', 'count.record', 'jobs.read', 'jobs.execute'],
  approver: [
    'document.approve',
    'document.post',
    'document.cancel',
    'document.transfer_receive',
    'count.approve',
    'jobs.read',
    'jobs.execute',
  ],
  viewer: [],
}
DEFAULT_ROLE_PERMISSIONS.owner = [...DEFAULT_ROLE_PERMISSIONS.owner, ...businessActions]
DEFAULT_ROLE_PERMISSIONS.manager = [
  ...DEFAULT_ROLE_PERMISSIONS.manager,
  ...businessActions.filter((permission) => permission !== 'inbox.manage'),
]
DEFAULT_ROLE_PERMISSIONS.staff = [
  ...DEFAULT_ROLE_PERMISSIONS.staff,
  'operations.read',
  'inbox.read',
  'inbox.manage',
  'inbox.message',
  'customers.manage',
  'crm.manage',
  'orders.manage',
  'care.manage',
]
DEFAULT_ROLE_PERMISSIONS.issuer = [
  ...DEFAULT_ROLE_PERMISSIONS.issuer,
  'document.create',
  'reservation.create',
  'reservation.release',
]
DEFAULT_ROLE_PERMISSIONS.manager = [...salesManagerActions, ...DEFAULT_ROLE_PERMISSIONS.manager]
DEFAULT_ROLE_PERMISSIONS.staff = [...salesOperationalActions, ...DEFAULT_ROLE_PERMISSIONS.staff]
for (const role of Object.keys(DEFAULT_ROLE_PERMISSIONS))
  DEFAULT_ROLE_PERMISSIONS[role] = [...new Set(DEFAULT_ROLE_PERMISSIONS[role])]

export function permissionsForUser(db, tenantId, userId, role) {
  const permissions = new Set(DEFAULT_ROLE_PERMISSIONS[role] ?? [])
  const overrides = db
    .prepare(
      'SELECT permission,granted FROM user_permission_overrides WHERE tenant_id=? AND user_id=?',
    )
    .all(tenantId, userId)
  for (const override of overrides) {
    if (override.granted) permissions.add(override.permission)
    else permissions.delete(override.permission)
  }
  // Admin may review imports by default without gaining direct warehouse commands.
  if (
    role === 'admin' &&
    !overrides.some(
      ({ permission, granted }) =>
        !granted && ['document.approve', 'document.post'].includes(permission),
    )
  )
    permissions.add('inventory.import.review')
  return [...permissions]
}

export function canReviewImport(permissions) {
  return (
    permissions.includes('inventory.import.review') ||
    (permissions.includes('document.approve') && permissions.includes('document.post'))
  )
}

export function importActionDenied(db, actor, action) {
  return Boolean(
    db
      .prepare(
        'SELECT 1 FROM user_permission_overrides WHERE tenant_id=? AND user_id=? AND permission=? AND granted=0',
      )
      .get(actor.tenantId, actor.userId, action),
  )
}

export async function importActionDeniedAsync(asyncDb, actor, action) {
  return Boolean(
    await asyncDb
      .prepare(
        'SELECT 1 FROM user_permission_overrides WHERE tenant_id=? AND user_id=? AND permission=? AND granted=0',
      )
      .get(actor.tenantId, actor.userId, action),
  )
}

export function hasPermission(db, tenantId, userId, role, permission) {
  return permissionsForUser(db, tenantId, userId, role).includes(permission)
}

export function hasAdminCapability(db, actor, capability) {
  if (!actor?.tenantId || !actor?.userId) return false
  return hasPermission(db, actor.tenantId, actor.userId, actor.role, capability)
}

export async function permissionsForUserAsync(asyncDb, tenantId, userId, role) {
  const permissions = new Set(DEFAULT_ROLE_PERMISSIONS[role] ?? [])
  const overrides = await asyncDb
    .prepare(
      'SELECT permission,granted FROM user_permission_overrides WHERE tenant_id=? AND user_id=?',
    )
    .all(tenantId, userId)
  for (const override of overrides) {
    if (override.granted) permissions.add(override.permission)
    else permissions.delete(override.permission)
  }
  if (
    role === 'admin' &&
    !overrides.some(
      ({ permission: name, granted }) =>
        !granted && ['document.approve', 'document.post'].includes(name),
    )
  )
    permissions.add('inventory.import.review')
  return [...permissions]
}

export async function hasPermissionAsync(asyncDb, tenantId, userId, role, permission) {
  const permissions = await permissionsForUserAsync(asyncDb, tenantId, userId, role)
  return permissions.includes(permission)
}

export async function hasAdminCapabilityAsync(asyncDb, actor, capability) {
  if (!actor?.tenantId || !actor?.userId) return false
  return hasPermissionAsync(asyncDb, actor.tenantId, actor.userId, actor.role, capability)
}

export async function getUserDataScopeAsync(asyncDb, tenantId, userId, role) {
  const tier = hierarchyTierForRole(role)
  if (tier === 'F0') {
    return { tier, isTenantWide: true, teamMemberIds: [], categories: [] }
  }
  const categories = (
    await asyncDb
      .prepare(
        'SELECT category FROM user_product_scopes WHERE tenant_id=? AND user_id=? ORDER BY LOWER(category)',
      )
      .all(tenantId, userId)
  ).map((row) => row.category)
  if (tier === 'F1') {
    const teamMemberIds = (
      await asyncDb
        .prepare(
          'SELECT user_id AS userId FROM user_assignments WHERE tenant_id=? AND leader_id=? ORDER BY user_id',
        )
        .all(tenantId, userId)
    ).map((row) => row.userId)
    return { tier, isTenantWide: false, teamMemberIds, categories }
  }
  return {
    tier: tier ?? 'F2',
    isTenantWide: false,
    teamMemberIds: [userId],
    categories,
  }
}

export function getUserDataScope(db, tenantId, userId, role) {
  const tier = hierarchyTierForRole(role)
  if (tier === 'F0') {
    return { tier, isTenantWide: true, teamMemberIds: [], categories: [] }
  }
  const categories = db
    .prepare(
      'SELECT category FROM user_product_scopes WHERE tenant_id=? AND user_id=? ORDER BY LOWER(category)',
    )
    .all(tenantId, userId)
    .map((row) => row.category)
  if (tier === 'F1') {
    const teamMemberIds = db
      .prepare(
        'SELECT user_id AS userId FROM user_assignments WHERE tenant_id=? AND leader_id=? ORDER BY user_id',
      )
      .all(tenantId, userId)
      .map((row) => row.userId)
    return { tier, isTenantWide: false, teamMemberIds, categories }
  }
  return {
    tier: tier ?? 'F2',
    isTenantWide: false,
    teamMemberIds: [userId],
    categories,
  }
}

export function canAccessUserScope(scope, actorUserId, targetUserId) {
  if (scope.isTenantWide) return true
  if (targetUserId === actorUserId) return true
  return scope.tier === 'F1' && scope.teamMemberIds.includes(targetUserId)
}

export function canAccessCategoryScope(scope, category) {
  if (scope.isTenantWide) return true
  if (typeof category !== 'string' || !category.trim()) return false
  const normalized = category.trim().toLowerCase()
  return scope.categories.some((item) => item.trim().toLowerCase() === normalized)
}
