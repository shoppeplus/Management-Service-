import { describe, expect, it } from 'vitest'
import { canAccessModule, getDefaultRoute } from './access'

describe('role-based module access', () => {
  it('limits warehouse roles to inventory and product functions', () => {
    const receiver = { role: 'receiver', permissions: ['sku.create', 'document.post'] }

    expect(canAccessModule('Inventory', receiver)).toBe(true)
    expect(canAccessModule('Products', receiver)).toBe(true)
    expect(canAccessModule('Dashboard', receiver)).toBe(false)
    expect(canAccessModule('Admin', receiver)).toBe(false)
    expect(getDefaultRoute(receiver)).toBe('/products')
  })

  it('opens product lookup for each sales read permission and reserves inventory for dedicated grants', () => {
    for (const permission of ['inbox.read', 'operations.read']) {
      const sale = {
        role: 'staff',
        permissions: [permission, 'document.create', 'purchaseRequest.read'],
      }
      expect(canAccessModule('Products', sale)).toBe(true)
      expect(canAccessModule('Inventory', sale)).toBe(false)
      expect(
        canAccessModule('Inventory', { ...sale, permissions: [...sale.permissions, 'sku.update'] }),
      ).toBe(true)
    }
  })

  it('keeps administration exclusive to owners and administrators with read access', () => {
    const manager = {
      role: 'manager',
      permissions: ['operations.read', 'jobs.read', 'jobs.assign_team'],
    }
    const administrator = {
      role: 'admin',
      permissions: ['operations.read', 'inbox.read'],
    }

    expect(canAccessModule('Admin', manager)).toBe(false)
    expect(canAccessModule('Inbox', manager)).toBe(false)
    expect(canAccessModule('Dashboard', manager)).toBe(true)
    expect(canAccessModule('Team & Jobs', manager)).toBe(true)
    expect(canAccessModule('Admin', administrator)).toBe(true)
    expect(canAccessModule('Admin', { ...administrator, permissions: ['operations.read'] })).toBe(
      false,
    )
    expect(getDefaultRoute(administrator)).toBe('/dashboard')
  })

  it('requires module responsibilities in addition to shared read access', () => {
    const staff = {
      role: 'staff',
      permissions: [
        'operations.read',
        'inbox.read',
        'orders.manage',
        'customers.manage',
        'crm.manage',
      ],
    }

    expect(canAccessModule('Orders', staff)).toBe(true)
    expect(canAccessModule('Logistics', staff)).toBe(false)
    expect(canAccessModule('Dashboard', staff)).toBe(false)
    expect(getDefaultRoute(staff)).toBe('/inbox')
  })

  it('limits Leader Plans to manager permissions and keeps reports in Admin access', () => {
    const manager = {
      role: 'manager',
      permissions: ['jobs.read', 'jobs.assign_team'],
    }
    const administrator = {
      role: 'admin',
      permissions: ['operations.read', 'inbox.read', 'jobs.read'],
    }
    const staff = { role: 'staff', permissions: ['jobs.read'] }

    expect(canAccessModule('Leader Plans', manager)).toBe(true)
    expect(canAccessModule('Leader Plans', administrator)).toBe(false)
    expect(canAccessModule('Leader Plans', staff)).toBe(false)
  })

  it('grants accounting reports through explicit read permission, not admin status', () => {
    const manager = {
      role: 'manager',
      permissions: ['operations.read', 'accounting.read'],
    }

    expect(canAccessModule('Reports', manager)).toBe(true)
    expect(canAccessModule('Reports', { ...manager, permissions: ['operations.read'] })).toBe(false)
  })

  it('routes accountants to a separate accounting workspace, not inventory', () => {
    const accountant = {
      role: 'accountant',
      permissions: ['purchaseOrder.approve', 'accounting.read'],
    }

    expect(canAccessModule('Accounting', accountant)).toBe(true)
    expect(canAccessModule('Inventory', accountant)).toBe(false)
    expect(canAccessModule('Reports', accountant)).toBe(false)
    expect(getDefaultRoute(accountant)).toBe('/accounting')
  })
})
