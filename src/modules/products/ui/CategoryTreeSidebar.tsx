import { FolderTree, ChevronRight, Plus, Pencil, Layers3, Tag } from 'lucide-react'
import { useId, useMemo, useRef, useState } from 'react'
import type { Category, CategoryBranch, CatalogProduct } from '../types'
import { UNCATEGORIZED_CATEGORY_ID } from '../domain'
import { categoryOf } from '../../../lib/catalogBranches'
import { useI18n } from '../../../i18n'
import { PC } from './classes'

interface Props {
  categories: CategoryBranch[]
  products: CatalogProduct[]
  branch?: Category
  selectedId?: string
  select: (id: string) => void
  onEdit?: (category: Category | null) => void
}
export function CategoryTreeSidebar({
  categories,
  products,
  branch,
  selectedId,
  select,
  onEdit,
}: Props) {
  const { t } = useI18n()
  const selected = selectedId || branch?.id || ''
  const isUncategorized = selected === UNCATEGORIZED_CATEGORY_ID
  const [expanded, setExpanded] = useState<Record<string, boolean>>({})
  const treeId = useId()
  const [showCategories, setShowCategories] = useState(false)
  const toggle = useRef<HTMLButtonElement>(null)
  const choose = (id: string) => {
    if (showCategories) toggle.current?.focus()
    select(id)
    setShowCategories(false)
  }
  const { counts, uncategorizedCount } = useMemo(() => {
    const totals = new Map<string, number>()
    let uncategorized = 0
    for (const p of products) {
      const path = categoryOf(categories, p)
      if (!path) {
        uncategorized++
        continue
      }
      for (const node of [path.parent, path.child])
        if (node) totals.set(node.id, (totals.get(node.id) ?? 0) + 1)
    }
    return { counts: totals, uncategorizedCount: uncategorized }
  }, [categories, products])
  function row(node: Category) {
    return (
      <>
        <button
          className={PC.branch}
          aria-current={selected === node.id ? 'true' : undefined}
          onClick={() => choose(node.id)}
        >
          <span>
            {node.name}
            {!node.active ? ' · ' + t('Ẩn', 'Hidden') : ''}
          </span>
          <small>{counts.get(node.id) ?? 0}</small>
        </button>
        {onEdit && (
          <button
            className={`${PC.icon} ${PC.iconAction}`}
            aria-label={t('Sửa ', 'Edit ') + node.name}
            onClick={() => onEdit(node)}
          >
            <Pencil size={13} />
          </button>
        )}
      </>
    )
  }
  return (
    <aside className={PC.side} aria-label={t('Cây danh mục', 'Category tree')}>
      <button
        type="button"
        ref={toggle}
        className={PC.categoryToggle}
        aria-expanded={showCategories}
        aria-controls={treeId}
        onClick={() => setShowCategories(!showCategories)}
      >
        <FolderTree size={18} aria-hidden="true" />
        {t('Danh mục', 'Categories')}
        <small className="truncate">
          {isUncategorized
            ? t('Chưa phân loại', 'Uncategorized')
            : (branch?.name ?? t('Tất cả', 'All'))}
        </small>
        <ChevronRight size={16} aria-hidden="true" />
      </button>
      <div id={treeId} className={PC.categoryTree}>
        <header>
          <FolderTree size={18} />
          <h2>{t('Danh mục', 'Categories')}</h2>
        </header>
        <button
          className={PC.all}
          aria-current={!selected ? 'true' : undefined}
          onClick={() => choose('')}
        >
          <Layers3 size={16} />
          {t('Tất cả sản phẩm', 'All products')}
          <small>{products.length}</small>
        </button>
        {(uncategorizedCount > 0 || isUncategorized) && (
          <button
            className={PC.all}
            aria-current={isUncategorized ? 'true' : undefined}
            onClick={() => choose(UNCATEGORIZED_CATEGORY_ID)}
          >
            <Tag size={16} />
            {t('Chưa phân loại', 'Uncategorized')}
            <small>{uncategorizedCount}</small>
          </button>
        )}
        <ul>
          {categories.map((root) => (
            <li key={root.id}>
              <div className={PC.node}>
                {root.children.length > 0 ? (
                  <button
                    className={`${PC.icon} ${PC.expand}`}
                    aria-label={t('Nhánh ', 'Branch ') + root.name}
                    aria-expanded={!!expanded[root.id]}
                    onClick={() => setExpanded((e) => ({ ...e, [root.id]: !e[root.id] }))}
                  >
                    <ChevronRight size={15} />
                  </button>
                ) : (
                  <span className={PC.spacer} />
                )}
                {row(root)}
              </div>
              {expanded[root.id] && (
                <ul>
                  {root.children.map((child) => (
                    <li key={child.id} className={`${PC.node} ${PC.child}`}>
                      {row(child)}
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
        {onEdit && (
          <button
            className={PC.newCategory}
            aria-label={t('Thêm danh mục', 'Add category')}
            onClick={() => onEdit(null)}
          >
            <Plus size={15} />
            {t('Thêm danh mục', 'Add category')}
          </button>
        )}
      </div>
    </aside>
  )
}
