import { randomBytes } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { openDatabase } from '../../database.mjs'
import { createCryptoVault } from './crypto-vault.mjs'

describe('TikTok Shop cross-tenant ownership', () => {
  it('allows same-tenant shop renewal and rejects linking the same shop_id to another tenant', async () => {
    const db = openDatabase()
    try {
      for (const id of ['tenant-a', 'tenant-b']) {
        db.prepare('INSERT INTO tenants(id,name,created_at) VALUES(?,?,?)').run(
          id,
          id,
          '2026-12-15T00:00:00.000Z',
        )
      }
      const vault = createCryptoVault(db, {
        encryptionKey: randomBytes(32).toString('base64'),
        defaults: {},
        now: () => new Date('2026-12-15T00:00:00.000Z'),
        requireAdmin: () => {},
        shopCategories: () => [],
      })
      const credentials = {
        appKey: 'app-key',
        appSecret: 'app-secret',
        accessToken: 'tok-1',
        refreshToken: 'ref-1',
      }
      const shop = { shopId: 'shop-999', shopCipher: 'cipher-999', accountName: 'Shop Alpha' }

      await vault.storeTikTokShopAccounts('tenant-a', credentials, [shop])
      await vault.storeTikTokShopAccounts('tenant-a', credentials, [
        { ...shop, accountName: 'Shop Alpha Renewed' },
      ])

      await expect(
        vault.storeTikTokShopAccounts('tenant-b', credentials, [
          { shopId: 'shop-888', shopCipher: 'cipher-888', accountName: 'Shop Beta' },
          shop,
        ]),
      ).rejects.toMatchObject({ status: 409, code: 'TIKTOK_SHOP_CONFLICT' })

      expect(await vault.listTikTokShopAccountRows.all('tenant-b')).toEqual([])
      expect(await vault.listTikTokShopAccountRows.all('tenant-a')).toEqual([
        { shop_id: 'shop-999', account_name: 'Shop Alpha Renewed' },
      ])

      expect(() =>
        db
          .prepare(
            `INSERT INTO tiktokshop_accounts(
              tenant_id,shop_id,ciphertext,nonce,auth_tag,account_name,created_at,updated_at
            ) VALUES(?,?,?,?,?,?,?,?)`,
          )
          .run(
            'tenant-b',
            'shop-999',
            'cipher',
            'nonce',
            'tag',
            'Cross Tenant Duplicate',
            '2026-12-15T00:00:00.000Z',
            '2026-12-15T00:00:00.000Z',
          ),
      ).toThrow(/UNIQUE/)
    } finally {
      db.close()
    }
  })
})
