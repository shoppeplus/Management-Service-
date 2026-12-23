import { useEffect, useMemo, useRef, useState } from 'react'
import { CheckCheck, Headphones, ShoppingBag, Truck, Wallet } from 'lucide-react'
import { useI18n } from '../../../../i18n'
import { APP_MODE } from '../../../../services/inboxService'
import { useOperations } from '../../../../lib/operationsContext'
import { money } from '../../../../lib/operationDomain'
import { operationsErrorMessage } from '../../../operations/service'
import { canAccessModule, useAppAccess } from '../../../../lib/access'
import { buildDashboard } from '../../../../lib/dashboardMetrics'
import type { DashboardPeriod } from '../../../../lib/dashboardMetrics'
import { useCatalogCategoryTree } from '../../../../lib/useCatalogCategoryTree'
import { matchesCategoryFilter } from '../../../../lib/productCategories'
import {
  filterScopedCategoryTree,
  isConversationInCategoryScope,
  useUserCategoryScope,
} from '../../../../lib/useUserCategoryScope'
import { filterDashboardOperations } from '../../domain'

export function useDashboardPageModel() {
  const { inbox, data, refresh, notify, busy } = useOperations()
  const { t, locale } = useI18n()
  const access = useAppAccess()
  const categoryScope = useUserCategoryScope()
  const catalog = useCatalogCategoryTree()
  const categoryTree = catalog.tree
  const [filterId, setFilterId] = useState('')
  const visibleCategoryTree = useMemo(
    () =>
      APP_MODE === 'live' ? categoryTree : filterScopedCategoryTree(categoryTree, categoryScope),
    [categoryScope, categoryTree],
  )
  const branch = visibleCategoryTree
    .flatMap((parent) => [parent, ...parent.children])
    .find((node) => node.id === filterId)
  const productIds = useMemo(
    () =>
      branch
        ? new Set(branch.products.map((p) => p.id))
        : APP_MODE === 'live' && !categoryScope.isTenantWide
          ? new Set(catalog.products.map((p) => p.id))
          : undefined,
    [branch, catalog.products, categoryScope.isTenantWide],
  )
  const scopedInbox = useMemo(() => {
    if (categoryScope.isTenantWide && !branch) return inbox
    return {
      ...inbox,
      conversations: inbox.conversations.filter(
        (conv) =>
          isConversationInCategoryScope(conv, categoryScope, categoryTree) &&
          (!branch || matchesCategoryFilter(conv, branch.name, categoryTree)),
      ),
    }
  }, [categoryScope, categoryTree, inbox, branch])
  const scopedData = useMemo(
    () =>
      filterDashboardOperations(data, {
        isTenantWide: categoryScope.isTenantWide,
        categories: categoryScope.categories,
        categoryTree,
        productIds,
        userIds: categoryScope.isTenantWide ? undefined : categoryScope.userIds,
        conversationIds: scopedInbox.conversations.map((conversation) => conversation.id),
        customerIds: [
          ...new Set(scopedInbox.conversations.map((conversation) => conversation.customerId)),
        ],
      }),
    [categoryScope, data, scopedInbox, productIds, categoryTree],
  )
  const categorySummaries = useMemo(() => {
    const summaryTree = branch
      ? visibleCategoryTree.filter(
          (root) => root.id === branch.id || root.children.some((c) => c.id === branch.id),
        )
      : visibleCategoryTree
    return summaryTree.map((category) => ({
      id: category.id,
      name: category.name,
      englishName: category.englishName,
      subcategories: category.children
        .filter((c) => !branch || branch.id === category.id || c.id === branch.id)
        .map((child) => ({
          name: child.name,
          englishName: child.englishName,
        })),
      products: (branch?.products ?? category.products).map((product) => ({
        id: product.id,
        name: product.name,
        sku: product.sku,
        price: product.priceKnown === false ? null : product.priceVnd,
      })),
    }))
  }, [branch, visibleCategoryTree])
  const [days, setDays] = useState<DashboardPeriod>(30)
  const [now, setNow] = useState(() => new Date())
  const [updatedAt, setUpdatedAt] = useState(() => new Date())
  const [refreshing, setRefreshing] = useState(false)
  const [refreshError, setRefreshError] = useState('')
  const refreshLock = useRef(false)
  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    const timer = setInterval(() => {
      if (!document.hidden) setNow(new Date())
    }, 60_000)
    return () => {
      mounted.current = false
      clearInterval(timer)
    }
  }, [])
  const overview = useMemo(
    () => buildDashboard(scopedInbox, scopedData, days, now),
    [scopedInbox, scopedData, days, now],
  )
  const count = (value: number) => value.toLocaleString(locale === 'vi' ? 'vi-VN' : 'en-GB')
  const displayDate = (value: string) =>
    new Date(`${value}T12:00:00`).toLocaleDateString(locale === 'vi' ? 'vi-VN' : 'en-GB', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    })
  const customers = new Map(inbox.customers.map((customer) => [customer.id, customer]))
  const reload = async () => {
    if (refreshLock.current || busy) return
    refreshLock.current = true
    setRefreshing(true)
    setRefreshError('')
    try {
      await refresh()
      if (mounted.current) {
        const current = new Date()
        setNow(current)
        setUpdatedAt(current)
        notify(t('Đã cập nhật số liệu tổng quan.', 'Overview updated.'))
      }
    } catch (cause) {
      if (mounted.current) {
        const message = operationsErrorMessage(cause, locale)
        setRefreshError(message)
        notify(message, 'error')
      }
    } finally {
      refreshLock.current = false
      if (mounted.current) setRefreshing(false)
    }
  }
  const metrics = [
    {
      key: 'orderValue' as const,
      title: t('Giá trị đơn hợp lệ', 'Eligible order value'),
      hint: t('Không gồm đơn hủy hoặc hoàn', 'Excludes cancelled / returned'),
      icon: Wallet,
      tone: 'purple',
      formatter: (value: number) => money(value, locale),
    },
    {
      key: 'orderCount' as const,
      title: t('Đơn hàng được tạo', 'Orders created'),
      hint: t('Tất cả trạng thái trong kỳ', 'All statuses in the period'),
      icon: ShoppingBag,
      tone: 'blue',
      formatter: count,
    },
    {
      key: 'deliveredValue' as const,
      title: t('Giá trị đã giao', 'Delivered value'),
      hint: t(
        `Đơn tạo trong kỳ đã giao (${count(overview.summary.deliveredCount)} đơn)`,
        `Delivered orders created in period (${count(overview.summary.deliveredCount)})`,
      ),
      icon: CheckCheck,
      tone: 'green',
      formatter: (value: number) => money(value, locale),
    },
  ]
  const workload = [
    {
      label: t('Đơn cần xử lý', 'Orders to process'),
      value: overview.workload.ordersToProcess,
      detail: t('Nháp, xác nhận và đóng gói', 'Draft, confirmed and packing'),
      icon: ShoppingBag,
      href: '/orders',
      module: 'Orders',
      tone: 'blue',
    },
    {
      label: t('Yêu cầu chăm sóc', 'Open support requests'),
      value: overview.workload.openTickets,
      detail: t(
        `${overview.workload.overdueTickets} yêu cầu quá hạn`,
        `${overview.workload.overdueTickets} overdue requests`,
      ),
      icon: Headphones,
      href: '/care',
      module: 'Customer Care',
      tone: 'amber',
    },
    {
      label: t('Vận chuyển gặp sự cố', 'Delivery exceptions'),
      value: overview.workload.shipmentExceptions,
      detail: t('Cần kiểm tra và liên hệ khách', 'Review and contact the customer'),
      icon: Truck,
      href: '/logistics',
      module: 'Logistics',
      tone: 'red',
    },
  ]
  const visibleWorkload = workload.filter(({ module }) => canAccessModule(module, access))
  const visibleAttention = overview.attention.filter(
    (item) =>
      item.kind !== 'conversation' &&
      canAccessModule(item.kind === 'ticket' ? 'Customer Care' : 'Logistics', access),
  )
  const attentionLabels = {
    overdue: t('Quá hạn', 'Overdue'),
    urgent: t('Khẩn cấp', 'Urgent'),
    unread: t('Chưa đọc', 'Unread'),
    exception: t('Sự cố giao hàng', 'Delivery exception'),
  }
  const orderStatusTotal = overview.orderStatuses.reduce((sum, item) => sum + item.count, 0)
  const maximumQuantity = Math.max(1, ...overview.topProducts.map((product) => product.quantity))
  return {
    data,
    refresh,
    busy,
    t,
    locale,
    access,
    categoryScope,
    categorySummaries,
    visibleCategoryTree,
    filterId: branch?.id ?? '',
    setFilterId,
    catalogError: catalog.error,
    retryCatalog: catalog.retry,
    days,
    setDays,
    now,
    updatedAt,
    refreshing,
    refreshError,
    setRefreshError,
    overview,
    count,
    displayDate,
    customers,
    reload,
    metrics,
    workload,
    visibleWorkload,
    visibleAttention,
    attentionLabels,
    orderStatusTotal,
    maximumQuantity,
  }
}
export type DashboardPageViewState = ReturnType<typeof useDashboardPageModel>
