import {
  Boxes,
  ChevronDown,
  ClipboardCheck,
  FileText,
  LayoutDashboard,
  PackageCheck,
  RefreshCw,
  Settings2,
  ShoppingCart,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useId, useState } from 'react'
import { NavLink } from 'react-router-dom'
import { useI18n } from '../../i18n'
import { canAccessInventoryPage, INVENTORY_PAGES } from '../../lib/inventoryNavigation'
import './inventory-sidebar-submenu.css'

const icons = {
  stock: Boxes,
  documents: FileText,
  fulfillment: PackageCheck,
  purchasing: ShoppingCart,
  audit: ClipboardCheck,
  channels: RefreshCw,
  settings: Settings2,
}

const groups = [
  { vi: 'Vận hành', en: 'Operations', id: 'operations' },
  {
    vi: 'Kiểm soát & thiết lập',
    en: 'Control & settings',
    id: 'control',
  },
]

export function InventorySidebarSubmenu({
  expanded,
  active,
  onExpand,
  icon: Icon,
  permissions,
  warrantyBadge,
}: {
  expanded: boolean
  active: boolean
  onExpand: () => void
  icon: LucideIcon
  permissions: string[]
  warrantyBadge: number
}) {
  const { t, label } = useI18n()
  const [open, setOpen] = useState(active)
  const menuId = useId()
  const visible = expanded && open
  const moduleLabel = label('Inventory')

  const pages = INVENTORY_PAGES.filter((page) => page.id !== 'overview').filter((page) =>
    canAccessInventoryPage(page.id, permissions),
  )
  return (
    <div className="module-link-wrapper has-inventory-submenu">
      <button
        type="button"
        className={`module-link inventory-sidebar-toggle${active ? ' active' : ''}`}
        aria-label={moduleLabel}
        title={expanded ? undefined : moduleLabel}
        aria-controls={menuId}
        aria-expanded={visible}
        aria-describedby={warrantyBadge > 0 && expanded ? menuId + '-warranty' : undefined}
        onClick={() => {
          if (!expanded) onExpand()
          setOpen(!visible)
        }}
      >
        <Icon size={18} aria-hidden="true" />
        <span>{moduleLabel}</span>
        {expanded && warrantyBadge > 0 && (
          <span className="inventory-warranty-count" id={menuId + '-warranty'}>
            {warrantyBadge}
            <span className="sr-only"> {t('cảnh báo bảo hành', 'warranty alerts')}</span>
          </span>
        )}
        {expanded && <ChevronDown className="inventory-chevron" size={15} aria-hidden="true" />}
      </button>
      <div id={menuId} className="inventory-sidebar-submenu" hidden={!visible}>
        <NavLink to="/inventory" end>
          <LayoutDashboard size={15} strokeWidth={1.7} aria-hidden="true" />
          {t('Tổng quan kho', 'Inventory overview')}
        </NavLink>
        {groups.map((group) => {
          const items = pages.filter((page) => group.id === page.group)
          if (!items.length) return null
          const headingId = menuId + '-' + group.id
          return (
            <div key={group.id} className="inventory-sidebar-group">
              <div className="inventory-sidebar-heading" id={headingId}>
                {t(group.vi, group.en)}
              </div>
              <ul aria-labelledby={headingId}>
                {items.map((page) => {
                  const Icon = icons[page.id]
                  return (
                    <li key={page.id}>
                      <NavLink to={page.path} end>
                        <Icon size={15} strokeWidth={1.7} aria-hidden="true" />
                        {t(page.vi, page.en)}
                      </NavLink>
                    </li>
                  )
                })}
              </ul>
            </div>
          )
        })}
      </div>
    </div>
  )
}
