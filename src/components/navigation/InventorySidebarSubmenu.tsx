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
import { NAV } from '../navigationClasses'

const subLinkClass =
  'flex min-h-[30px] items-center gap-[9px] rounded-[6px] px-2 py-1 text-[13px] leading-[1.35] text-[#454b5d] hover:bg-brand-primary-light hover:text-brand-primary aria-[current=page]:bg-brand-primary-light aria-[current=page]:font-[650] aria-[current=page]:text-brand-primary aria-[current=page]:shadow-[inset_3px_0_var(--primary)] focus-visible:outline-2 focus-visible:outline-brand-primary focus-visible:-outline-offset-2 pointer-coarse:min-h-[44px]'

const warrantyBadgeClass =
  'rounded-full bg-brand-primary-light px-[6px] py-[1px] text-[11px] text-brand-primary tabular-nums'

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
  warrantyBadge: number | null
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
    <div className={`${NAV.moduleLinkWrapper} flex-col items-center`}>
      <button
        type="button"
        className={`${NAV.moduleLink(expanded, active)} group/inv-toggle${
          active
            ? ' [&[aria-expanded=true]:not(:hover)]:bg-transparent [&[aria-expanded=true]:not(:hover)]:text-inherit [&[aria-expanded=true]:not(:hover)]:shadow-none'
            : ''
        }`}
        aria-label={moduleLabel}
        title={expanded ? undefined : moduleLabel}
        aria-controls={menuId}
        aria-expanded={visible}
        aria-describedby={warrantyBadge !== 0 && expanded ? menuId + '-warranty' : undefined}
        onClick={() => {
          if (!expanded) onExpand()
          setOpen(!visible)
        }}
      >
        <Icon size={18} aria-hidden="true" />
        <span>{moduleLabel}</span>
        {expanded && warrantyBadge === null && (
          <span
            className={warrantyBadgeClass}
            id={menuId + '-warranty'}
            role="status"
            title={t('Không tải được cảnh báo bảo hành', 'Warranty alerts unavailable')}
          >
            <span aria-hidden="true">!</span>
            <span className="sr-only">
              {t('Không tải được cảnh báo bảo hành', 'Warranty alerts unavailable')}
            </span>
          </span>
        )}
        {expanded && warrantyBadge !== null && warrantyBadge > 0 && (
          <span className={warrantyBadgeClass} id={menuId + '-warranty'}>
            {warrantyBadge}
            <span className="sr-only"> {t('cảnh báo bảo hành', 'warranty alerts')}</span>
          </span>
        )}
        {expanded && (
          <ChevronDown
            className="inventory-chevron ms-auto shrink-0 group-aria-[expanded=false]/inv-toggle:-rotate-90"
            size={15}
            aria-hidden="true"
          />
        )}
      </button>
      <div
        id={menuId}
        className="w-full py-1 ps-[10px] pe-[2px] [&_svg]:shrink-0"
        hidden={!visible}
      >
        {warrantyBadge === null && (
          <p className="px-3 py-1 text-xs text-amber-800">
            {t('Không tải được cảnh báo bảo hành.', 'Could not load warranty alerts.')}
          </p>
        )}
        <NavLink to="/inventory" end className={subLinkClass}>
          <LayoutDashboard size={15} strokeWidth={1.7} aria-hidden="true" />
          {t('Tổng quan kho', 'Inventory overview')}
        </NavLink>
        {groups.map((group) => {
          const items = pages.filter((page) => group.id === page.group)
          if (!items.length) return null
          const headingId = menuId + '-' + group.id
          return (
            <div
              key={group.id}
              className="mt-1.5 [&+&]:border-t [&+&]:border-surface-border [&+&]:pt-1.5"
            >
              <div className="px-2 pb-1 text-[11px] font-semibold text-[#62697a]" id={headingId}>
                {t(group.vi, group.en)}
              </div>
              <ul className="m-0 grid list-none gap-[2px] p-0" aria-labelledby={headingId}>
                {items.map((page) => {
                  const Icon = icons[page.id]
                  return (
                    <li key={page.id}>
                      <NavLink to={page.path} end className={subLinkClass}>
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
