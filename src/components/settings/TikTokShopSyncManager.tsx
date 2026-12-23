import { useCallback, useEffect, useState } from 'react'
import { AlertTriangle, CheckCircle2, Download, RefreshCw, Save } from 'lucide-react'
import { useI18n } from '../../i18n'
import { notifyInboxUpdated } from '../notifications/inboxEvents'
import {
  integrationSettingsService,
  type TikTokShopCatalog,
  type TikTokShopOrderImportResult,
  type TikTokShopOrderWarehouse,
} from '../../services/integrationSettings'

export default function TikTokShopSyncManager({
  shopId,
  accountName,
}: {
  shopId: string
  accountName: string
}) {
  const { t } = useI18n()
  const [catalog, setCatalog] = useState<TikTokShopCatalog | null>(null)
  const [warehouses, setWarehouses] = useState<TikTokShopOrderWarehouse[]>([])
  const [warehouseId, setWarehouseId] = useState('')
  const [result, setResult] = useState<TikTokShopOrderImportResult | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [nextCatalog, nextWarehouses] = await Promise.all([
        integrationSettingsService.getTikTokShopCatalog(shopId),
        integrationSettingsService.listTikTokShopOrderWarehouses(),
      ])
      setCatalog(nextCatalog)
      setWarehouses(nextWarehouses)
      setWarehouseId((current) =>
        nextWarehouses.some((warehouse) => warehouse.id === current)
          ? current
          : (nextWarehouses[0]?.id ?? ''),
      )
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : t(
              'Không tải được dữ liệu đồng bộ TikTok Shop.',
              'Unable to load TikTok Shop sync data.',
            ),
      )
    } finally {
      setLoading(false)
    }
  }, [shopId, t])

  useEffect(() => {
    void load()
  }, [load])

  const syncCatalog = async () => {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const sync = await integrationSettingsService.syncTikTokShopCatalog(shopId)
      setCatalog(await integrationSettingsService.getTikTokShopCatalog(shopId))
      setNotice(
        t(
          `Đã đồng bộ ${sync.productCount} sản phẩm và ${sync.skuCount} biến thể.`,
          `Synced ${sync.productCount} products and ${sync.skuCount} variants.`,
        ),
      )
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : t('Không đồng bộ được catalog TikTok Shop.', 'Unable to sync the TikTok Shop catalog.'),
      )
    } finally {
      setBusy(false)
    }
  }

  const saveMappings = async () => {
    if (!catalog) return
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const updated = await integrationSettingsService.setTikTokShopCatalogMappings(
        shopId,
        catalog.variants.map(({ productId, externalSkuId, internalSkuId }) => ({
          productId,
          externalSkuId,
          internalSkuId,
        })),
      )
      setCatalog(updated)
      setNotice(t('Đã lưu liên kết SKU.', 'SKU mappings saved.'))
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : t('Không lưu được liên kết SKU.', 'Unable to save SKU mappings.'),
      )
    } finally {
      setBusy(false)
    }
  }

  const syncOrders = async () => {
    if (!warehouseId) return
    setBusy(true)
    setError('')
    setNotice('')
    setResult(null)
    try {
      const syncResult = await integrationSettingsService.syncTikTokShopOrders(shopId, warehouseId)
      setResult(syncResult)
      setNotice(
        t(
          `Đã nhập ${syncResult.importedCount} đơn nháp; ${syncResult.skippedCount} đơn cần xử lý.`,
          `Imported ${syncResult.importedCount} draft orders; ${syncResult.skippedCount} need attention.`,
        ),
      )
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : t('Không nhập được đơn TikTok Shop.', 'Unable to import TikTok Shop orders.'),
      )
    } finally {
      setBusy(false)
    }
  }

  const syncInboxMessages = async () => {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const synced = await integrationSettingsService.syncTikTokShopMessages(shopId)
      notifyInboxUpdated()
      setNotice(
        t(
          `Đã nhập ${synced.importedMessages} tin nhắn trong ${synced.importedConversations} hội thoại.${synced.hasMoreConversations ? ' Còn hội thoại khác, hãy đồng bộ lại.' : ''}`,
          `Imported ${synced.importedMessages} messages across ${synced.importedConversations} conversations.${synced.hasMoreConversations ? ' More conversations are available; sync again.' : ''}`,
        ),
      )
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : t(
              'Không đồng bộ được tin nhắn TikTok Shop vào Inbox.',
              'Unable to sync TikTok Shop messages to Inbox.',
            ),
      )
    } finally {
      setBusy(false)
    }
  }

  const updateMapping = (
    productId: string,
    externalSkuId: string,
    internalSkuId: string | null,
  ) => {
    setCatalog((current) =>
      current
        ? {
            ...current,
            variants: current.variants.map((variant) =>
              variant.productId === productId && variant.externalSkuId === externalSkuId
                ? { ...variant, internalSkuId }
                : variant,
            ),
          }
        : current,
    )
    setNotice('')
  }

  return (
    <section
      className="mt-3 rounded-lg border border-slate-200 p-3"
      aria-label={t(`Đồng bộ TikTok Shop ${accountName}`, `TikTok Shop sync for ${accountName}`)}
    >
      <header className="mb-3 flex items-center justify-between gap-3">
        <div>
          <h6 className="text-sm font-semibold text-slate-800">
            {t('Catalog và đơn hàng TikTok Shop', 'TikTok Shop catalog and orders')}
          </h6>
          <p className="text-xs text-slate-500">
            {t(
              'Đồng bộ biến thể, ghép SKU nội bộ rồi nhập đơn đủ thông tin thành bản nháp để nhân viên duyệt.',
              'Sync variants, map internal SKUs, then import complete orders as drafts for staff review.',
            )}
          </p>
        </div>
        <button
          type="button"
          className="button button-secondary"
          disabled={loading || busy}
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
        <p className="text-sm text-slate-500">{t('Đang tải dữ liệu…', 'Loading data…')}</p>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              className="button button-secondary"
              disabled={busy}
              onClick={() => void syncInboxMessages()}
            >
              <RefreshCw size={14} aria-hidden="true" />
              {t('Đồng bộ tin nhắn vào Inbox', 'Sync messages to Inbox')}
            </button>
            <button
              type="button"
              className="button button-secondary"
              disabled={busy}
              onClick={() => void syncCatalog()}
            >
              <RefreshCw size={14} aria-hidden="true" />
              {t('Đồng bộ sản phẩm TikTok', 'Sync TikTok products')}
            </button>
            <span className="text-xs text-slate-500">
              {catalog?.lastSyncedAt
                ? t(
                    `Lần đồng bộ gần nhất: ${new Date(catalog.lastSyncedAt).toLocaleString('vi-VN')}`,
                    `Last synced: ${new Date(catalog.lastSyncedAt).toLocaleString('en-US')}`,
                  )
                : t('Chưa đồng bộ catalog.', 'Catalog not synced yet.')}
            </span>
          </div>

          {!catalog?.variants.length ? (
            <p className="mt-2 text-sm text-slate-500">
              {t(
                'Chưa có biến thể. Hãy đồng bộ catalog trước.',
                'No variants yet. Sync the catalog first.',
              )}
            </p>
          ) : (
            <>
              <div className="mt-3 max-h-72 space-y-2 overflow-y-auto">
                {catalog.variants.map((variant) => {
                  const key = `${variant.productId}:${variant.externalSkuId}`
                  const usedByOtherVariants = new Set(
                    catalog.variants
                      .filter(
                        (candidate) =>
                          candidate.internalSkuId &&
                          `${candidate.productId}:${candidate.externalSkuId}` !== key,
                      )
                      .map((candidate) => candidate.internalSkuId),
                  )
                  const choices = catalog.internalProducts.filter(
                    (product) =>
                      (product.eligible || product.id === variant.internalSkuId) &&
                      (!usedByOtherVariants.has(product.id) ||
                        product.id === variant.internalSkuId),
                  )
                  return (
                    <label
                      key={key}
                      className="grid gap-1 rounded border border-slate-100 p-2 text-sm sm:grid-cols-[minmax(0,1fr)_minmax(12rem,1fr)]"
                    >
                      <span>
                        <strong>{variant.title}</strong>
                        <span className="ml-2 text-xs text-slate-500">
                          {variant.sellerSku || variant.externalSkuId}
                        </span>
                      </span>
                      <select
                        aria-label={t(
                          `SKU nội bộ cho ${variant.title} ${variant.sellerSku || variant.externalSkuId}`,
                          `Internal SKU for ${variant.title} ${variant.sellerSku || variant.externalSkuId}`,
                        )}
                        value={variant.internalSkuId ?? ''}
                        disabled={busy}
                        onChange={(event) =>
                          updateMapping(
                            variant.productId,
                            variant.externalSkuId,
                            event.target.value || null,
                          )
                        }
                      >
                        <option value="">{t('Chưa liên kết', 'Not mapped')}</option>
                        {choices.map((product) => (
                          <option key={product.id} value={product.id}>
                            {product.sku} · {product.name}
                          </option>
                        ))}
                      </select>
                    </label>
                  )
                })}
              </div>
              <button
                type="button"
                className="button button-secondary mt-2"
                disabled={busy}
                onClick={() => void saveMappings()}
              >
                <Save size={14} aria-hidden="true" />
                {t('Lưu liên kết SKU', 'Save SKU mappings')}
              </button>
            </>
          )}

          <div className="mt-4 border-t border-slate-200 pt-3">
            <h6 className="text-sm font-semibold text-slate-800">
              {t('Nhập đơn thành bản nháp', 'Import orders as drafts')}
            </h6>
            <p className="mb-2 text-xs text-slate-500">
              {t(
                'Chỉ nhập đơn đang xử lý có đủ thông tin và SKU đã ghép. Nhân viên cần đối chiếu giá, phí và thanh toán trước khi xác nhận.',
                'Only active orders with complete details and mapped SKUs are imported. Staff must verify prices, fees, and payment before confirmation.',
              )}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label={t('Kho nhập đơn TikTok Shop', 'Warehouse for TikTok Shop orders')}
                value={warehouseId}
                disabled={busy || warehouses.length === 0}
                onChange={(event) => setWarehouseId(event.target.value)}
              >
                <option value="">{t('Chọn kho', 'Select warehouse')}</option>
                {warehouses.map((warehouse) => (
                  <option key={warehouse.id} value={warehouse.id}>
                    {warehouse.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="button button-primary"
                disabled={busy || !warehouseId}
                onClick={() => void syncOrders()}
              >
                <Download size={14} aria-hidden="true" />
                {t('Đồng bộ đơn 30 ngày', 'Import orders (30 days)')}
              </button>
              {warehouses.length === 0 && (
                <span className="text-xs text-amber-700">
                  {t('Cần có ít nhất một kho đang hoạt động.', 'An active warehouse is required.')}
                </span>
              )}
            </div>
          </div>

          {result && (
            <div className="mt-3 rounded bg-slate-50 p-2 text-sm" role="status">
              <p>
                {t('Nháp được tạo:', 'Drafts created:')} {result.importedCount} ·{' '}
                {t('Đã nhập trước:', 'Already imported:')} {result.alreadyImportedCount} ·{' '}
                {t('Bỏ qua trạng thái:', 'Ignored statuses:')} {result.ignoredStatusCount} ·{' '}
                {t('Cần xử lý:', 'Need attention:')} {result.skippedCount}
              </p>
              {result.skipped.length > 0 && (
                <ul className="mt-1 list-inside list-disc text-xs text-amber-800">
                  {result.skipped.map((item) => (
                    <li key={`${item.orderId}:${item.reason}`}>
                      {item.orderId}: {item.reason}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </>
      )}
    </section>
  )
}
