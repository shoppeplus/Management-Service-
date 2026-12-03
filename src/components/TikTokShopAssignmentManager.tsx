import { useCallback, useEffect, useState } from 'react'
import { AlertTriangle, CheckCircle2, RefreshCw, Store } from 'lucide-react'
import { useI18n } from '../i18n'
import {
  integrationSettingsService,
  type TikTokShopAssignmentOption,
} from '../modules/settings/service'

type AssignableUser = {
  id: string
  name: string
  role: string
  active: boolean
}

export default function TikTokShopAssignmentManager({ users }: { users: AssignableUser[] }) {
  const { t } = useI18n()
  const [shops, setShops] = useState<TikTokShopAssignmentOption[]>([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      setShops(await integrationSettingsService.listTikTokShopAssignmentOptions())
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : t('Không tải được phân công TikTok Shop.', 'Unable to load TikTok Shop assignments.'),
      )
    } finally {
      setLoading(false)
    }
  }, [t])

  useEffect(() => {
    void load()
  }, [load])

  const toggleAssignment = async (shop: TikTokShopAssignmentOption, user: AssignableUser) => {
    const assigned = shop.assignments.some((item) => item.userId === user.id)
    const key = `${shop.shopId}:${user.id}`
    setBusy(key)
    setError('')
    setNotice('')
    try {
      if (assigned) {
        await integrationSettingsService.unassignTikTokShop(shop.shopId, user.id)
      } else {
        await integrationSettingsService.assignTikTokShop(shop.shopId, user.id)
      }
      setNotice(
        assigned
          ? t(
              `Đã gỡ ${shop.accountName} khỏi ${user.name}.`,
              `${shop.accountName} removed from ${user.name}.`,
            )
          : t(
              `Đã giao ${shop.accountName} cho ${user.name}.`,
              `${shop.accountName} assigned to ${user.name}.`,
            ),
      )
      await load()
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : t('Không cập nhật được phân công Shop.', 'Unable to update Shop assignment.'),
      )
    } finally {
      setBusy('')
    }
  }

  return (
    <section
      className="team-shop-assignment-panel mt-6 space-y-4 rounded-xl border border-slate-200 bg-white p-4"
      aria-label={t('Phân công TikTok Shop', 'TikTok Shop assignments')}
    >
      <header className="flex items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <Store size={16} aria-hidden="true" />
            {t('Phân công Shop theo tài khoản', 'Assign Shops by account')}
          </h2>
          <p className="mt-1 text-xs text-slate-600">
            {t(
              'Leader chỉ thấy Shop có danh mục nằm trong phạm vi được Admin cấp và chỉ gán cho Member thuộc nhóm mình.',
              'Leaders only see Shops whose categories are in their Admin-granted scope and can assign them only to their own Members.',
            )}
          </p>
        </div>
        <button
          type="button"
          className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          disabled={loading}
          onClick={() => void load()}
        >
          <RefreshCw size={14} aria-hidden="true" />
          {t('Tải lại', 'Refresh')}
        </button>
      </header>

      {error && (
        <p
          className="flex items-center gap-2 rounded-lg border border-red-300 bg-red-50 p-3 text-xs text-red-800"
          role="alert"
        >
          <AlertTriangle size={14} aria-hidden="true" />
          {error}
        </p>
      )}
      {notice && (
        <p
          className="flex items-center gap-2 rounded-lg border border-emerald-300 bg-emerald-50 p-3 text-xs text-emerald-800"
          role="status"
        >
          <CheckCircle2 size={14} aria-hidden="true" />
          {notice}
        </p>
      )}

      {loading ? (
        <p>{t('Đang tải…', 'Loading…')}</p>
      ) : shops.length === 0 ? (
        <p className="text-sm text-slate-500">
          {t(
            'Chưa có Shop trong phạm vi được phân công. Shop cần có tag danh mục phù hợp.',
            'No Shops are currently in scope. Shops need a matching category tag.',
          )}
        </p>
      ) : (
        <div className="space-y-3">
          {shops.map((shop) => (
            <fieldset
              key={shop.shopId}
              className="rounded-lg border border-slate-200 p-3"
              aria-label={shop.accountName}
            >
              <legend className="px-1 text-sm font-medium text-slate-900">
                {shop.accountName}
                <span className="ml-2 text-xs font-normal text-slate-500">{shop.shopId}</span>
              </legend>
              <p className="mb-2 text-xs text-slate-500">
                {t('Danh mục:', 'Categories:')}{' '}
                {shop.categories.join(', ') || t('Chưa gắn tag', 'Untagged')}
              </p>
              {users.length === 0 ? (
                <p className="text-xs text-slate-500">
                  {t('Chưa có Member trong nhóm để phân công.', 'No team Members available.')}
                </p>
              ) : (
                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {users.map((user) => {
                    const checked = shop.assignments.some((item) => item.userId === user.id)
                    const key = `${shop.shopId}:${user.id}`
                    return (
                      <label key={user.id} className="flex items-center gap-2 text-sm">
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={busy !== ''}
                          onChange={() => void toggleAssignment(shop, user)}
                        />
                        <span>
                          {user.name} <small className="text-slate-500">({user.role})</small>
                        </span>
                        {busy === key && <RefreshCw size={12} className="animate-spin" />}
                      </label>
                    )
                  })}
                </div>
              )}
            </fieldset>
          ))}
        </div>
      )}
    </section>
  )
}
