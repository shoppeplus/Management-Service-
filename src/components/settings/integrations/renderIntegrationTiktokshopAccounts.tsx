import { useState } from 'react'
import { useI18n } from '../../../i18n'
import type { TikTokShopAccount } from '../../../services/integrationSettings'
import { INT } from './classes'
import { DisconnectButton } from './DisconnectButton'
import { PRODUCT_CATEGORY_TREE } from '../../../lib/productCategories'
import TikTokShopProductManager from '../TikTokShopProductManager'
import TikTokShopSyncManager from '../TikTokShopSyncManager'
import type { IntegrationSettingsPanelViewState } from './useIntegrationSettingsPanelModel'

function ShopSync({ account }: { account: TikTokShopAccount }) {
  const { t } = useI18n()
  const [opened, setOpened] = useState(false)
  return (
    <details
      className="col-span-full min-w-0"
      onToggle={(event) => {
        if (event.currentTarget.open) setOpened(true)
      }}
    >
      <summary className="cursor-pointer font-semibold">
        {t('Đồng bộ tin nhắn, sản phẩm và đơn hàng', 'Sync messages, products and orders')}
      </summary>
      {opened && (
        <TikTokShopSyncManager shopId={account.shopId} accountName={account.accountName} />
      )}
    </details>
  )
}

export function TikTokShopAccounts({ model }: { model: IntegrationSettingsPanelViewState }) {
  const {
    t,
    tiktokShopAccounts,
    credentialBusy,
    removeTikTokShopAccount,
    updateTikTokShopCategories,
  } = model
  return (
    <section
      className={INT.tiktokAccounts}
      aria-label={t('Tài khoản TikTok Shop đã kết nối', 'Connected TikTok Shop accounts')}
    >
      <h5 className="text-[14px] font-semibold">
        {t('Cửa hàng đã kết nối', 'Connected shops')} ({tiktokShopAccounts.length})
      </h5>
      {tiktokShopAccounts.length === 0 ? (
        <p>{t('Chưa có cửa hàng nào được kết nối.', 'No TikTok Shops connected.')}</p>
      ) : (
        <ul className={INT.tiktokList}>
          {tiktokShopAccounts.map((account) => (
            <li className={INT.tiktokItem} key={account.shopId}>
              <div className={INT.tiktokHeader}>
                <span>
                  <strong>{account.accountName}</strong>
                  <small>Shop ID: {account.shopId}</small>
                </span>
                <DisconnectButton
                  name={account.accountName}
                  disabled={credentialBusy !== null}
                  onConfirm={() => void removeTikTokShopAccount(account.shopId)}
                />
              </div>
              <fieldset className={INT.tiktokCategories}>
                <legend>{t('Danh mục cửa hàng', 'Shop categories')}</legend>
                {PRODUCT_CATEGORY_TREE.map((category) => (
                  <label key={category.id}>
                    <input
                      type="checkbox"
                      checked={(account.categories ?? []).includes(category.name)}
                      disabled={credentialBusy !== null}
                      onChange={(event) =>
                        void updateTikTokShopCategories(
                          account,
                          category.name,
                          event.target.checked,
                        )
                      }
                    />
                    {category.name}
                  </label>
                ))}
              </fieldset>
              <details open className="col-span-full min-w-0">
                <summary className="cursor-pointer font-semibold">
                  {t('Sản phẩm đã liên kết', 'Linked products')}
                </summary>
                <TikTokShopProductManager
                  shopId={account.shopId}
                  accountName={account.accountName}
                />
              </details>
              <ShopSync account={account} />
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
