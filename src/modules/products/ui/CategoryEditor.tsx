import { useState } from 'react'
import { Modal } from '../../../components/shared'
import { useI18n } from '../../../i18n'
import type { Category, CategoryBranch } from '../types'
import { productsService } from '../service'
import { PC } from './classes'
export function CategoryEditor({
  category,
  categories,
  close,
}: {
  category: Category | null
  categories: CategoryBranch[]
  close: () => void
}) {
  const { t } = useI18n(),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('')
  return (
    <Modal
      title={category ? t('Sửa danh mục', 'Edit category') : t('Thêm danh mục', 'New category')}
      className={PC.categoryModal}
      onClose={() => {
        if (!busy) close()
      }}
    >
      <form
        className={PC.formBase}
        onSubmit={async (e) => {
          e.preventDefault()
          if (busy) return
          const data = new FormData(e.currentTarget)
          setBusy(true)
          setError('')
          try {
            await productsService.saveCategory(category?.id ?? null, {
              name: String(data.get('name')).trim(),
              englishName: String(data.get('englishName')).trim(),
              code: String(data.get('code')).trim(),
              parentId: String(data.get('parent')) || null,
              active: data.has('active'),
            })
            close()
          } catch (e) {
            setError(String(e instanceof Error ? e.message : e))
          } finally {
            setBusy(false)
          }
        }}
      >
        <fieldset disabled={busy}>
          <label>
            {t('Tên danh mục', 'Category name')}
            <input name="name" required maxLength={200} defaultValue={category?.name} />
          </label>
          <label>
            {t('Tên tiếng Anh', 'English name')}
            <input name="englishName" maxLength={200} defaultValue={category?.englishName} />
          </label>
          <label>
            {t('Mã danh mục', 'Category code')}
            <input name="code" required maxLength={64} defaultValue={category?.code} />
          </label>
          <label>
            {t('Thuộc danh mục', 'Parent')}
            <select name="parent" defaultValue={category?.parentId ?? ''}>
              <option value="">{t('Danh mục cấp cha', 'Top-level category')}</option>
              {categories
                .filter((c) => c.active && c.id !== category?.id)
                .map((c) => (
                  <option value={c.id} key={c.id}>
                    {c.name}
                  </option>
                ))}
            </select>
          </label>
          <label className={PC.checkLabel}>
            <input type="checkbox" name="active" defaultChecked={category?.active ?? true} />
            {t('Đang hiển thị', 'Visible')}
          </label>
        </fieldset>
        {error && <p role="alert">{error}</p>}
        <footer>
          <button type="button" onClick={close} disabled={busy}>
            {t('Hủy', 'Cancel')}
          </button>
          <button className={`pc-btn-p min-w-[124px] ${PC.primary}`} disabled={busy}>
            {error ? t('Thử lại', 'Retry') : t('Lưu danh mục', 'Save category')}
          </button>
        </footer>
      </form>
    </Modal>
  )
}
