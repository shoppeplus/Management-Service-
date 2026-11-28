import { useEffect, useState } from 'react'
import { useAppAccess } from './access'
import { APP_MODE } from '../services/inboxService'
import { filterCategoryTree, matchesCategoryFilter } from './productCategories'
import type { ProductCategoryNode } from './productCategories'
import type { Conversation } from '../types/inbox'

export interface UserCategoryScopeState {
  tier: 'F0' | 'F1' | 'F2'
  isTenantWide: boolean
  categories: string[]
  loading: boolean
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
  scope: Pick<UserCategoryScopeState, 'isTenantWide' | 'categories'>,
): boolean {
  if (scope.isTenantWide) return true
  if (scope.categories.length === 0) return false
  return scope.categories.some((category) => matchesCategoryFilter(conversation, category))
}

export function useUserCategoryScope(): UserCategoryScopeState {
  const access = useAppAccess()
  const tier = tierFromRole(access.role)
  const isLive = APP_MODE === 'live'
  const isTenantWide = !isLive || tier === 'F0'

  const [categories, setCategories] = useState<string[]>([])
  const [loading, setLoading] = useState(!isTenantWide)

  useEffect(() => {
    if (isTenantWide) {
      setCategories([])
      setLoading(false)
      return
    }
    let active = true
    setLoading(true)
    void fetch('/api/v1/team/scope', { credentials: 'include' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { scope?: { categories?: string[] } } | null) => {
        if (!active) return
        setCategories(Array.isArray(data?.scope?.categories) ? data.scope.categories : [])
      })
      .catch(() => {
        if (active) setCategories([])
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [isTenantWide, access.role])

  return { tier, isTenantWide, categories, loading }
}
