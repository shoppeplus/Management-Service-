import { Link } from 'react-router-dom'
import { useI18n } from '../i18n'

const destinations = {
  inventory: [
    'Quản lý kho',
    'Warehouse management',
    '/products',
    'Xem tồn kho theo sản phẩm',
    'View product stock',
  ],
  accounting: ['Kế toán', 'Accounting', '/reports', 'Xem báo cáo Demo', 'View Demo reports'],
  employees: [
    'Tổng quan nhân viên',
    'Employee overview',
    '/admin/work',
    'Xem phân công Demo',
    'View Demo workload',
  ],
  account: [
    'Tài khoản Ommi-X',
    'Ommi-X account',
    '/dashboard',
    'Tiếp tục dùng Demo',
    'Continue with Demo',
  ],
} as const

export function LiveOnlyNotice({ area }: { area: keyof typeof destinations }) {
  const { t } = useI18n()
  const [vi, en, href, actionVi, actionEn] = destinations[area]
  return (
    <section className="mx-auto my-10 flex w-[calc(100%-2rem)] max-w-lg flex-col items-start gap-4 rounded-2xl border border-slate-200 bg-white p-6 text-slate-900">
      <h1 className="text-xl font-semibold">{t(vi, en)}</h1>
      <p className="text-base leading-6 text-slate-600">
        {t(
          'Bạn đang dùng bản Demo độc lập. Để sử dụng tính năng này, hãy đăng nhập vào phiên bản Live của doanh nghiệp.',
          'You are using the standalone Demo. Sign in to your organization’s Live workspace to use this feature.',
        )}
      </p>
      <Link className="button button-primary" to={href}>
        {t(actionVi, actionEn)}
      </Link>
    </section>
  )
}
