import { useCallback, useEffect, useState } from 'react'
import { useLocation, useNavigate, useNavigationType } from 'react-router-dom'
import { useI18n } from '../../i18n'
import { OPS } from '../../components/operationsClasses'
import { INV } from '../../components/inventoryShellClasses'
import { STANDALONE_DEMO } from '../../lib/featureFlags'
import { LiveOnlyNotice } from '../../components/LiveOnlyNotice'
import { InventoryApiError, inventoryService } from './service'
import InventoryLogin from './InventoryLogin'

const requestedPath = (state: unknown): string => {
  if (!state || typeof state !== 'object' || Array.isArray(state)) return '/dashboard'
  const from = (state as Record<string, unknown>).from
  if (typeof from !== 'string') return '/dashboard'
  try {
    const url = new URL(from, window.location.origin)
    const allowedPaths = new Set([
      '/inbox',
      '/dashboard',
      '/customers',
      '/care',
      '/orders',
      '/logistics',
      '/inventory',
      '/products',
      '/market-intelligence',
      '/reports',
      '/accounting',
      '/team-jobs',
      '/admin',
      '/admin/team',
    ])
    if (url.origin !== window.location.origin || !allowedPaths.has(url.pathname))
      return '/dashboard'
    return `${url.pathname}${url.search}${url.hash}`
  } catch {
    return '/dashboard'
  }
}

export default function InventoryAuthPage() {
  return STANDALONE_DEMO ? <LiveOnlyNotice area="account" /> : <AccountForm />
}

function AccountForm() {
  const { pathname, state } = useLocation()
  const navigate = useNavigate()
  const { t } = useI18n()
  const mode = pathname === '/register' ? 'register' : 'login'
  const returnTo = requestedPath(state)
  const navigationType = useNavigationType()
  // The shell replaces the protected route on expiry. A reload may carry the same state.
  const redirected =
    navigationType === 'REPLACE' && mode === 'login' && typeof state?.from === 'string'
  const [awaitingRetry, setAwaitingRetry] = useState(false)
  const [checking, setChecking] = useState(true)
  const [busy, setBusy] = useState(false)
  const [connectionFailed, setConnectionFailed] = useState(false)
  const [error, setError] = useState('')

  const checkSession = useCallback(async () => {
    setChecking(true)
    setError('')
    setConnectionFailed(false)
    try {
      await inventoryService.checkSession()
      // A feature can return 401 even when the account session is still valid.
      if (redirected) setAwaitingRetry(true)
      else navigate(returnTo, { replace: true })
      return true
    } catch (cause) {
      if (!(cause instanceof InventoryApiError && cause.status === 401)) {
        setError(cause instanceof Error ? cause.message : 'Inventory API error')
        setConnectionFailed(
          !(cause instanceof InventoryApiError) || cause.status === 0 || cause.status >= 500,
        )
      }
      return false
    } finally {
      setChecking(false)
    }
  }, [navigate, redirected, returnTo])

  useEffect(() => {
    void checkSession()
  }, [checkSession])

  useEffect(() => {
    document.title = `${mode === 'register' ? t('Đăng ký', 'Register') : t('Đăng nhập', 'Sign in')} · Ommi-X`
  }, [mode, t])

  const authenticate = async (action: () => Promise<void>) => {
    if (checking || busy) return false
    setBusy(true)
    setError('')
    setConnectionFailed(false)
    let signedIn = false
    try {
      await action()
      signedIn = true
      navigate(returnTo, { replace: true })
      return true
    } catch (cause) {
      if (!signedIn && cause instanceof InventoryApiError && cause.status === 401)
        setError(
          t(
            'Email hoặc mật khẩu không đúng, hoặc tài khoản đã bị khóa.',
            'Email or password is incorrect, or the account has been disabled.',
          ),
        )
      else setError(cause instanceof Error ? cause.message : 'Authentication error')
      setConnectionFailed(
        !(cause instanceof InventoryApiError) || cause.status === 0 || cause.status >= 500,
      )
      return false
    } finally {
      setBusy(false)
    }
  }

  if (awaitingRetry && redirected)
    return (
      <main className={OPS.loading} role="alert">
        <h2>{t('Không thể mở trang', 'Unable to open this page')}</h2>
        <p>
          {t(
            'Phiên đăng nhập vẫn còn hiệu lực. Hãy thử lại hoặc liên hệ quản trị viên nếu lỗi tiếp diễn.',
            'Your session is still active. Try again or contact your administrator if the issue persists.',
          )}
        </p>
        <button
          className="button button-primary"
          onClick={() => navigate(returnTo, { replace: true })}
        >
          {t('Thử lại', 'Try again')}
        </button>
      </main>
    )

  return (
    <main
      className="grid h-dvh min-h-dvh content-center overflow-y-auto bg-[#f6f7fb] p-6 max-[600px]:p-3"
      aria-label={t('Tài khoản Ommi-X', 'Ommi-X account')}
    >
      <div className="mx-auto w-[min(480px,100%)]">
        {error && (
          <div className={INV.error} role="alert">
            {error}
          </div>
        )}
        <InventoryLogin
          mode={mode}
          checking={checking}
          busy={busy}
          connectionFailed={connectionFailed}
          onLogin={(email, password) => authenticate(() => inventoryService.login(email, password))}
          onRegister={(input) => authenticate(() => inventoryService.register(input))}
          onRetry={() => void checkSession()}
          onModeChange={(nextMode) =>
            navigate(nextMode === 'register' ? '/register' : '/login', {
              state: { from: returnTo },
            })
          }
        />
      </div>
    </main>
  )
}
