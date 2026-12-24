import { createContext, useContext } from 'react'

export interface AppAccess {
  role: string
  permissions: string[]
}

export const DEMO_ACCESS: AppAccess = {
  role: 'owner',
  permissions: [
    'operations.read',
    'inbox.read',
    'inbox.manage',
    'inbox.message',
    'customers.manage',
    'crm.manage',
    'orders.manage',
    'logistics.manage',
    'care.manage',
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
    'salesOrder.create',
    'salesOrder.confirm',
    'salesOrder.cancel',
    'salesOrder.fulfill',
    'salesOrder.return',
    'accounting.read',
    'accounting.post',
    'team.read',
    'team.manage',
    'jobs.read',
    'jobs.assign',
    'jobs.assign_team',
    'jobs.execute',
  ],
}

export const AppAccessContext = createContext<AppAccess>(DEMO_ACCESS)

const inventoryPermissions = [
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

const moduleRules: Record<string, { all?: string[]; any?: string[]; admin?: boolean }> = {
  Admin: { all: ['operations.read', 'inbox.read'], admin: true },
  Inbox: { all: ['inbox.read'] },
  Dashboard: { all: ['operations.read'] },
  CRM: { all: ['operations.read', 'customers.manage', 'crm.manage'] },
  'Customer Care': { all: ['operations.read', 'care.manage'] },
  Orders: { all: ['operations.read', 'orders.manage'] },
  Logistics: { all: ['operations.read', 'logistics.manage'] },
  Inventory: { any: inventoryPermissions },
  Products: {
    any: [
      'operations.read',
      'inbox.read',
      'sku.create',
      'sku.update',
      'sku.import',
      'document.create',
      'document.approve',
      'document.post',
      'document.transfer_receive',
      'purchaseOrder.receive',
      'salesOrder.create',
      'salesOrder.fulfill',
      'salesOrder.return',
    ],
  },
  'Market Intelligence': { all: ['operations.read'], admin: true },
  Reports: { all: ['operations.read', 'accounting.read'] },
  Accounting: { any: ['accounting.read', 'purchaseOrder.approve'] },
  'Team & Jobs': {
    any: [
      'team.read',
      'team.manage',
      'jobs.read',
      'jobs.assign',
      'jobs.assign_team',
      'jobs.execute',
    ],
  },
  'Leader Plans': { all: ['jobs.read'] },
}

import { ACCOUNTING_ENABLED, LEADER_PLANS_ENABLED } from './featureFlags'

export const isAdministrator = (access: AppAccess) => ['owner', 'admin'].includes(access.role)

export function canAccessModule(name: string, access: AppAccess) {
  if (name === 'Inventory' && access.role === 'accountant') return false
  if (name === 'Inventory' && access.role === 'staff') {
    const basicStaffActions = [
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
    return inventoryPermissions.some(
      (permission) =>
        !basicStaffActions.includes(permission) && access.permissions.includes(permission),
    )
  }
  if (name === 'Dashboard' && !['owner', 'admin', 'manager'].includes(access.role)) return false
  if (name === 'Leader Plans' && (!LEADER_PLANS_ENABLED || access.role !== 'manager')) return false
  if (name === 'Accounting' && !ACCOUNTING_ENABLED) return false
  const rule = moduleRules[name]
  if (!rule) return false
  if (rule.admin && !isAdministrator(access)) return false
  const permissions = new Set(access.permissions)
  return (
    (!rule.all || rule.all.every((permission) => permissions.has(permission))) &&
    (!rule.any || rule.any.some((permission) => permissions.has(permission)))
  )
}

export function getDefaultRoute(access: AppAccess) {
  const destinations =
    access.role === 'accountant'
      ? ['Accounting']
      : isAdministrator(access)
        ? [
            'Dashboard',
            'Admin',
            'Inbox',
            'CRM',
            'Customer Care',
            'Orders',
            'Logistics',
            'Inventory',
          ]
        : [
            'Inbox',
            'Dashboard',
            'CRM',
            'Customer Care',
            'Orders',
            'Logistics',
            'Products',
            'Inventory',
            'Team & Jobs',
          ]
  const routes: Record<string, string> = {
    Admin: '/admin',
    Inbox: '/inbox',
    Dashboard: '/dashboard',
    CRM: '/customers',
    'Customer Care': '/care',
    Orders: '/orders',
    Logistics: '/logistics',
    Products: '/products',
    Inventory: '/inventory',
    Accounting: '/accounting',
    'Team & Jobs': '/team-jobs',
    'Leader Plans': '/leader-plans',
  }
  const destination = destinations.find((name) => canAccessModule(name, access))
  return destination ? routes[destination] : '/access-denied'
}

export function useAppAccess() {
  return useContext(AppAccessContext)
}
