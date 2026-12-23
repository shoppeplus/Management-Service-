import { useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Eye, EyeOff, LoaderCircle, LogIn, RefreshCw, UserPlus } from 'lucide-react'
import { useI18n } from '../../i18n'
import { INV } from '../../components/inventoryShellClasses'

type AccountInput = {
  email: string
  password: string
}
type RegistrationInput = AccountInput & {
  companyName: string
  name: string
}

export default function InventoryLogin({
  mode,
  checking,
  busy,
  connectionFailed,
  onLogin,
  onRegister,
  onRetry,
  onModeChange,
}: {
  mode: 'login' | 'register'
  checking: boolean
  busy: boolean
  connectionFailed: boolean
  onLogin: (email: string, password: string) => Promise<boolean>
  onRegister: (input: RegistrationInput) => Promise<boolean>
  onRetry: () => void
  onModeChange: (mode: 'login' | 'register') => void
}) {
  const { t } = useI18n()
  const registering = mode === 'register'
  const [companyName, setCompanyName] = useState('')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [visible, setVisible] = useState(false)
  const [validation, setValidation] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)
  const submitting = useRef(false)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (checking || busy || submitting.current) return
    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setValidation(t('Nhập địa chỉ email hợp lệ.', 'Enter a valid email address.'))
      return
    }
    if (password.length < 10 || password.length > 128 || !password.trim()) {
      setValidation(t('Mật khẩu cần từ 10 đến 128 ký tự.', 'Password must be 10–128 characters.'))
      inputRef.current?.focus()
      return
    }
    if (registering && (companyName.trim().length < 2 || name.trim().length < 2)) {
      setValidation(
        t('Nhập tên doanh nghiệp và họ tên hợp lệ.', 'Enter a valid business and full name.'),
      )
      return
    }
    submitting.current = true
    setValidation('')
    setVisible(false)
    try {
      const succeeded = registering
        ? await onRegister({ companyName: companyName.trim(), name: name.trim(), email, password })
        : await onLogin(email, password)
      if (succeeded) setPassword('')
    } finally {
      submitting.current = false
    }
  }

  return (
    <section
      className={`${INV.panel} m-0 max-w-full !rounded-[16px] shadow-[0_12px_38px_#252b400d]`}
      aria-labelledby="inventory-login-title"
    >
      <div className="border-b border-[#eeebf5] bg-[#faf9fd] px-[30px] pt-[26px] pb-[18px] max-[600px]:px-5 max-[600px]:py-6">
        <div
          className="mb-[10px] grid h-[52px] w-[52px] place-items-center overflow-hidden rounded-[14px] bg-white"
          aria-hidden="true"
        >
          <img src="/ommi-x-mark.png" alt="" className="h-full w-full scale-150 object-cover" />
        </div>
        <span className="mb-[10px] block text-[10px] font-semibold tracking-[1.4px] text-brand-primary">
          OMMI-X
        </span>
        <h2
          id="inventory-login-title"
          className="!text-[23px] leading-[1.35] max-[600px]:!text-[21px]"
        >
          {registering
            ? t('Tạo không gian làm việc', 'Create your workspace')
            : t('Đăng Nhập', 'Sign In')}
        </h2>
        <p className="mt-[13px] mb-0 text-[13px] leading-[1.55] text-ink-secondary">
          {registering
            ? t(
                'Tạo tài khoản quản lý doanh nghiệp. Bạn có thể tạo tài khoản và phân quyền cho nhân viên sau khi đăng nhập.',
                'Create the business owner account. You can add employee accounts and assign roles after signing in.',
              )
            : t(
                'Dùng email và mật khẩu do doanh nghiệp cấp.',
                'Use the email and password provided by your business.',
              )}
        </p>
      </div>
      {checking ? (
        <p
          className="flex items-center gap-[10px] px-[30px] pt-[22px] pb-[26px] text-[13px] text-ink-secondary max-[600px]:px-5 max-[600px]:py-6"
          role="status"
        >
          <LoaderCircle size={18} className="spin" />
          {t('Đang kiểm tra phiên đăng nhập…', 'Checking your session…')}
        </p>
      ) : (
        <div className="px-[30px] pt-[22px] pb-[26px] max-[600px]:px-5 max-[600px]:py-6">
          {connectionFailed && (
            <div className="mb-6 rounded-[8px] bg-[#fff8eb] p-[14px]">
              <p className="mt-0 mb-3 text-[13px] leading-[1.55] text-ink-secondary">
                {t(
                  'Chưa thể kiểm tra phiên. Kiểm tra kết nối máy chủ rồi thử lại.',
                  'Your session could not be checked. Check the server connection and try again.',
                )}
              </p>
              <button
                type="button"
                className="button button-secondary"
                disabled={busy}
                onClick={onRetry}
              >
                <RefreshCw size={15} />
                {t('Thử kết nối lại', 'Retry connection')}
              </button>
            </div>
          )}
          <form
            className={`${INV.formPlain} !gap-3 [&>label]:text-[13px] [&>label]:font-semibold [&>label]:text-[#51566c] [&_input]:!min-h-[44px] [&_input]:!text-[16px]`}
            noValidate
            onSubmit={(event) => void submit(event)}
          >
            {registering && (
              <>
                <label htmlFor="inventory-company-name">
                  {t('Tên doanh nghiệp', 'Business name')}
                </label>
                <input
                  id="inventory-company-name"
                  name="companyName"
                  autoComplete="organization"
                  maxLength={200}
                  required
                  value={companyName}
                  disabled={busy}
                  onChange={(event) => setCompanyName(event.target.value)}
                />
                <label htmlFor="inventory-owner-name">
                  {t('Họ tên chủ tài khoản', 'Account owner name')}
                </label>
                <input
                  id="inventory-owner-name"
                  name="name"
                  autoComplete="name"
                  maxLength={200}
                  required
                  value={name}
                  disabled={busy}
                  onChange={(event) => setName(event.target.value)}
                />
              </>
            )}
            <label htmlFor="inventory-account-email">{t('Email', 'Email')}</label>
            <input
              id="inventory-account-email"
              name="email"
              type="email"
              autoComplete="username"
              maxLength={254}
              required
              value={email}
              disabled={busy}
              onChange={(event) => setEmail(event.target.value)}
            />
            <label htmlFor="inventory-account-password">{t('Mật khẩu', 'Password')}</label>
            <div className="relative min-w-0">
              <input
                ref={inputRef}
                id="inventory-account-password"
                name="password"
                type={visible ? 'text' : 'password'}
                className="!min-h-[46px] !pr-12"
                autoComplete={registering ? 'new-password' : 'current-password'}
                minLength={10}
                maxLength={128}
                required
                spellCheck={false}
                value={password}
                disabled={busy}
                aria-invalid={!!validation}
                aria-describedby={validation ? 'inventory-account-error' : undefined}
                onChange={(event) => {
                  setPassword(event.target.value)
                  setValidation('')
                }}
              />
              <button
                type="button"
                className="absolute inset-y-[1px] right-[1px] grid w-[42px] place-items-center rounded-[5px] text-[#817494] hover:bg-[#f4f1fa]"
                disabled={busy}
                aria-label={
                  visible ? t('Ẩn mật khẩu', 'Hide password') : t('Hiện mật khẩu', 'Show password')
                }
                aria-pressed={visible}
                onClick={() => setVisible((current) => !current)}
              >
                {visible ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
            {validation && (
              <p id="inventory-account-error" className={INV.formError} role="alert">
                {validation}
              </p>
            )}
            <button
              type="submit"
              className="button button-primary !mt-[6px] !min-h-[44px] !text-[13px]"
              disabled={busy}
            >
              {busy ? (
                <LoaderCircle size={16} className="spin" />
              ) : registering ? (
                <UserPlus size={16} />
              ) : (
                <LogIn size={16} />
              )}
              {busy
                ? t('Đang xử lý…', 'Please wait…')
                : registering
                  ? t('Tạo tài khoản doanh nghiệp', 'Create business account')
                  : t('Đăng nhập', 'Sign in')}
            </button>
          </form>
          <p className={`${INV.note} !mt-5 !mb-4`}>
            {t(
              'Mật khẩu được bảo vệ trên máy chủ. Phiên đăng nhập tự kết thúc sau 8 giờ.',
              'Passwords are protected on the server. Sessions expire after 8 hours.',
            )}
          </p>
          <button
            type="button"
            className={`${INV.textButton} inline-block text-[13px]`}
            disabled={busy}
            onClick={() => {
              setValidation('')
              onModeChange(registering ? 'login' : 'register')
            }}
          >
            {registering
              ? t('Đã có tài khoản? Đăng nhập', 'Already have an account? Sign in')
              : t('Tạo tài khoản doanh nghiệp', 'Create a business account')}
          </button>
        </div>
      )}
    </section>
  )
}
