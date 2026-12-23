import { useCallback, useState } from 'react'
import { Copy, Package, Store, Warehouse } from 'lucide-react'
import { Modal } from '../../../components/shared'
import { useI18n } from '../../../i18n'
import { money } from '../../../lib/operationDomain'
import { categoryOf, matchesLabel } from '../../../lib/catalogBranches'
import { productsService } from '../service'
import { consultationText } from '../domain'
import { ProductPhoto } from './ProductCatalogTable'
import { useProductResource } from './useProductResource'
import type { CatalogProduct, CategoryBranch } from '../types'
import { PC } from './classes'
function StockTab({ p, canRequest }: { p: CatalogProduct; canRequest: boolean }) {
  const { t } = useI18n(),
    load = useCallback(() => productsService.stock(p.id), [p.id]),
    { data, error, retry } = useProductResource(load)
  const [pending, setPending] = useState(false),
    [feedback, setFeedback] = useState(''),
    [failed, setFailed] = useState(false)
  if (error)
    return (
      <p role="alert">
        {error} <button onClick={retry}>{t('Thử lại', 'Retry')}</button>
      </p>
    )
  if (!data) return <p role="status">{t('Đang tải tồn kho…', 'Loading stock…')}</p>
  return (
    <>
      {data.length === 0 && <p>{t('Chưa có kho.', 'No warehouses.')}</p>}
      {data.map((w) => (
        <section className={PC.stock} key={w.warehouseId}>
          <h3>{w.name}</h3>
          <dl>
            <div>
              <dt>{t('Tồn thực tế', 'On hand')}</dt>
              <dd>{w.onHand}</dd>
            </div>
            <div>
              <dt>{t('Giữ đơn', 'Reserved')}</dt>
              <dd>{w.reserved}</dd>
            </div>
            <div>
              <dt>{t('Khả dụng', 'Available')}</dt>
              <dd>{w.available}</dd>
            </div>
          </dl>
          {canRequest &&
            p.active &&
            (!('active' in w) || w.active === true) &&
            w.available <= p.reorderPoint && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault()
                  if (pending) return
                  const quantity = Number(new FormData(e.currentTarget).get('quantity'))
                  setPending(true)
                  setFeedback('')
                  try {
                    const n = await productsService.restock(w.warehouseId, p.id, quantity)
                    setFailed(false)
                    setFeedback(t('Đã gửi yêu cầu ', 'Request sent ') + n)
                  } catch (e) {
                    setFailed(true)
                    setFeedback(e instanceof Error ? e.message : String(e))
                  } finally {
                    setPending(false)
                  }
                }}
              >
                <label>
                  {t('Số lượng đề xuất', 'Requested quantity')}
                  <input
                    type="number"
                    required
                    min={Math.max(1, w.available + 1)}
                    max={1000000000}
                    step={1}
                    name="quantity"
                    defaultValue={Math.max(1, p.reorderPoint + 1, w.available + 1)}
                  />
                </label>
                <button disabled={pending} className={`pc-btn-p ${PC.primary}`}>
                  {failed
                    ? t('Thử lại', 'Retry')
                    : t('Gửi yêu cầu nhập thêm hàng', 'Request replenishment')}
                </button>
              </form>
            )}
        </section>
      ))}
      {feedback && <p role={failed ? 'alert' : 'status'}>{feedback}</p>}
    </>
  )
}
function ShopEditor({ p, categories }: { p: CatalogProduct; categories: CategoryBranch[] }) {
  const { t } = useI18n(),
    { data, error, retry } = useProductResource(productsService.shops),
    [busy, setBusy] = useState(false),
    [failure, setFailure] = useState('')
  const [failedLink, setFailedLink] = useState<{ id: string; linked: boolean }>()
  async function update(id: string, linked: boolean) {
    setBusy(true)
    setFailure('')
    setFailedLink(undefined)
    try {
      await productsService.setShop(p.id, id, linked)
    } catch (error) {
      setFailedLink({ id, linked })
      setFailure(error instanceof Error ? error.message : String(error))
    } finally {
      setBusy(false)
    }
  }
  const branch = categoryOf(categories, p)
  if (error)
    return (
      <p role="alert">
        {error} <button onClick={retry}>{t('Thử lại', 'Retry')}</button>
      </p>
    )
  if (!data) return <p>{t('Đang tải shop…', 'Loading shops…')}</p>
  const eligible = data.filter(
    (s) =>
      p.tiktokShops.includes(s.shopId) ||
      (p.active &&
        p.price !== null &&
        branch &&
        s.categories.some(
          (label) =>
            matchesLabel(branch.parent, label) ||
            (branch.child && matchesLabel(branch.child, label)),
        )),
  )
  return (
    <>
      {!eligible.length && (
        <p>{t('Chưa có shop phù hợp với ngành hàng.', 'No eligible shops for this category.')}</p>
      )}
      {eligible.map((s) => (
        <div key={s.shopId} className={PC.link}>
          <span>
            {s.accountName} <small>{s.shopId}</small>
          </span>
          <button
            disabled={busy}
            onClick={() => void update(s.shopId, !p.tiktokShops.includes(s.shopId))}
          >
            {p.tiktokShops.includes(s.shopId)
              ? t('Gỡ liên kết', 'Unlink')
              : t('Gán shop', 'Link shop')}
          </button>
        </div>
      ))}
      {failure && (
        <p role="alert">
          {failure}{' '}
          <button
            disabled={busy}
            onClick={() => {
              if (failedLink) void update(failedLink.id, failedLink.linked)
            }}
          >
            {t('Thử lại', 'Retry')}
          </button>
        </p>
      )}
    </>
  )
}
export function ProductDetailDrawer({
  p,
  categories,
  admin,
  canRequest,
  close,
}: {
  p: CatalogProduct
  categories: CategoryBranch[]
  admin: boolean
  canRequest: boolean
  close: () => void
}) {
  const { t, locale } = useI18n(),
    [tab, setTab] = useState(0),
    [copied, setCopied] = useState(''),
    [copyError, setCopyError] = useState(false)
  const tabs = [
    { name: t('Tư vấn bán hàng', 'Sales advice'), icon: Package },
    { name: t('Kênh bán & TikTok Shop', 'Channels & TikTok Shop'), icon: Store },
    { name: t('Tồn theo kho & Đề xuất nhập', 'Stock & replenishment'), icon: Warehouse },
  ]
  return (
    <Modal title={p.name} className={PC.drawer} onClose={close}>
      <div className={PC.detail}>
        <div className={PC.detailHead}>
          <ProductPhoto product={p} />
          <div>
            <small>{p.sku}</small>
            <strong>{money(p.price ?? undefined, locale)}</strong>
          </div>
        </div>
        <nav aria-label={t('Chi tiết sản phẩm', 'Product details')}>
          {tabs.map(({ name, icon: Icon }, i) => (
            <button key={name} aria-pressed={i === tab} onClick={() => setTab(i)}>
              <Icon size={16} />
              {name}
            </button>
          ))}
        </nav>
        {tab === 0 && (
          <section>
            <h3>{t('Thông tin tư vấn', 'Sales information')}</h3>
            <p>{p.description || t('Chưa có mô tả.', 'No description available.')}</p>
            <dl>
              {p.specifications?.map((s, i) => (
                <div key={i}>
                  <dt>{s.label}</dt>
                  <dd>{s.value}</dd>
                </div>
              ))}
              <div>
                <dt>{t('Bảo hành', 'Warranty')}</dt>
                <dd>
                  {p.warrantyMonths === null ? '—' : p.warrantyMonths + ' ' + t('tháng', 'months')}
                </dd>
              </div>
            </dl>
            <button
              className={`pc-btn-p ${PC.primary}`}
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(consultationText(p))
                  setCopyError(false)
                  setCopied(t('Đã sao chép', 'Copied'))
                } catch {
                  setCopyError(true)
                  setCopied(
                    t(
                      'Chưa sao chép được. Hãy cho phép truy cập clipboard.',
                      'Clipboard unavailable. Allow clipboard access.',
                    ),
                  )
                }
              }}
            >
              <Copy size={15} />
              {copyError
                ? t('Thử lại', 'Retry')
                : t('Copy thông tin tư vấn', 'Copy sales information')}
            </button>
            <p role="status">{copied}</p>
          </section>
        )}
        {tab === 1 && (
          <section>
            <h3>TikTok Shop</h3>
            <p>
              {p.tiktokShops.length
                ? p.tiktokShops.join(' · ')
                : t('Chưa liên kết shop', 'No linked shops')}
            </p>
            {admin && <ShopEditor p={p} categories={categories} />}
          </section>
        )}
        {tab === 2 && <StockTab p={p} canRequest={canRequest} />}
      </div>
    </Modal>
  )
}
