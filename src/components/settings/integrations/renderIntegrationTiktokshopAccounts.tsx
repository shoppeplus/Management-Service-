import { PRODUCT_CATEGORY_TREE } from '../../../lib/productCategories'
import TikTokShopProductManager from '../TikTokShopProductManager'
import TikTokShopSyncManager from '../TikTokShopSyncManager'
import type { IntegrationSettingsPanelViewState } from './useIntegrationSettingsPanelModel'

export function renderIntegrationTiktokshopAccounts(model: IntegrationSettingsPanelViewState) {
  const {
    t,
    tiktokShopAccounts,
    credentialBusy,
    removeTikTokShopAccount,
    updateTikTokShopCategories,
  } = model
  return (
    <section
      className="integration-tiktokshop-accounts"
      aria-label={t('Tài khoản TikTok Shop đã kết nối', 'Connected TikTok Shop accounts')}
    >
      <h5>{t('Shop đã kết nối', 'Connected shops')}</h5>
      {tiktokShopAccounts.length === 0 ? (
        <p>{t('Chưa có shop TikTok Shop nào.', 'No TikTok Shops connected.')}</p>
      ) : (
        <ul>
          {tiktokShopAccounts.map((account) => (
            <li key={account.shopId}>
              <div className="integration-tiktokshop-account-header">
                <span>
                  <strong>{account.accountName}</strong>
                  <small>{account.shopId}</small>
                </span>
                <button
                  className="button button-secondary"
                  type="button"
                  aria-label={t(
                    `Ngắt kết nối ${account.accountName}`,
                    `Disconnect ${account.accountName}`,
                  )}
                  disabled={credentialBusy !== null}
                  onClick={() => void removeTikTokShopAccount(account.shopId)}
                >
                  {t('Ngắt kết nối', 'Disconnect')}
                </button>
              </div>
              <fieldset className="integration-tiktokshop-categories">
                <legend>{t('Danh mục Shop', 'Shop categories')}</legend>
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
              <TikTokShopProductManager shopId={account.shopId} accountName={account.accountName} />
              <TikTokShopSyncManager shopId={account.shopId} accountName={account.accountName} />
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
