import { ChevronRight, FolderTree, Package, Search, X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import type { Conversation } from '../types/inbox'
import { OPS } from './operationsClasses'
import { CAT_DRAWER } from './navigationClasses'
import {
  filterCategoryTree,
  formatVndInteger,
  inferConversationCategory,
  matchesCategoryFilter,
} from '../lib/productCategories'
import type { ProductCategoryNode } from '../lib/productCategories'
import { useI18n } from '../i18n'

import { refreshCatalog } from '../services/catalogApi'
import { APP_MODE } from '../services/inboxService'
interface InboxCategoryDrawerProps {
  isOpen: boolean
  conversations: Conversation[]
  selectedCategory: string
  onSelectCategory: (category: string) => void
  onClose: () => void
  allowedCategories?: string[] | null
  categoryTree: ProductCategoryNode[]
  catalogLoading: boolean
  catalogError: string
}

export function InboxCategoryDrawer({
  isOpen,
  conversations,
  selectedCategory,
  onSelectCategory,
  onClose,
  allowedCategories = null,
  categoryTree,
  catalogLoading,
  catalogError,
}: InboxCategoryDrawerProps) {
  const { t, locale } = useI18n()
  const [search, setSearch] = useState('')
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({
    'cat-electronics': true,
    'cat-cosmetics': true,
  })

  const isRestricted = Array.isArray(allowedCategories)
  const visibleTree = useMemo(() => {
    if (APP_MODE !== 'live' && isRestricted && allowedCategories.length === 0) return []
    return filterCategoryTree(categoryTree, search, APP_MODE === 'live' ? null : allowedCategories)
  }, [allowedCategories, categoryTree, isRestricted, search])

  const countForCategory = (categoryName: string) =>
    conversations.filter((conv) => matchesCategoryFilter(conv, categoryName, categoryTree)).length

  useEffect(() => {
    if (!isOpen) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, onClose])

  if (!isOpen) return null

  return (
    <div
      className={CAT_DRAWER.backdrop}
      role="dialog"
      aria-modal="true"
      aria-label={t('Danh mục sản phẩm', 'Product categories')}
    >
      <div className={CAT_DRAWER.overlay} onClick={onClose} />
      <aside className={CAT_DRAWER.panel}>
        <header className={CAT_DRAWER.header}>
          <div className={CAT_DRAWER.title}>
            <span className={CAT_DRAWER.icon}>
              <FolderTree size={18} />
            </span>
            <div>
              <h3>{t('Cây danh mục & Sản phẩm', 'Categories & Products')}</h3>
              <p>
                {t(
                  'Lọc hội thoại theo danh mục mặt hàng',
                  'Filter conversations by product category',
                )}
              </p>
            </div>
          </div>
          <button
            type="button"
            className="icon-button"
            aria-label={t('Đóng danh mục', 'Close categories')}
            onClick={onClose}
          >
            <X size={17} />
          </button>
        </header>

        <div className={CAT_DRAWER.search}>
          <Search size={15} />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('Tìm danh mục hoặc sản phẩm…', 'Search category or product…')}
            aria-label={t('Tìm danh mục hoặc sản phẩm', 'Search category or product')}
          />
          {search && (
            <button
              type="button"
              className="icon-button"
              aria-label={t('Xóa từ khóa', 'Clear search')}
              onClick={() => setSearch('')}
            >
              <X size={13} />
            </button>
          )}
        </div>

        <div className={CAT_DRAWER.body}>
          <button
            type="button"
            className={CAT_DRAWER.nodeRow(selectedCategory === 'all')}
            onClick={() => {
              onSelectCategory('all')
              onClose()
            }}
          >
            <span className={CAT_DRAWER.nodeLabel}>
              <strong>
                {isRestricted
                  ? t('Tất cả ngành hàng được giao', 'All assigned categories')
                  : t('Tất cả danh mục', 'All categories')}
              </strong>
              <small>
                {isRestricted
                  ? t(
                      'Chỉ hiển thị hội thoại thuộc phạm vi của bạn',
                      'Only conversations in your scope',
                    )
                  : t('Hiển thị toàn bộ hội thoại', 'Show all conversations')}
              </small>
            </span>
            <span className={CAT_DRAWER.nodeBadge}>{conversations.length}</span>
          </button>

          {catalogError && (
            <p className={`${OPS.formError} p-4 text-sm`} role="alert">
              {t(
                'Không thể tải danh mục sản phẩm từ hệ thống.',
                'Unable to load product categories from the system.',
              )}{' '}
              {catalogError} <button onClick={refreshCatalog}>{t('Thử lại', 'Retry')}</button>
            </p>
          )}

          {catalogLoading && (
            <p className="p-4 text-sm text-slate-500" role="status">
              {t('Đang tải danh mục sản phẩm…', 'Loading product categories…')}
            </p>
          )}

          {!catalogLoading && !catalogError && isRestricted && allowedCategories.length === 0 && (
            <p className="p-4 text-sm text-slate-500">
              {t(
                'Tài khoản chưa được phân công ngành hàng nào. Liên hệ Admin (F0) để gán danh mục sản phẩm.',
                'No product categories assigned yet. Contact Admin (F0) to assign your scope.',
              )}
            </p>
          )}

          {!catalogLoading &&
            !catalogError &&
            isRestricted &&
            allowedCategories.length > 0 &&
            visibleTree.length === 0 && (
              <p className="p-4 text-sm text-slate-500">
                {t(
                  'Không tìm thấy danh mục phù hợp với phạm vi được phân công.',
                  'No categories match the assigned scope.',
                )}
              </p>
            )}

          {!catalogLoading && !catalogError && !isRestricted && visibleTree.length === 0 && (
            <p className="p-4 text-sm text-slate-500">
              {t(
                'Chưa có danh mục sản phẩm trong hệ thống.',
                'No product categories are available in the system.',
              )}
            </p>
          )}

          {visibleTree.map((category) => {
            const isExpanded = Boolean(expandedIds[category.id]) || search.trim().length > 0
            const isSelected = selectedCategory === category.name
            const convCount = countForCategory(category.name)

            return (
              <div key={category.id}>
                <div className={CAT_DRAWER.nodeRow(isSelected)}>
                  <button
                    type="button"
                    className={CAT_DRAWER.expandToggle}
                    aria-label={
                      isExpanded
                        ? t(`Thu gọn ${category.name}`, `Collapse ${category.englishName}`)
                        : t(`Mở rộng ${category.name}`, `Expand ${category.englishName}`)
                    }
                    aria-expanded={isExpanded}
                    onClick={() =>
                      setExpandedIds((prev) => ({
                        ...prev,
                        [category.id]: !prev[category.id],
                      }))
                    }
                  >
                    <ChevronRight size={14} className={isExpanded ? 'rotate-90' : ''} />
                  </button>
                  <button
                    type="button"
                    className={CAT_DRAWER.nodeSelect}
                    onClick={() => {
                      onSelectCategory(category.name)
                      onClose()
                    }}
                  >
                    <span className={CAT_DRAWER.nodeLabel}>
                      <strong>{locale === 'vi' ? category.name : category.englishName}</strong>
                      <small>
                        {t(
                          `${category.children.length} nhóm con · ${category.products.length} sản phẩm`,
                          `${category.children.length} subcategories · ${category.products.length} products`,
                        )}
                      </small>
                    </span>
                    <span className={CAT_DRAWER.nodeBadge}>{convCount}</span>
                  </button>
                </div>

                {isExpanded && (
                  <div className={CAT_DRAWER.children}>
                    {category.children.map((sub) => {
                      const subSelected = selectedCategory === sub.name
                      return (
                        <button
                          key={sub.id}
                          type="button"
                          className={CAT_DRAWER.subnode(subSelected)}
                          onClick={() => {
                            onSelectCategory(sub.name)
                            onClose()
                          }}
                        >
                          <span>• {locale === 'vi' ? sub.name : sub.englishName}</span>
                          <small>{sub.products.length} SP</small>
                        </button>
                      )
                    })}

                    <div className={CAT_DRAWER.attachedProducts}>
                      {category.products.map((prod) => (
                        <div key={prod.id} className={CAT_DRAWER.productItem}>
                          <Package size={13} />
                          <div className={CAT_DRAWER.productInfo}>
                            <strong>{prod.name}</strong>
                            <small>
                              {prod.sku} ·{' '}
                              {prod.priceKnown === false
                                ? t('Chưa có giá', 'Unpriced')
                                : formatVndInteger(prod.priceVnd)}{' '}
                              · {t(`Tồn: ${prod.stock}`, `Stock: ${prod.stock}`)}
                            </small>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </aside>
    </div>
  )
}

export function ConversationCategoryBadge({
  conversation,
  categoryTree = [],
}: {
  conversation: Conversation
  categoryTree?: ProductCategoryNode[]
}) {
  const category = inferConversationCategory(conversation, categoryTree)
  return <span className={CAT_DRAWER.categoryTag}>{category}</span>
}
