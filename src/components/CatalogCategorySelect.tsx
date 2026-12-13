import type { CategoryBranch } from '../types/productCatalog'
import { categoryOf, matchesLabel } from '../lib/catalogBranches'
import { useI18n } from '../i18n'
interface Props {
  categories: CategoryBranch[]
  category: string
  subCategory: string
  onChange: (category: string, sub: string) => void
  required?: boolean
}
export function CatalogCategorySelect({
  categories,
  category,
  subCategory,
  onChange,
  required,
}: Props) {
  const { t } = useI18n()
  const path = categoryOf(categories, { category, subCategory })
  const roots = categories.filter((c) => c.active || c.id === path?.parent.id)
  const children = path?.parent.children.filter((c) => c.active || c.id === path.child?.id) ?? []
  return (
    <>
      <label>
        <span>{t('Danh mục cha', 'Parent category')}</span>
        <select
          name="category"
          required={required}
          value={path?.parent.name ?? category}
          onChange={(e) => onChange(e.target.value, '')}
        >
          <option value="">{t('Chọn danh mục', 'Select category')}</option>
          {category && !path && <option value={category}>{category}</option>}
          {roots.map((c) => (
            <option key={c.id} value={c.name} disabled={!c.active}>
              {c.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        <span>{t('Danh mục con', 'Subcategory')}</span>
        <select
          name="subCategory"
          disabled={!category}
          value={path?.child?.name ?? subCategory}
          onChange={(e) => onChange(path?.parent.name ?? category, e.target.value)}
        >
          <option value="">{t('Không phân nhóm', 'No subcategory')}</option>
          {subCategory && !children.some((c) => matchesLabel(c, subCategory)) && (
            <option value={subCategory}>{subCategory}</option>
          )}
          {children.map((c) => (
            <option key={c.id} value={c.name} disabled={!c.active}>
              {c.name}
            </option>
          ))}
        </select>
      </label>
    </>
  )
}
