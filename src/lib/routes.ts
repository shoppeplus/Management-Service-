export const OPERATIONS_MODULES = [
  { name: 'Admin', path: '/admin' },
  { name: 'Dashboard', path: '/dashboard' },
  { name: 'CRM', path: '/customers' },
  { name: 'Customer Care', path: '/care' },
  { name: 'Orders', path: '/orders' },
  { name: 'Logistics', path: '/logistics' },
  { name: 'Inventory', path: '/inventory' },
  { name: 'Products', path: '/products' },
  { name: 'Market Intelligence', path: '/market-intelligence' },
  { name: 'Reports', path: '/reports' },
  { name: 'Accounting', path: '/accounting' },
  { name: 'Team & Jobs', path: '/employee-overview' },
  { name: 'Team & Jobs', path: '/team-jobs' },
  { name: 'Leader Plans', path: '/leader-plans' },
] as const

export const MODULE_ROUTES: Record<string, string> = {
  Admin: '/admin',
  Dashboard: '/dashboard',
  Inbox: '/inbox',
  CRM: '/customers',
  'Customer Care': '/care',
  Orders: '/orders',
  Logistics: '/logistics',
  Inventory: '/inventory',
  Products: '/products',
  'Market Intelligence': '/market-intelligence',
  Reports: '/reports',
  Accounting: '/accounting',
  'Team & Jobs': '/team-jobs',
  'Leader Plans': '/leader-plans',
}

export function resolveOperation(pathname: string) {
  const path = pathname.toLowerCase().replace(/\/+$/, '')
  return OPERATIONS_MODULES.find(
    ({ path: base }) =>
      path === base || (['/admin', '/inventory'].includes(base) && path.startsWith(base + '/')),
  )
}
