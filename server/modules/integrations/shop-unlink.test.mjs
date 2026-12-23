import { randomBytes } from 'node:crypto'
import { expect } from 'vitest'
import { fixture, test } from '../inventory/test-fixture.mjs'
import { createCryptoVault } from './crypto-vault.mjs'
import { createIntegrationSettings } from './service.mjs'

async function setup(t) {
  const { db, actor } = await fixture(t)
  const encryptionKey = randomBytes(32).toString('base64')
  const service = createIntegrationSettings(db, { encryptionKey, defaults: {} })
  const vault = createCryptoVault(db, { encryptionKey, now: () => new Date() })
  for (const [tenant, shop] of [
    ['tenant-a', 'shop-1'],
    ['tenant-a', 'shop-2'],
    ['tenant-b', 'shop-3'],
  ]) {
    const owner = tenant + '-owner'
    await vault.storeTikTokShopAccounts(tenant, {}, [
      { shopId: shop, accountName: shop, shopCipher: shop },
    ])
    db.prepare('INSERT INTO tiktokshop_account_categories VALUES (?,?,?,?,?)').run(
      tenant,
      shop,
      'QA',
      owner,
      new Date().toISOString(),
    )
    db.prepare('INSERT INTO tiktokshop_user_assignments VALUES (?,?,?,?,?)').run(
      tenant,
      shop,
      owner,
      owner,
      new Date().toISOString(),
    )
  }
  const shops = (table, tenant = actor.tenantId) =>
    db
      .prepare('SELECT shop_id FROM ' + table + ' WHERE tenant_id=? ORDER BY shop_id')
      .all(tenant)
      .map((row) => row.shop_id)
  const check = (expected) => {
    for (const table of [
      'tiktokshop_accounts',
      'tiktokshop_account_categories',
      'tiktokshop_user_assignments',
    ]) {
      expect(shops(table)).toEqual(expected)
      expect(shops(table, 'tenant-b')).toEqual(['shop-3'])
    }
    expect(shops('tiktokshop_shop_registry')).toEqual(['shop-1', 'shop-2'])
    expect(db.prepare('PRAGMA foreign_key_check').all()).toEqual([])
  }
  return { db, actor, service, check }
}

test('rejects cascading deletes and preserves linked shop history', async (t) => {
  const { db, actor, check } = await setup(t)
  const cascades = db
    .prepare(
      `SELECT m.name, f."table" AS parent
    FROM sqlite_schema m JOIN pragma_foreign_key_list(m.name) f
    WHERE m.type='table' AND f.on_delete='CASCADE'`,
    )
    .all()
  expect(cascades).toEqual([])
  expect(() =>
    db
      .prepare('DELETE FROM tiktokshop_accounts WHERE tenant_id=? AND shop_id=?')
      .run(actor.tenantId, 'shop-1'),
  ).toThrow(/FOREIGN KEY/)
  check(['shop-1', 'shop-2'])
})

test('explicitly unlinks only the selected shop, then the remaining shops of that tenant', async (t) => {
  const { actor, service, check } = await setup(t)
  await service.removeTikTokShopAccount(actor, 'shop-1')
  check(['shop-2'])
  await service.remove(actor, 'tiktokshop')
  check([])
})

test('rolls back both assignment lists if disconnect fails', async (t) => {
  const { actor, service, db, check } = await setup(t)
  db.exec(`CREATE TEMP TRIGGER fail_disconnect BEFORE DELETE ON tiktokshop_accounts
    BEGIN SELECT RAISE(ABORT,'disconnect failed'); END`)
  await expect(service.removeTikTokShopAccount(actor, 'shop-1')).rejects.toThrow(
    /disconnect failed/,
  )
  check(['shop-1', 'shop-2'])
  await expect(service.remove(actor, 'tiktokshop')).rejects.toThrow(/disconnect failed/)
  check(['shop-1', 'shop-2'])
})
