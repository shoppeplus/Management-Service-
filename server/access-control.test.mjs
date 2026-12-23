import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { openDatabase } from './database.mjs'
import {
  ADMIN_CAPABILITIES,
  DEFAULT_ROLE_PERMISSIONS,
  canAccessCategoryScope,
  canAccessUserScope,
  getUserDataScope,
  hasAdminCapability,
  hierarchyTierForRole,
  isAdminRole,
} from './access-control.mjs'

describe('Hierarchy RBAC, data scopes, and 021 schema constraints', () => {
  let db

  const seedTenant = (tenantId) => {
    db.prepare('INSERT INTO tenants(id,name,created_at) VALUES(?,?,?)').run(
      tenantId,
      `Tenant ${tenantId}`,
      '2026-11-27T00:00:00.000Z',
    )
  }

  const seedUser = (tenantId, userId, role, active = 1) => {
    db.prepare('INSERT INTO users(id,tenant_id,name,role,active) VALUES(?,?,?,?,?)').run(
      userId,
      tenantId,
      `User ${userId}`,
      role,
      active,
    )
  }

  beforeEach(() => {
    db = openDatabase()
    seedTenant('tenant-a')
    seedTenant('tenant-b')
    seedUser('tenant-a', 'owner-a', 'owner')
    seedUser('tenant-a', 'admin-a', 'admin')
    seedUser('tenant-a', 'leader-1', 'manager')
    seedUser('tenant-a', 'leader-2', 'manager')
    seedUser('tenant-a', 'member-1', 'staff')
    seedUser('tenant-a', 'member-2', 'staff')
    seedUser('tenant-b', 'leader-b', 'manager')
    seedUser('tenant-b', 'member-b', 'staff')
  })

  afterEach(() => {
    db?.close()
  })

  it('maps existing roles to F0/F1/F2 tiers and assigns team/job permissions properly', () => {
    expect(hierarchyTierForRole('owner')).toBe('F0')
    expect(hierarchyTierForRole('admin')).toBe('F0')
    expect(hierarchyTierForRole('manager')).toBe('F1')
    expect(hierarchyTierForRole('staff')).toBe('F2')
    expect(hierarchyTierForRole('receiver')).toBe('F2')
    expect(hierarchyTierForRole('accountant')).toBe('F2')
    expect(hierarchyTierForRole('unknown')).toBeNull()

    expect(DEFAULT_ROLE_PERMISSIONS.owner).toEqual(
      expect.arrayContaining(['team.read', 'team.manage', 'jobs.assign', 'jobs.assign_team']),
    )
    expect(DEFAULT_ROLE_PERMISSIONS.admin).toEqual(
      expect.arrayContaining(['team.read', 'team.manage', 'jobs.assign', 'jobs.assign_team']),
    )
    expect(DEFAULT_ROLE_PERMISSIONS.manager).toEqual(
      expect.arrayContaining(['team.read', 'jobs.read', 'jobs.assign_team', 'jobs.execute']),
    )
    expect(DEFAULT_ROLE_PERMISSIONS.manager).not.toContain('team.manage')
    expect(DEFAULT_ROLE_PERMISSIONS.manager).not.toContain('jobs.assign')
    expect(DEFAULT_ROLE_PERMISSIONS.manager).toEqual(
      expect.arrayContaining(['inbox.read', 'inbox.message']),
    )
    expect(DEFAULT_ROLE_PERMISSIONS.manager).not.toContain('inbox.manage')
    expect(DEFAULT_ROLE_PERMISSIONS.staff).toEqual(
      expect.arrayContaining(['jobs.read', 'jobs.execute']),
    )
    expect(DEFAULT_ROLE_PERMISSIONS.staff).not.toContain('team.read')
    expect(DEFAULT_ROLE_PERMISSIONS.staff).not.toContain('jobs.assign_team')
    expect(DEFAULT_ROLE_PERMISSIONS.viewer).toEqual([])
  })

  it('enforces single-leader constraint, self-assignment prevention, and cross-tenant isolation', () => {
    db.prepare(
      'INSERT INTO user_assignments(id,tenant_id,user_id,leader_id,assigned_by,created_at) VALUES(?,?,?,?,?,?)',
    ).run('assign-1', 'tenant-a', 'member-1', 'leader-1', 'owner-a', '2026-11-27T00:00:00.000Z')

    // One member belongs to at most one leader
    expect(() =>
      db
        .prepare(
          'INSERT INTO user_assignments(id,tenant_id,user_id,leader_id,assigned_by,created_at) VALUES(?,?,?,?,?,?)',
        )
        .run(
          'assign-dup',
          'tenant-a',
          'member-1',
          'leader-2',
          'owner-a',
          '2026-11-27T00:00:00.000Z',
        ),
    ).toThrow()

    // Cannot assign a user as their own leader
    expect(() =>
      db
        .prepare(
          'INSERT INTO user_assignments(id,tenant_id,user_id,leader_id,assigned_by,created_at) VALUES(?,?,?,?,?,?)',
        )
        .run(
          'assign-self',
          'tenant-a',
          'leader-1',
          'leader-1',
          'owner-a',
          '2026-11-27T00:00:00.000Z',
        ),
    ).toThrow()

    // Cross-tenant foreign key is rejected
    expect(() =>
      db
        .prepare(
          'INSERT INTO user_assignments(id,tenant_id,user_id,leader_id,assigned_by,created_at) VALUES(?,?,?,?,?,?)',
        )
        .run(
          'assign-cross',
          'tenant-a',
          'member-b',
          'leader-1',
          'owner-a',
          '2026-11-27T00:00:00.000Z',
        ),
    ).toThrow()
  })

  it('enforces work_jobs status check and case-insensitive product scope uniqueness', () => {
    db.prepare(
      'INSERT INTO user_product_scopes(id,tenant_id,user_id,category,assigned_by,created_at) VALUES(?,?,?,?,?,?)',
    ).run('scope-1', 'tenant-a', 'leader-1', 'Electronics', 'owner-a', '2026-11-27T00:00:00.000Z')

    expect(() =>
      db
        .prepare(
          'INSERT INTO user_product_scopes(id,tenant_id,user_id,category,assigned_by,created_at) VALUES(?,?,?,?,?,?)',
        )
        .run(
          'scope-dup',
          'tenant-a',
          'leader-1',
          'electronics',
          'owner-a',
          '2026-11-27T00:00:00.000Z',
        ),
    ).toThrow()

    expect(() =>
      db
        .prepare(
          `INSERT INTO work_jobs(id,tenant_id,title,assignee_id,assigned_by,status,created_at,updated_at)
          VALUES(?,?,?,?,?,?,?,?)`,
        )
        .run(
          'job-bad',
          'tenant-a',
          'Invalid status job',
          'member-1',
          'owner-a',
          'unknown_status',
          '2026-11-27T00:00:00.000Z',
          '2026-11-27T00:00:00.000Z',
        ),
    ).toThrow()
  })

  it('computes tenant-isolated data scopes for F0, F1, and F2 users', () => {
    db.prepare(
      'INSERT INTO user_assignments(id,tenant_id,user_id,leader_id,assigned_by,created_at) VALUES(?,?,?,?,?,?)',
    ).run('assign-1', 'tenant-a', 'member-1', 'leader-1', 'owner-a', '2026-11-27T00:00:00.000Z')
    db.prepare(
      'INSERT INTO user_product_scopes(id,tenant_id,user_id,category,assigned_by,created_at) VALUES(?,?,?,?,?,?)',
    ).run('scope-1', 'tenant-a', 'leader-1', 'Phones', 'owner-a', '2026-11-27T00:00:00.000Z')
    db.prepare(
      'INSERT INTO user_product_scopes(id,tenant_id,user_id,category,assigned_by,created_at) VALUES(?,?,?,?,?,?)',
    ).run('scope-2', 'tenant-a', 'member-1', 'Phones', 'leader-1', '2026-11-27T00:00:00.000Z')

    const f0Scope = getUserDataScope(db, 'tenant-a', 'owner-a', 'owner')
    expect(f0Scope.isTenantWide).toBe(true)
    expect(canAccessUserScope(f0Scope, 'owner-a', 'member-2')).toBe(true)
    expect(canAccessCategoryScope(f0Scope, 'Anything')).toBe(true)

    const f1Scope = getUserDataScope(db, 'tenant-a', 'leader-1', 'manager')
    expect(f1Scope).toEqual({
      tier: 'F1',
      isTenantWide: false,
      teamMemberIds: ['member-1'],
      categories: ['Phones'],
    })
    expect(canAccessUserScope(f1Scope, 'leader-1', 'leader-1')).toBe(true)
    expect(canAccessUserScope(f1Scope, 'leader-1', 'member-1')).toBe(true)
    expect(canAccessUserScope(f1Scope, 'leader-1', 'member-2')).toBe(false)
    expect(canAccessCategoryScope(f1Scope, 'phones')).toBe(true)
    expect(canAccessCategoryScope(f1Scope, 'Laptops')).toBe(false)

    const f2Scope = getUserDataScope(db, 'tenant-a', 'member-1', 'staff')
    expect(f2Scope).toEqual({
      tier: 'F2',
      isTenantWide: false,
      teamMemberIds: ['member-1'],
      categories: ['Phones'],
    })
    expect(canAccessUserScope(f2Scope, 'member-1', 'member-1')).toBe(true)
    expect(canAccessUserScope(f2Scope, 'member-1', 'member-2')).toBe(false)
    expect(canAccessCategoryScope(f2Scope, 'PHONES')).toBe(true)
    expect(canAccessCategoryScope(f2Scope, '')).toBe(false)
  })

  it('evaluates operational admin capabilities with user_permission_overrides support', () => {
    expect(isAdminRole('owner')).toBe(true)
    expect(isAdminRole('admin')).toBe(true)
    expect(isAdminRole('manager')).toBe(false)

    const adminActor = { tenantId: 'tenant-a', userId: 'admin-a', role: 'admin' }
    const leaderActor = { tenantId: 'tenant-a', userId: 'leader-1', role: 'manager' }

    for (const capability of ADMIN_CAPABILITIES) {
      expect(hasAdminCapability(db, adminActor, capability)).toBe(true)
      expect(hasAdminCapability(db, leaderActor, capability)).toBe(false)
    }

    db.prepare(
      'INSERT INTO user_permission_overrides(tenant_id,user_id,permission,granted,updated_by,updated_at) VALUES(?,?,?,?,?,?)',
    ).run('tenant-a', 'leader-1', 'integrations.manage', 1, 'owner-a', '2026-11-27T00:00:00.000Z')
    db.prepare(
      'INSERT INTO user_permission_overrides(tenant_id,user_id,permission,granted,updated_by,updated_at) VALUES(?,?,?,?,?,?)',
    ).run('tenant-a', 'admin-a', 'integrations.manage', 0, 'owner-a', '2026-11-27T00:00:00.000Z')

    expect(hasAdminCapability(db, leaderActor, 'integrations.manage')).toBe(true)
    expect(hasAdminCapability(db, adminActor, 'integrations.manage')).toBe(false)
  })
})
