import { lazy, Suspense, useCallback, useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { Navigate, Outlet, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { APP_MODE } from './services/inboxService'
import { AUTH_SESSION_EXPIRED_EVENT } from './services/authSession'
import { InventoryApiError, inventoryService } from './modules/inventory/service'
import I18nProvider from './i18n/I18nProvider'
import { useI18n } from './i18n'
import { LoadingSkeleton } from './components/LoadingSkeleton'
import {
  AppAccessContext,
  DEMO_ACCESS,
  canAccessModule,
  getDefaultRoute,
  useAppAccess,
} from './lib/access'
import type { AppAccess } from './lib/access'
import type { ModuleManifest } from './types/moduleManifest'
import './modules/operations/operations.css'

const OperationsLayout = lazy(() => import('./modules/operations/OperationsLayout'))
const InventoryAuthPage = lazy(() => import('./modules/inventory/InventoryAuthPage'))

const manifestModules = import.meta.glob<{ manifest?: ModuleManifest }>(
  './modules/*/manifest.{ts,tsx}',
  { eager: true },
)
const discoveredRoutes = Object.values(manifestModules).flatMap((mod) => mod.manifest?.routes ?? [])
const standaloneRoutes = discoveredRoutes.filter((route) => route.layout === 'standalone')
const operationsRoutes = discoveredRoutes.filter((route) => route.layout === 'operations')

export default function App() {
  return (
    <I18nProvider>
      <Suspense fallback={<LoadingSkeleton />}>
        <Routes>
          <Route path="/login" element={<InventoryAuthPage />} />
          <Route path="/register" element={<InventoryAuthPage />} />
          <Route element={<RequireAuthentication />}>
            {standaloneRoutes.map((route) => (
              <Route
                key={route.path}
                path={route.path}
                element={renderGuardedRoute(route.moduleAccess, route.element)}
              />
            ))}
            <Route element={<OperationsLayout />}>
              {operationsRoutes.map((route) => (
                <Route
                  key={route.path}
                  path={route.path}
                  element={renderGuardedRoute(route.moduleAccess, route.element)}
                />
              ))}
            </Route>
            <Route path="/access-denied" element={<AccessDeniedPage />} />
            <Route path="*" element={<DefaultRoute />} />
          </Route>
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </Suspense>
    </I18nProvider>
  )
}

function RequireAuthentication() {
  const { pathname, search, hash } = useLocation()
  const navigate = useNavigate()
  const { t } = useI18n()
  const [status, setStatus] = useState<'checking' | 'authenticated' | 'unauthenticated' | 'error'>(
    APP_MODE === 'live' ? 'checking' : 'authenticated',
  )
  const [access, setAccess] = useState<AppAccess>(DEMO_ACCESS)
  const [error, setError] = useState('')
  const from = `${pathname}${search}${hash}`
  const checkSession = useCallback(async () => {
    if (APP_MODE !== 'live') {
      setAccess(DEMO_ACCESS)
      setStatus('authenticated')
      return
    }
    setStatus('checking')
    setError('')
    try {
      const session = await inventoryService.checkSession()
      setAccess({ role: session.user.role, permissions: session.permissions })
      setStatus('authenticated')
    } catch (cause) {
      if (cause instanceof InventoryApiError && cause.status === 401) {
        setStatus('unauthenticated')
        return
      }
      setError(
        cause instanceof Error
          ? cause.message
          : t('Không thể xác minh phiên đăng nhập.', 'Unable to verify the sign-in session.'),
      )
      setStatus('error')
    }
  }, [t])

  useEffect(() => {
    void checkSession()
  }, [checkSession])

  useEffect(() => {
    if (status === 'unauthenticated') navigate('/login', { replace: true, state: { from } })
  }, [from, navigate, status])

  useEffect(() => {
    const expire = () => navigate('/login', { replace: true, state: { from } })
    window.addEventListener(AUTH_SESSION_EXPIRED_EVENT, expire)
    return () => window.removeEventListener(AUTH_SESSION_EXPIRED_EVENT, expire)
  }, [from, navigate])

  if (status === 'authenticated')
    return (
      <AppAccessContext.Provider value={access}>
        <Outlet />
      </AppAccessContext.Provider>
    )
  if (status === 'unauthenticated' || status === 'checking') return <LoadingSkeleton />
  return (
    <main className="ops-load-error" role="alert">
      <h2>{t('Không thể xác minh phiên đăng nhập', 'Unable to verify sign-in')}</h2>
      <p>{error}</p>
      <button className="button button-primary" onClick={() => void checkSession()}>
        {t('Thử lại', 'Retry')}
      </button>
    </main>
  )
}

function renderGuardedRoute(moduleAccess: string | undefined, element: ReactNode) {
  return moduleAccess ? (
    <RequireModuleAccess module={moduleAccess}>{element}</RequireModuleAccess>
  ) : (
    element
  )
}

function RequireModuleAccess({ module, children }: { module: string; children: ReactNode }) {
  const access = useAppAccess()
  return canAccessModule(module, access) ? (
    children
  ) : (
    <Navigate to={getDefaultRoute(access)} replace />
  )
}

function DefaultRoute() {
  const access = useAppAccess()
  return <Navigate to={getDefaultRoute(access)} replace />
}

function AccessDeniedPage() {
  const { t } = useI18n()
  return (
    <main className="ops-load-error">
      <h1>{t('Chưa được cấp chức năng', 'No assigned workspace')}</h1>
      <p>
        {t(
          'Tài khoản này chưa được cấp quyền vào phân hệ nào. Hãy liên hệ quản trị viên để cập nhật vai trò.',
          'This account has no assigned workspace. Contact an administrator to update its role.',
        )}
      </p>
    </main>
  )
}
