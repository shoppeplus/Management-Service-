import { useNavigate } from 'react-router-dom'
import { useI18n } from '../../i18n'
import type { InventorySnapshot } from './types'
import type { InventoryPageId } from './InventoryWorkspaceRoutes'
import { canAccessInventoryPage, INVENTORY_PAGES } from './InventoryWorkspaceRoutes'
import { INV_WS } from '../../components/inventoryShellClasses'

export function InventorySubNavigation({
  data,
  page,
}: {
  data: InventorySnapshot
  page: InventoryPageId
}) {
  const { t } = useI18n()
  const navigate = useNavigate()
  const pages = INVENTORY_PAGES.filter((page) => canAccessInventoryPage(page.id, data.permissions))

  return (
    <nav className={INV_WS.subNav} aria-label={t('Trang trong phân hệ Kho', 'Inventory pages')}>
      <label>
        {t('Trang kho', 'Inventory page')}
        <select
          value={page}
          onChange={(event) => {
            const destination = pages.find((item) => item.id === event.target.value)
            if (destination) navigate(destination.path)
          }}
        >
          {pages.map((item) => (
            <option key={item.id} value={item.id}>
              {t(item.vi, item.en)}
            </option>
          ))}
        </select>
      </label>
    </nav>
  )
}
