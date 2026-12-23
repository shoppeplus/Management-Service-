// @vitest-environment node
import { randomUUID } from 'node:crypto'
import { beforeAll, beforeEach, afterEach, expect, it } from 'vitest'
import { openDatabase } from '../../database.mjs'
import { loadModuleRoutes } from '../../route-loader.mjs'
import { createInventory } from '../inventory/service.mjs'
import { PRODUCT_CATEGORY_TREE } from '../../../src/lib/productCategoryTree.ts'

let db, inventory, handleRoute
const actor = (role, tenantId = 'one') => ({ tenantId, userId: tenantId + '-' + role, role })
const owner = actor('owner')
const staff = actor('staff')
const manager = actor('manager')
const other = actor('owner', 'two')
const categories = 'categories'
const products = 'products'

beforeAll(async () => {
  handleRoute = (await loadModuleRoutes()).find(
    (route) => route.module === 'product-catalog',
  ).handleRoute
})
beforeEach(() => {
  db = openDatabase()
  inventory = createInventory(db)
  for (const tenant of ['one', 'two']) {
    db.prepare('INSERT INTO tenants(id,name,created_at) VALUES (?,?,?)').run(
      tenant,
      tenant,
      '2026-01-01',
    )
    for (const role of [
      'owner',
      'admin',
      'manager',
      'staff',
      'receiver',
      'issuer',
      'approver',
      'counter',
      'accountant',
    ])
      db.prepare('INSERT INTO users(id,tenant_id,name,role) VALUES (?,?,?,?)').run(
        actor(role, tenant).userId,
        tenant,
        role,
        role,
      )
  }
})
afterEach(() => db.close())

async function api(method, path, as = owner, body) {
  let result
  expect(
    await handleRoute({
      request: { method },
      url: new URL('/api/v1/catalog/' + path, 'http://localhost'),
      db,
      actor: as,
      pathId: decodeURIComponent,
      readJson: async () => body,
      send: (status, data) => {
        result = { status, ...data }
      },
    }),
  ).toBe(true)
  return result
}
const command = (action, input, as = owner) => inventory.command(as, action, input, randomUUID())
const sku = async (sku, fields = {}, as = owner) =>
  (await command('sku.create', { sku, name: sku, ...fields }, as)).result.id
const grant = (as, category) =>
  db
    .prepare(
      'INSERT INTO user_product_scopes(id,tenant_id,user_id,category,assigned_by,created_at) VALUES (?,?,?,?,?,?)',
    )
    .run(randomUUID(), as.tenantId, as.userId, category, owner.userId, '2026-01-01')
const reject = (promise, status) => expect(promise).rejects.toMatchObject({ status })
const setBundle = (id, components, as = owner) =>
  api('PUT', products + '/' + id + '/bundle', as, { components })
const part = (componentSkuId, quantity) => ({ componentSkuId, quantity })
const stock = async (id, count, reserved = 0, damaged = 0, warranty = 0) => {
  const warehouse = (await command('warehouse.create', { name: 'Kho', code: randomUUID() })).result
    .id
  const location = db
    .prepare('SELECT id FROM locations WHERE tenant_id = ? AND warehouse_id=?')
    .get(owner.tenantId, warehouse).id
  db.prepare(
    'INSERT INTO balances(tenant_id,warehouse_id,location_id,sku_id,on_hand,reserved,damaged,warranty,inventory_value,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?)',
  ).run(
    owner.tenantId,
    warehouse,
    location,
    id,
    count,
    reserved,
    damaged,
    warranty,
    count * 12345,
    '2026-01-01',
  )
}

it('seeds the reference tree exactly once per tenant and retains local edits', async () => {
  const first = (await api('GET', categories)).categories
  expect(first.map((row) => row.name)).toEqual([
    ...PRODUCT_CATEGORY_TREE.map((node) => node.name),
    'Thực phẩm',
  ])
  for (const node of PRODUCT_CATEGORY_TREE) {
    const root = first.find((row) => row.id === node.id)
    expect(root).toMatchObject({ code: node.code, englishName: node.englishName })
    expect(root.children.map(({ id, name, englishName }) => ({ id, name, englishName }))).toEqual(
      node.children.map(({ id, name, englishName }) => ({ id, name, englishName })),
    )
  }
  expect((await api('GET', categories)).categories).toEqual(first)
  const custom = await api('POST', categories, actor('admin'), { code: 'PLANT', name: 'Cây cảnh' })
  expect(custom.status).toBe(201)
  const child = await api('POST', categories, owner, {
    parentId: custom.id,
    code: 'FERN',
    name: 'Dương xỉ',
  })
  await reject(
    api('POST', categories, owner, { parentId: child.id, code: 'SMALL', name: 'Nhỏ' }),
    422,
  )
  await reject(api('PATCH', categories + '/' + custom.id, owner, { parentId: child.id }), 422)
  await reject(api('POST', categories, owner, { code: 'FERN', name: 'Khác' }), 409)
  expect(
    await api('PATCH', categories + '/' + child.id, owner, { name: 'Dương xỉ mới', active: false }),
  ).toMatchObject({ active: false, name: 'Dương xỉ mới' })
  expect((await api('GET', categories, other)).categories).toEqual(first)
  await reject(api('PATCH', categories + '/' + child.id, other, { name: 'Khác' }), 404)
  await reject(api('GET', categories + '?tenantId=two'), 422)
  await reject(api('POST', categories, owner, { code: 'X', name: 'X', tenantId: 'two' }), 422)
})

it.each([manager, staff])(
  'limits $role to assigned branches and forbids tree changes',
  async (as) => {
    const child = await api('POST', categories, owner, {
      parentId: 'cat-food',
      code: 'TEA',
      name: 'Trà',
    })
    grant(as, child.code)
    const tree = (await api('GET', categories, as)).categories
    expect(tree.map((row) => row.id)).toEqual(['cat-food'])
    expect(tree[0].children.map((row) => row.id)).toEqual([child.id])
    await reject(api('PATCH', categories + '/' + child.id, as, { active: false }), 403)
    await reject(api('POST', categories, as, { code: 'X', name: 'X' }), 403)
    await sku('GREEN', { category: 'Trà' })
    await reject(api('PATCH', categories + '/cat-food', owner, { active: false }), 409)
    await reject(api('PATCH', categories + '/' + child.id, owner, { active: false }), 409)
    expect((await api('GET', categories, as)).categories[0].children[0].active).toBe(true)
  },
)

it('computes bundle capacity from four stock layers, validates replacement atomically and prevents nested bundles', async () => {
  const a = await sku('A'),
    b = await sku('B'),
    kit = await sku('KIT', { fulfillmentMode: 'bundle' }),
    another = await sku('KIT2', { fulfillmentMode: 'bundle' })
  await expect(sku('INVALID', { fulfillmentMode: 'unknown' })).rejects.toThrow()
  await stock(a, 22, 4, 2, 1)
  await stock(a, 2)
  await stock(b, 7)
  const recipe = [part(a, 3), part(b, 2)]
  expect((await setBundle(kit, recipe)).components).toEqual(recipe)
  for (const components of [
    [part(kit, 1)],
    [part(another, 1)],
    [part(a, 0)],
    [part(a, 1.5)],
    [part(a, 1), part(a, 2)],
  ])
    await reject(setBundle(kit, components), 422)
  await reject(setBundle(a, recipe), 422)
  await reject(setBundle(kit, [part(await sku('FOREIGN', {}, other), 1)]), 404)
  await reject(setBundle(kit, recipe, staff), 403)
  await expect(command('sku.update', { id: a, fulfillmentMode: 'bundle' })).rejects.toThrow()
  await expect(command('sku.update', { id: kit, fulfillmentMode: 'gift' })).rejects.toThrow()
  const rows = (await api('GET', products)).products
  expect(rows.find((row) => row.id === a)).toMatchObject({
    onHand: 24,
    reserved: 4,
    quarantinedOrDamaged: 3,
    available: 17,
    fulfillmentMode: 'stocked',
  })
  expect(rows.find((row) => row.id === kit)).toMatchObject({
    available: 3,
    components: expect.arrayContaining(recipe),
  })
  await setBundle(kit, [])
  expect((await api('GET', products)).products.find((row) => row.id === kit).available).toBe(0)
  const updated = (
    await command('sku.update', {
      id: kit,
      fulfillmentMode: 'preorder',
      subCategory: 'Limited',
    })
  ).skus.find((row) => row.id === kit)
  expect(updated).toMatchObject({ fulfillmentMode: 'preorder', subCategory: 'Limited' })
})

it('applies the same dynamic scope and cost policy to catalog, snapshot and command replies', async () => {
  await api('POST', categories, owner, { parentId: 'cat-food', code: 'TEA', name: 'Trà' })
  grant(staff, 'TEA')
  grant(manager, 'Food')
  const tea = await sku('TEA', {
    category: 'Thực phẩm',
    subCategory: 'Trà',
    cost: 12345,
    price: 50000,
  })
  const legacy = await sku('LEGACY', { category: 'Trà', cost: 12345 })
  const otherSku = await sku('PHONE', { category: 'Điện tử', cost: 12345 })
  await stock(tea, 2)
  await stock(otherSku, 4)
  for (const as of [staff, manager]) {
    const catalog = (await api('GET', products, as)).products
    const snapshot = await inventory.snapshot(as)
    expect(catalog.map((row) => row.id).sort()).toEqual([tea, legacy].sort())
    expect(snapshot.skus.map((row) => row.id).sort()).toEqual([tea, legacy].sort())
    expect(snapshot.balances.map((row) => row.skuId)).toEqual([tea])
    expect(snapshot.metrics.onHand).toBe(2)
    expect(catalog.find((row) => row.id === tea).price).toBe(50000)
    for (const payload of [snapshot, catalog])
      expect(JSON.stringify(payload)).not.toMatch(
        /"(?:cost|unitCost|averageCost|inventoryValue|totalInventoryValue|staleInventoryValue)"|:12345[,}]/,
      )
  }
  await expect(command('sku.update', { id: otherSku, category: 'Food' }, manager)).rejects.toThrow()
  expect(JSON.stringify(await inventory.snapshot(staff))).not.toContain('PHONE')
  const reply = await command('sku.update', { id: tea, name: 'Trà mới' }, manager)
  expect(JSON.stringify(reply)).not.toMatch(/"cost"|"inventoryValue"|:12345[,}]/)
  for (const role of ['receiver', 'issuer', 'approver', 'counter']) {
    expect((await inventory.snapshot(actor(role))).skus).toHaveLength(3)
    expect((await api('GET', products, actor(role))).products).toHaveLength(3)
  }
  for (const role of ['owner', 'admin', 'accountant']) {
    expect((await inventory.snapshot(actor(role))).balances[0]).toHaveProperty('inventoryValue')
    expect((await api('GET', products, actor(role))).products[0]).toHaveProperty('cost')
  }
  db.prepare(
    'INSERT INTO user_permission_overrides(tenant_id,user_id,permission,granted,updated_by,updated_at) VALUES (?,?,?,?,?,?)',
  ).run(owner.tenantId, staff.userId, 'config.update', 1, owner.userId, '2026-01-01')
  expect((await inventory.snapshot(staff)).skus[0]).toHaveProperty('cost', 12345)
  expect((await api('GET', products, staff)).products).toHaveLength(2)
})

it('preserves SKU and child-only grants through a rename and a move', async () => {
  const child = await api('POST', categories, owner, {
    parentId: 'cat-food',
    code: 'HERB',
    name: 'Thảo mộc',
  })
  grant(staff, 'Thảo mộc')
  grant(manager, 'Food')
  const herb = await sku('HERB', { category: 'Food', subCategory: 'Thảo mộc' })
  await api('PATCH', categories + '/' + child.id, owner, {
    parentId: 'cat-cosmetics',
    name: 'Tinh chất',
  })
  expect((await api('GET', products, staff)).products).toMatchObject([
    { id: herb, category: 'Mỹ phẩm', subCategory: 'Tinh chất' },
  ])
  expect((await api('GET', products, manager)).products).toEqual([])
  await reject(api('PATCH', categories + '/cat-cosmetics', owner, { active: false }), 409)
  await command('sku.update', { id: herb, active: false })
  await api('PATCH', categories + '/cat-cosmetics', owner, { active: false })
  await expect(command('sku.update', { id: herb, active: true })).rejects.toThrow()
  expect((await api('GET', categories, staff)).categories).toEqual([])
})

it('merges manual and synchronized TikTok mappings, deduplicates shops and scopes both reads', async () => {
  grant(staff, 'Food')
  const linked = await sku('LINKED', { category: 'Food', price: 15000 })
  const hidden = await sku('HIDDEN', { category: 'Food' })
  for (const shop of ['shop-a', 'shop-b']) {
    db.prepare('INSERT INTO tiktokshop_shop_registry VALUES (?,?,?,?,?)').run(
      'one',
      shop,
      shop,
      'now',
      'now',
    )
    db.prepare('INSERT INTO tiktokshop_accounts VALUES (?,?,?,?,?,?,?,?)').run(
      'one',
      shop,
      'test',
      'test',
      'test',
      shop,
      'now',
      'now',
    )
    db.prepare(
      "INSERT INTO tiktokshop_catalog_products(tenant_id,shop_id,product_id,title,status,last_seen_at) VALUES (?,?,?,?,'ACTIVATE',?)",
    ).run('one', shop, 'remote', 'Remote', 'now')
    db.prepare(
      "INSERT INTO tiktokshop_catalog_skus(tenant_id,shop_id,product_id,external_sku_id,status,internal_sku_id,last_seen_at) VALUES (?,?,?,?,'ACTIVATE',?,?)",
    ).run('one', shop, 'remote', 'variation', linked, 'now')
  }
  db.prepare('INSERT INTO tiktokshop_user_assignments VALUES (?,?,?,?,?)').run(
    'one',
    'shop-a',
    staff.userId,
    owner.userId,
    'now',
  )
  const assign = db.prepare('INSERT INTO tiktokshop_product_assignments VALUES (?,?,?,?,?)')
  assign.run('one', 'shop-b', linked, owner.userId, 'now')
  assign.run('one', 'shop-b', hidden, owner.userId, 'now')
  expect(
    (await api('GET', products)).products.find((row) => row.id === linked).tiktokShops,
  ).toEqual(['shop-a', 'shop-b'])
  expect((await api('GET', products, staff)).products).toMatchObject([
    { id: linked, tiktokShops: ['shop-a'] },
  ])
  expect((await inventory.snapshot(staff)).skus.map((row) => row.id)).toEqual([linked])
  const path = products + '/' + linked + '/shops/shop-a'
  await reject(api('PUT', path, staff, { linked: false }), 403)
  await reject(api('PUT', path, other, { linked: false }), 404)
  await reject(api('PUT', path, owner, { linked: true }), 422)
  db.prepare('INSERT INTO tiktokshop_account_categories VALUES (?,?,?,?,?)').run(
    'one',
    'shop-a',
    'Food',
    owner.userId,
    'now',
  )
  await api('PUT', path, owner, { linked: true })
  await api('PUT', path, owner, { linked: true })
  await api('PUT', path, owner, { linked: false })
  expect((await api('GET', products)).products.find((p) => p.id === linked).tiktokShops).toEqual([
    'shop-b',
  ])
})
it('saves SKU, public presentation and recipe atomically', async () => {
  const component = await sku('PART')
  const input = {
    fulfillmentMode: 'bundle',
    productId: 'group',
    description: 'Thông tin công khai',
    metadata: { privateNote: 'hidden' },
    components: [part(component, 2)],
  }
  const bundle = await sku('KIT', input)
  await expect(sku('FAILED', { ...input, components: [part(bundle, 1)] })).rejects.toThrow()
  const rows = (await api('GET', products)).products
  expect(rows.find((row) => row.id === bundle)).toMatchObject({
    productId: 'group',
    description: input.description,
    components: input.components,
  })
  expect(rows.some((row) => row.sku === 'FAILED')).toBe(false)
  expect(JSON.stringify(rows)).not.toContain('privateNote')
  await command('sku.update', { id: bundle, fulfillmentMode: 'stocked', components: [] })
  expect((await api('GET', products)).products.find((row) => row.id === bundle).components).toEqual(
    [],
  )
})
