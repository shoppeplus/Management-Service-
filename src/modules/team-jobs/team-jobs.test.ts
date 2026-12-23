import { afterEach, describe, expect, it, vi } from 'vitest'
import { canAccessModule } from '../../lib/access'
import { PRODUCT_CATEGORY_TREE } from '../../lib/productCategories'
import {
  filterScopedCategoryTree,
  isConversationInCategoryScope,
} from '../../lib/useUserCategoryScope'
import { AUTH_SESSION_EXPIRED_EVENT } from '../../services/authSession'
import {
  allowedNextJobStatuses,
  canAssignJobs,
  canManageTeam,
  filterJobs,
  hierarchyTierForRole,
  parseCategoriesInput,
  summarizeJobs,
} from './domain'
import { TeamJobsApiError, teamJobsService } from './service'
import type { WorkJob } from './types'

const sampleJobs: WorkJob[] = [
  {
    id: 'job-1',
    title: 'Update Phone SKU prices',
    description: 'Sync Q4 pricing',
    category: 'Phones',
    assigneeId: 'member-1',
    assigneeName: 'Staff One',
    assignedBy: 'leader-1',
    status: 'pending',
    reportNote: '',
    metadata: {},
    createdAt: '2026-11-27T08:00:00.000Z',
    updatedAt: '2026-11-27T08:00:00.000Z',
  },
  {
    id: 'job-2',
    title: 'Verify Tablet stock',
    description: '',
    category: 'Tablets',
    assigneeId: 'member-2',
    assigneeName: 'Staff Two',
    assignedBy: 'owner-1',
    status: 'completed',
    reportNote: 'Checked 20 units',
    metadata: {},
    createdAt: '2026-11-27T08:00:00.000Z',
    updatedAt: '2026-11-27T09:00:00.000Z',
  },
]

describe('Team & Jobs domain logic and access control', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('maps roles to F0/F1/F2 tiers and evaluates permissions accurately', () => {
    expect(hierarchyTierForRole('owner')).toBe('F0')
    expect(hierarchyTierForRole('admin')).toBe('F0')
    expect(hierarchyTierForRole('manager')).toBe('F1')
    expect(hierarchyTierForRole('staff')).toBe('F2')

    expect(canManageTeam(['team.manage'])).toBe(true)
    expect(canManageTeam(['team.read'])).toBe(false)
    expect(canAssignJobs(['jobs.assign'])).toBe(true)
    expect(canAssignJobs(['jobs.assign_team'])).toBe(true)
    expect(canAssignJobs(['jobs.execute'])).toBe(false)

    expect(canAccessModule('Team & Jobs', { role: 'staff', permissions: ['jobs.read'] })).toBe(true)
    expect(canAccessModule('Team & Jobs', { role: 'viewer', permissions: [] })).toBe(false)
  })

  it('enforces job state machine transitions, category deduplication, summary and filtering', () => {
    expect(allowedNextJobStatuses('completed', false)).toEqual(['completed'])
    expect(allowedNextJobStatuses('completed', true)).toEqual([
      'pending',
      'in_progress',
      'completed',
      'failed',
    ])

    expect(parseCategoriesInput('Phones, tablets,\nPHONES,  Laptops  ')).toEqual([
      'Phones',
      'tablets',
      'Laptops',
    ])

    expect(summarizeJobs(sampleJobs)).toEqual({
      total: 2,
      pending: 1,
      inProgress: 0,
      completed: 1,
      failed: 0,
      completionRate: 50,
    })

    expect(filterJobs(sampleJobs, { status: 'completed' }).map((j) => j.id)).toEqual(['job-2'])
    expect(filterJobs(sampleJobs, { query: 'phone' }).map((j) => j.id)).toEqual(['job-1'])
  })

  it('throws explicit API errors on 500/network failures and emits session-expired on 401 without demo fallback', async () => {
    const fakeWindow = new EventTarget()
    vi.stubGlobal('window', fakeWindow)
    const expiredHandler = vi.fn()
    fakeWindow.addEventListener(AUTH_SESSION_EXPIRED_EVENT, expiredHandler)

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValueOnce({
        ok: false,
        status: 401,
        json: async () => ({ error: { code: 'UNAUTHENTICATED', message: 'Phiên hết hạn.' } }),
      }),
    )

    await expect(teamJobsService.listJobs()).rejects.toMatchObject({
      name: 'TeamJobsApiError',
      status: 401,
      code: 'UNAUTHENTICATED',
    })
    expect(expiredHandler).toHaveBeenCalledTimes(1)
    fakeWindow.removeEventListener(AUTH_SESSION_EXPIRED_EVENT, expiredHandler)

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValueOnce({
        ok: false,
        status: 500,
        json: async () => ({ error: { code: 'SERVER_ERROR', message: 'Lỗi hệ thống.' } }),
      }),
    )
    await expect(teamJobsService.getMyScope()).rejects.toBeInstanceOf(TeamJobsApiError)
  })

  it('isolates product category tree and conversations for F1/F2 based on assigned categories', () => {
    const f0Tree = filterScopedCategoryTree(PRODUCT_CATEGORY_TREE, {
      isTenantWide: true,
      categories: [],
    })
    expect(f0Tree.length).toBe(PRODUCT_CATEGORY_TREE.length)

    const f1Tree = filterScopedCategoryTree(PRODUCT_CATEGORY_TREE, {
      isTenantWide: false,
      categories: ['Điện tử', 'Đồ gia dụng'],
    })
    expect(f1Tree.map((node) => node.name)).toEqual(['Điện tử', 'Đồ gia dụng'])

    const unassignedF2Tree = filterScopedCategoryTree(PRODUCT_CATEGORY_TREE, {
      isTenantWide: false,
      categories: [],
    })
    expect(unassignedF2Tree).toEqual([])

    const electronicsConv = {
      id: 'c1',
      customerId: 'cust-1',
      channel: 'zalo' as const,
      subject: 'Tư vấn Camera An Ninh AI 4K',
      category: 'Điện tử',
      sourceUrl: null,
      status: 'open' as const,
      priority: 'normal' as const,
      assigneeId: null,
      teamId: null,
      tags: [],
      unread: 1,
      lastMessageAt: '2026-11-28T00:00:00Z',
      dueAt: '2026-11-29T00:00:00Z',
      mentioned: false,
      bot: false,
      messages: [],
    }
    expect(
      isConversationInCategoryScope(electronicsConv, {
        isTenantWide: false,
        categories: ['Điện tử'],
      }),
    ).toBe(true)
    expect(
      isConversationInCategoryScope(electronicsConv, {
        isTenantWide: false,
        categories: ['Mỹ phẩm'],
      }),
    ).toBe(false)
    expect(
      isConversationInCategoryScope(electronicsConv, { isTenantWide: false, categories: [] }),
    ).toBe(false)
    const tiktokConv = { ...electronicsConv, channel: 'tiktok' as const, shopId: 'shop-1' }
    expect(
      isConversationInCategoryScope(tiktokConv, {
        isTenantWide: false,
        categories: ['Điện tử'],
        shopIds: ['shop-1'],
      }),
    ).toBe(true)
    expect(
      isConversationInCategoryScope(tiktokConv, {
        isTenantWide: false,
        categories: ['Điện tử'],
        shopIds: ['shop-2'],
      }),
    ).toBe(false)

    const messengerConv = {
      ...electronicsConv,
      channel: 'messenger' as const,
      connectionId: 'fbm-ommi-x',
      subject: 'chào shop',
      category: undefined,
      tags: [],
      assigneeId: null,
    }
    expect(
      isConversationInCategoryScope(messengerConv, {
        tier: 'F1',
        isTenantWide: false,
        categories: ['Mỹ phẩm'],
        connectionIds: ['fbm-ommi-x'],
      }),
    ).toBe(true)
    expect(
      isConversationInCategoryScope(messengerConv, {
        tier: 'F2',
        isTenantWide: false,
        categories: ['Mỹ phẩm'],
        connectionIds: ['fbm-ommi-x'],
        userIds: ['sale-1'],
      }),
    ).toBe(false)
    expect(
      isConversationInCategoryScope(
        { ...messengerConv, assigneeId: 'sale-1' },
        {
          tier: 'F2',
          isTenantWide: false,
          categories: ['Mỹ phẩm'],
          connectionIds: ['fbm-ommi-x'],
          userIds: ['sale-1'],
        },
      ),
    ).toBe(true)
  })
})
