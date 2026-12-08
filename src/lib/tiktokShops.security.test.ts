// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  connectTikTokShopAccount,
  loadActiveTikTokShops,
  TIKTOK_SHOPS_STORAGE_KEY,
} from './tiktokShops'

afterEach(() => {
  localStorage.clear()
  vi.unstubAllEnvs()
})

describe('TikTok Shop client credential handling', () => {
  it('removes previously persisted OAuth credentials when loading shop accounts', () => {
    localStorage.setItem(
      TIKTOK_SHOPS_STORAGE_KEY,
      JSON.stringify([
        {
          shopId: 'legacy-shop',
          accountName: 'Legacy Shop',
          appKey: 'legacy-app-key',
          appSecret: 'legacy-app-secret',
          accessToken: 'legacy-access-token',
        },
      ]),
    )
    vi.stubEnv('MODE', 'production')
    vi.stubEnv('VITEST', 'false')

    const [shop] = loadActiveTikTokShops()

    expect(shop).toMatchObject({ shopId: 'legacy-shop', accountName: 'Legacy Shop' })
    expect(shop).not.toHaveProperty('appKey')
    expect(shop).not.toHaveProperty('appSecret')
    expect(shop).not.toHaveProperty('accessToken')
    expect(localStorage.getItem(TIKTOK_SHOPS_STORAGE_KEY)).not.toContain('legacy-app-secret')
    expect(localStorage.getItem(TIKTOK_SHOPS_STORAGE_KEY)).not.toContain('legacy-access-token')
  })

  it('does not use or persist a client-side fallback app secret when connecting a shop', () => {
    localStorage.clear()

    const { added } = connectTikTokShopAccount({
      shopId: 'new-shop',
      accountName: 'New Shop',
      categoryName: 'Thời trang',
    })

    expect(added).not.toHaveProperty('appSecret')
    expect(localStorage.getItem(TIKTOK_SHOPS_STORAGE_KEY)).not.toContain('appSecret')
    expect(localStorage.getItem(TIKTOK_SHOPS_STORAGE_KEY)).not.toContain('ad28cb6c')
  })
})
