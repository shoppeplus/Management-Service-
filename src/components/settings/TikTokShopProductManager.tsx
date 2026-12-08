import { useCallback, useEffect, useState } from 'react'
import { AlertTriangle, CheckCircle2, RefreshCw, Save } from 'lucide-react'
import { useI18n } from '../../i18n'
import {
  integrationSettingsService,
  type TikTokShopProduct,
} from '../../services/integrationSettings'

export default function TikTokShopProductManager({
  shopId,
  accountName,
}: {
  shopId: string
  accountName: string
}) {
  const { t } = useI18n()
  const [products, setProducts] = useState<TikTokShopProduct[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      setProducts((await integrationSettingsService.listTikTokShopProducts(shopId)).products)
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : t('Không tải được sản phẩm của Shop.', 'Unable to load Shop products.'),
      )
    } finally {
      setLoading(false)
    }
  }, [shopId, t])

  useEffect(() => {
    void load()
  }, [load])

  const toggleProduct = (productId: string, assigned: boolean) => {
    setProducts((current) =>
      current.map((product) => (product.id === productId ? { ...product, assigned } : product)),
    )
    setNotice('')
  }

  const save = async () => {
    setSaving(true)
    setError('')
    setNotice('')
    try {
      const productIds = products.filter((product) => product.assigned).map((product) => product.id)
      await integrationSettingsService.setTikTokShopProducts(shopId, productIds)
      setNotice(t('Đã lưu danh sách sản phẩm cho Shop.', 'Shop product list saved.'))
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : t('Không lưu được sản phẩm cho Shop.', 'Unable to save Shop products.'),
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <section
      className="mt-3 rounded-lg border border-slate-200 p-3"
      aria-label={t(`Sản phẩm của ${accountName}`, `Products for ${accountName}`)}
    >
      <header className="mb-2 flex items-center justify-between gap-3">
        <div>
          <h6 className="text-sm font-semibold text-slate-800">
            {t('Sản phẩm thuộc Shop', 'Products linked to Shop')}
          </h6>
          <p className="text-xs text-slate-500">
            {t(
              'Thành viên cần được giao Shop và danh mục phù hợp mới xem hoặc tạo đơn cho các sản phẩm này.',
              'Members need this Shop and a matching category scope to view or order these products.',
            )}
          </p>
        </div>
        <button
          type="button"
          className="button button-secondary"
          disabled={loading || saving}
          onClick={() => void load()}
        >
          <RefreshCw size={14} aria-hidden="true" />
          {t('Tải lại', 'Refresh')}
        </button>
      </header>

      {error && (
        <p className="mb-2 text-sm text-red-700" role="alert">
          <AlertTriangle size={14} aria-hidden="true" /> {error}
        </p>
      )}
      {notice && (
        <p className="mb-2 text-sm text-emerald-700" role="status">
          <CheckCircle2 size={14} aria-hidden="true" /> {notice}
        </p>
      )}
      {loading ? (
        <p className="text-sm text-slate-500">{t('Đang tải sản phẩm…', 'Loading products…')}</p>
      ) : products.length === 0 ? (
        <p className="text-sm text-slate-500">
          {t('Chưa có sản phẩm hoạt động có giá bán.', 'No active products with a sales price.')}
        </p>
      ) : (
        <div className="max-h-64 space-y-1 overflow-y-auto">
          {products.map((product) => (
            <label
              key={product.id}
              className="flex items-start gap-2 rounded px-2 py-1 text-sm hover:bg-slate-50"
            >
              <input
                type="checkbox"
                checked={product.assigned}
                disabled={saving || (!product.eligible && !product.assigned)}
                title={
                  product.eligible
                    ? undefined
                    : t(
                        'Sản phẩm cần đang hoạt động, có giá và khớp tag danh mục của Shop.',
                        'Product must be active, priced, and match a Shop category tag.',
                      )
                }
                onChange={(event) => toggleProduct(product.id, event.target.checked)}
              />
              <span>
                <strong>{product.name}</strong> <code>{product.sku}</code>
                <small className="ml-2 text-slate-500">{product.category || '—'}</small>
              </span>
            </label>
          ))}
        </div>
      )}
      <button
        type="button"
        className="button button-primary mt-3"
        disabled={loading || saving || Boolean(error)}
        onClick={() => void save()}
      >
        <Save size={14} aria-hidden="true" />
        {saving ? t('Đang lưu…', 'Saving…') : t('Lưu sản phẩm Shop', 'Save Shop products')}
      </button>
    </section>
  )
}
