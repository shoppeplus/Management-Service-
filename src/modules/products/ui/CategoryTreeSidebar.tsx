import { FolderTree, ChevronRight, Plus, Pencil, Layers3 } from 'lucide-react'
import { useId, useState } from 'react'
import type { Category, CategoryBranch, CatalogProduct } from '../types'
import { categoryOf } from '../../../lib/catalogBranches'
import { useI18n } from '../../../i18n'

interface Props {
  categories: CategoryBranch[]
  products: CatalogProduct[]
  selected: string
  select: (id: string) => void
  onEdit?: (category: Category | null) => void
}
export function CategoryTreeSidebar({ categories, products, selected, select, onEdit }: Props) {
  const { t } = useI18n()
  const [expanded, setExpanded] = useState<Record<string, boolean>>({})
  const treeId = useId()
  const [showCategories, setShowCategories] = useState(false)
  const choose = (id: string) => {
    select(id)
    setShowCategories(false)
  }
  const counts = new Map<string, number>()
  for (const p of products) {
    const path = categoryOf(categories, p)
    for (const node of [path?.parent, path?.child])
      if (node) counts.set(node.id, (counts.get(node.id) ?? 0) + 1)
  }
  function row(node: Category) {
    return (
      <>
        <button
          className="pc-branch"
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
            className="pc-icon"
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
    <aside className="pc-side" aria-label={t('Cây danh mục', 'Category tree')}>
      <button
        type="button"
        className="pc-category-toggle"
        aria-expanded={showCategories}
        aria-controls={treeId}
        onClick={() => setShowCategories(!showCategories)}
      >
        <FolderTree size={18} aria-hidden="true" />
        {t('Danh mục', 'Categories')}
        <ChevronRight size={16} aria-hidden="true" />
      </button>
      <div id={treeId} className="pc-category-tree">
        <header>
          <FolderTree size={18} />
          <h2>{t('Danh mục', 'Categories')}</h2>
        </header>
        <button
          className="pc-all"
          aria-current={!selected ? 'true' : undefined}
          onClick={() => choose('')}
        >
          <Layers3 size={16} />
          {t('Tất cả sản phẩm', 'All products')}
          <small>{products.length}</small>
        </button>
        <ul>
          {categories.map((root) => (
            <li key={root.id}>
              <div className="pc-node">
                {root.children.length > 0 ? (
                  <button
                    className="pc-icon pc-expand"
                    aria-label={t('Nhánh ', 'Branch ') + root.name}
                    aria-expanded={!!expanded[root.id]}
                    onClick={() => setExpanded((e) => ({ ...e, [root.id]: !e[root.id] }))}
                  >
                    <ChevronRight size={15} />
                  </button>
                ) : (
                  <span className="pc-spacer" />
                )}
                {row(root)}
              </div>
              {expanded[root.id] && (
                <ul>
                  {root.children.map((child) => (
                    <li key={child.id} className="pc-node pc-child">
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
            className="pc-new-category"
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
