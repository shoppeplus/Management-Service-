import { useEffect, useMemo, useState } from 'react'
import { useAppAccess } from './access'
import { APP_MODE } from '../services/inboxService'
import {
  filterCategoryTree,
  matchesCategoryFilter,
  PRODUCT_CATEGORY_TREE,
} from './productCategories'
import type { ProductCategoryNode } from './productCategories'
import type { Conversation } from '../types/inbox'

export interface UserCategoryScopeState {
  tier: 'F0' | 'F1' | 'F2'
  isTenantWide: boolean
  categories: string[]
  userIds: string[]
  shopIds: string[]
  connectionIds: string[]
  loading: boolean
  error: boolean
}

function tierFromRole(role: string): 'F0' | 'F1' | 'F2' {
  if (role === 'owner' || role === 'admin') return 'F0'
  if (role === 'manager') return 'F1'
  return 'F2'
}

export function filterScopedCategoryTree(
  tree: ProductCategoryNode[],
  scope: Pick<UserCategoryScopeState, 'isTenantWide' | 'categories'>,
  search = '',
): ProductCategoryNode[] {
  if (scope.isTenantWide) {
    return filterCategoryTree(tree, search, null)
  }
  if (scope.categories.length === 0) {
    return []
  }
  return filterCategoryTree(tree, search, scope.categories)
}

export function isConversationInCategoryScope(
  conversation: Conversation,
  scope: Pick<UserCategoryScopeState, 'isTenantWide' | 'categories'> &
    Partial<Pick<UserCategoryScopeState, 'tier' | 'userIds' | 'shopIds' | 'connectionIds'>>,
  categoryTree: ProductCategoryNode[] = PRODUCT_CATEGORY_TREE,
): boolean {
  if (scope.isTenantWide) return true
  if (conversation.connectionId && scope.tier === 'F1') {
    return Boolean(scope.connectionIds?.includes(conversation.connectionId))
  }
  if (conversation.connectionId && scope.tier === 'F2') {
    return Boolean(
      scope.connectionIds?.includes(conversation.connectionId) &&
      conversation.assigneeId &&
      scope.userIds?.includes(conversation.assigneeId),
    )
  }
  if (conversation.channel === 'tiktok')
    return Boolean(conversation.shopId && scope.shopIds?.includes(conversation.shopId))
  if (conversation.assigneeId && scope.userIds?.includes(conversation.assigneeId)) return true
  if (scope.categories.length === 0) return false
  return scope.categories.some((category) =>
    matchesCategoryFilter(conversation, category, categoryTree),
  )
}

export function useUserCategoryScope(): UserCategoryScopeState {
  const access = useAppAccess()
  const tier = tierFromRole(access.role)
  const isLive = APP_MODE === 'live'
  const isTenantWide = !isLive || tier === 'F0'

  const [categories, setCategories] = useState<string[]>([])
  const [userIds, setUserIds] = useState<string[]>([])
  const [shopIds, setShopIds] = useState<string[]>([])
  const [connectionIds, setConnectionIds] = useState<string[]>([])
  const [loading, setLoading] = useState(!isTenantWide)
  const [error, setError] = useState(false)

  useEffect(() => {
    if (isTenantWide) {
      setCategories([])
      setUserIds([])
      setShopIds([])
      setConnectionIds([])
      setLoading(false)
      setError(false)
      return
    }
    let active = true
    setLoading(true)
    void fetch('/api/v1/team/scope', { credentials: 'include' })
      .then(async (res) => {
        if (!res.ok) throw new Error('Unable to load account scope.')
        return (await res.json()) as {
          scope?: {
            categories?: string[]
            userIds?: string[]
            shopIds?: string[]
            connectionIds?: string[]
          }
        }
      })
      .then((data) => {
        if (!active) return
        if (!data.scope) throw new Error('Account scope response is invalid.')
        if (
          !Array.isArray(data.scope.categories) ||
          !Array.isArray(data.scope.userIds) ||
          !Array.isArray(data.scope.shopIds)
        )
          throw new Error('Account scope response is invalid.')
        setCategories(data.scope.categories)
        setUserIds(data.scope.userIds)
        setShopIds(data.scope.shopIds)
        setConnectionIds(Array.isArray(data.scope.connectionIds) ? data.scope.connectionIds : [])
        setError(false)
      })
      .catch(() => {
        if (active) {
          setCategories([])
          setUserIds([])
          setShopIds([])
          setConnectionIds([])
          setError(true)
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [isTenantWide, access.role])

  return useMemo(
    () => ({ tier, isTenantWide, categories, userIds, shopIds, connectionIds, loading, error }),
    [tier, isTenantWide, categories, userIds, shopIds, connectionIds, loading, error],
  )
}
