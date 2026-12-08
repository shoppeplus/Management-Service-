import { randomUUID } from 'node:crypto'
import { transaction } from '../../database.mjs'
import { isProductCategoryInScope } from '../../lib/category-scope.mjs'
import {
  cleanClientKey,
  fail,
  hasControls,
  isRecord,
  normalizeCategory,
} from './integration-helpers.mjs'

export function createTikTokShopAssignments({ db, now, access, vault, getTikTokShopCatalog }) {
  const {
    requireAdmin,
    requireShopAssignmentAccess,
    shopCategories,
    leaderCanAccessShop,
    requireShopExists,
    requireAssignableUser,
  } = access
  const { listTikTokShopAccountRows, migrateLegacyTikTokShopAccount } = vault
  const assignmentOperations = {
    setTikTokShopProducts(actor, shopId, input) {
      requireAdmin(actor)
      const cleanShopId = cleanClientKey(shopId, 'TikTok Shop ID')
      requireShopExists(actor.tenantId, cleanShopId)
      if (
        !isRecord(input) ||
        Object.keys(input).some((key) => key !== 'productIds') ||
        !Array.isArray(input.productIds) ||
        input.productIds.length > 5000
      )
        fail(400, 'INVALID_FIELDS', 'Danh sách sản phẩm TikTok Shop không hợp lệ.')
      const productIds = input.productIds.map((id) => cleanClientKey(id, 'ID sản phẩm'))
      if (new Set(productIds).size !== productIds.length)
        fail(422, 'DUPLICATE_PRODUCT', 'Danh sách sản phẩm TikTok Shop không được lặp.')
      const products = productIds.length
        ? db
            .prepare(
              `SELECT id FROM inventory_skus
               WHERE tenant_id=? AND active=1 AND price_known=1
                 AND id IN (${productIds.map(() => '?').join(',')})`,
            )
            .all(actor.tenantId, ...productIds)
        : []
      if (products.length !== productIds.length)
        fail(422, 'INVALID_PRODUCT', 'Sản phẩm không tồn tại, chưa có giá hoặc đã ngừng hoạt động.')
      const categories = new Set(shopCategories(actor.tenantId, cleanShopId).map(normalizeCategory))
      if (
        products.length > 0 &&
        (categories.size === 0 ||
          db
            .prepare(
              `SELECT category FROM inventory_skus
               WHERE tenant_id=? AND id IN (${productIds.map(() => '?').join(',')})`,
            )
            .all(actor.tenantId, ...productIds)
            .some((product) => !isProductCategoryInScope(product.category, categories)))
      )
        fail(
          422,
          'PRODUCT_CATEGORY_MISMATCH',
          'Sản phẩm phải thuộc một danh mục đã gắn cho TikTok Shop.',
        )
      const timestamp = now().toISOString()
      transaction(db, () => {
        db.prepare(
          'DELETE FROM tiktokshop_product_assignments WHERE tenant_id=? AND shop_id=?',
        ).run(actor.tenantId, cleanShopId)
        const insert = db.prepare(
          `INSERT INTO tiktokshop_product_assignments(
            tenant_id,shop_id,sku_id,assigned_by,created_at
          ) VALUES(?,?,?,?,?)`,
        )
        for (const productId of productIds)
          insert.run(actor.tenantId, cleanShopId, productId, actor.userId, timestamp)
        db.prepare(
          `INSERT INTO audit_events(id,tenant_id,actor_id,action,entity_id,details_json,created_at)
          VALUES(?,?,?,?,?,?,?)`,
        ).run(
          randomUUID(),
          actor.tenantId,
          actor.userId,
          'tiktokshop.products.update',
          cleanShopId,
          JSON.stringify({ productIds }),
          timestamp,
        )
      })
      return { shopId: cleanShopId, productIds }
    },
    setTikTokShopCatalogMappings(actor, shopId, input) {
      requireAdmin(actor)
      const cleanShopId = cleanClientKey(shopId, 'TikTok Shop ID')
      requireShopExists(actor.tenantId, cleanShopId)
      if (
        !isRecord(input) ||
        Object.keys(input).some((key) => key !== 'mappings') ||
        !Array.isArray(input.mappings) ||
        input.mappings.length > 5000
      )
        fail(400, 'INVALID_FIELDS', 'Danh sách liên kết sản phẩm TikTok Shop không hợp lệ.')
      const mappings = input.mappings.map((mapping) => {
        if (
          !isRecord(mapping) ||
          Object.keys(mapping).some(
            (key) => !['productId', 'externalSkuId', 'internalSkuId'].includes(key),
          )
        )
          fail(400, 'INVALID_FIELDS', 'Liên kết SKU TikTok Shop không hợp lệ.')
        return {
          productId: cleanClientKey(mapping.productId, 'TikTok Shop product ID'),
          externalSkuId: cleanClientKey(mapping.externalSkuId, 'TikTok Shop SKU ID'),
          internalSkuId:
            mapping.internalSkuId === null
              ? null
              : cleanClientKey(mapping.internalSkuId, 'SKU nội bộ'),
        }
      })
      const externalKeys = new Set()
      const internalIds = new Set()
      const categories = new Set(shopCategories(actor.tenantId, cleanShopId).map(normalizeCategory))
      for (const mapping of mappings) {
        const externalKey = `${mapping.productId}:${mapping.externalSkuId}`
        if (externalKeys.has(externalKey))
          fail(422, 'DUPLICATE_MAPPING', 'SKU TikTok Shop không được lặp trong danh sách.')
        externalKeys.add(externalKey)
      }
      for (const mapping of mappings) {
        if (
          !db
            .prepare(
              `SELECT 1 FROM tiktokshop_catalog_skus
             WHERE tenant_id=? AND shop_id=? AND product_id=? AND external_sku_id=?`,
            )
            .get(actor.tenantId, cleanShopId, mapping.productId, mapping.externalSkuId)
        )
          fail(404, 'TIKTOK_SHOP_SKU_NOT_FOUND', 'Không tìm thấy SKU đã đồng bộ từ TikTok Shop.')
        if (mapping.internalSkuId) {
          if (internalIds.has(mapping.internalSkuId))
            fail(422, 'DUPLICATE_MAPPING', 'Mỗi SKU nội bộ chỉ được map một lần cho mỗi Shop.')
          internalIds.add(mapping.internalSkuId)
          const conflictingMapping = db
            .prepare(
              `SELECT product_id,external_sku_id FROM tiktokshop_catalog_skus
               WHERE tenant_id=? AND shop_id=? AND internal_sku_id=?
                 AND NOT (product_id=? AND external_sku_id=?)`,
            )
            .get(
              actor.tenantId,
              cleanShopId,
              mapping.internalSkuId,
              mapping.productId,
              mapping.externalSkuId,
            )
          if (
            conflictingMapping &&
            !externalKeys.has(
              `${conflictingMapping.product_id}:${conflictingMapping.external_sku_id}`,
            )
          )
            fail(
              422,
              'SKU_ALREADY_MAPPED',
              'SKU nội bộ đã được liên kết với một biến thể TikTok Shop khác.',
            )
          const product = db
            .prepare(
              `SELECT id,category FROM inventory_skus
               WHERE tenant_id=? AND id=? AND active=1 AND price_known=1`,
            )
            .get(actor.tenantId, mapping.internalSkuId)
          if (
            !product ||
            categories.size === 0 ||
            !isProductCategoryInScope(product.category, categories)
          )
            fail(
              422,
              'INVALID_PRODUCT_MAPPING',
              'SKU nội bộ phải đang hoạt động, có giá và khớp tag danh mục của Shop.',
            )
        }
      }
      const timestamp = now().toISOString()
      transaction(db, () => {
        const update = db.prepare(
          `UPDATE tiktokshop_catalog_skus SET internal_sku_id=?
           WHERE tenant_id=? AND shop_id=? AND product_id=? AND external_sku_id=?`,
        )
        const assign = db.prepare(
          `INSERT INTO tiktokshop_product_assignments(
            tenant_id,shop_id,sku_id,assigned_by,created_at
          ) VALUES(?,?,?,?,?) ON CONFLICT(tenant_id,shop_id,sku_id) DO NOTHING`,
        )
        for (const mapping of mappings)
          update.run(null, actor.tenantId, cleanShopId, mapping.productId, mapping.externalSkuId)
        for (const mapping of mappings) {
          update.run(
            mapping.internalSkuId,
            actor.tenantId,
            cleanShopId,
            mapping.productId,
            mapping.externalSkuId,
          )
          if (mapping.internalSkuId)
            assign.run(actor.tenantId, cleanShopId, mapping.internalSkuId, actor.userId, timestamp)
        }
        db.prepare(
          `INSERT INTO audit_events(id,tenant_id,actor_id,action,entity_id,details_json,created_at)
           VALUES(?,?,?,?,?,?,?)`,
        ).run(
          randomUUID(),
          actor.tenantId,
          actor.userId,
          'tiktokshop.products.map',
          cleanShopId,
          JSON.stringify({ mappingCount: mappings.length }),
          timestamp,
        )
      })
      return getTikTokShopCatalog(actor, cleanShopId)
    },
    setTikTokShopCategories(actor, shopId, input) {
      requireAdmin(actor)
      const cleanShopId = cleanClientKey(shopId, 'TikTok Shop ID')
      requireShopExists(actor.tenantId, cleanShopId)
      if (
        !isRecord(input) ||
        Object.keys(input).some((key) => key !== 'categories') ||
        !Array.isArray(input.categories) ||
        input.categories.length > 50
      )
        fail(400, 'INVALID_FIELDS', 'Danh sách danh mục TikTok Shop không hợp lệ.')
      const categories = []
      const seen = new Set()
      for (const category of input.categories) {
        if (
          typeof category !== 'string' ||
          !category.trim() ||
          category.length > 120 ||
          hasControls(category)
        )
          fail(422, 'INVALID_CATEGORY', 'Tên danh mục TikTok Shop không hợp lệ.')
        const cleaned = category.trim()
        const normalized = normalizeCategory(cleaned)
        if (seen.has(normalized))
          fail(422, 'DUPLICATE_CATEGORY', 'Danh sách danh mục không được lặp.')
        seen.add(normalized)
        categories.push(cleaned)
      }
      const timestamp = now().toISOString()
      transaction(db, () => {
        db.prepare('DELETE FROM tiktokshop_account_categories WHERE tenant_id=? AND shop_id=?').run(
          actor.tenantId,
          cleanShopId,
        )
        const insert = db.prepare(
          `INSERT INTO tiktokshop_account_categories(
            tenant_id,shop_id,category,assigned_by,created_at
          ) VALUES(?,?,?,?,?)`,
        )
        for (const category of categories)
          insert.run(actor.tenantId, cleanShopId, category, actor.userId, timestamp)
        db.prepare(
          `INSERT INTO audit_events(id,tenant_id,actor_id,action,entity_id,details_json,created_at)
          VALUES(?,?,?,?,?,?,?)`,
        ).run(
          randomUUID(),
          actor.tenantId,
          actor.userId,
          'tiktokshop.categories.update',
          cleanShopId,
          JSON.stringify({ categories }),
          timestamp,
        )
      })
      return { shopId: cleanShopId, categories }
    },
    listTikTokShopAssignmentOptions(actor) {
      requireShopAssignmentAccess(actor)
      const isAdmin = ['owner', 'admin'].includes(actor.role)
      if (isAdmin) migrateLegacyTikTokShopAccount(actor)
      const accounts = listTikTokShopAccountRows.all(actor.tenantId)
      return accounts
        .map((row) => {
          const categories = shopCategories(actor.tenantId, row.shop_id)
          if (!isAdmin && !leaderCanAccessShop(actor, row.shop_id)) return null
          const assignments = db
            .prepare(
              `SELECT a.user_id AS userId,u.name AS userName,u.role
              FROM tiktokshop_user_assignments a
              JOIN users u ON u.tenant_id=a.tenant_id AND u.id=a.user_id
              WHERE a.tenant_id=? AND a.shop_id=? AND u.active=1
                AND (?=1 OR EXISTS (
                  SELECT 1 FROM user_assignments team
                  WHERE team.tenant_id=a.tenant_id
                    AND team.user_id=a.user_id AND team.leader_id=?
                ))
              ORDER BY u.name,u.id`,
            )
            .all(actor.tenantId, row.shop_id, isAdmin ? 1 : 0, actor.userId)
          return {
            shopId: row.shop_id,
            accountName: row.account_name,
            categories,
            assignments,
          }
        })
        .filter(Boolean)
    },
    assignTikTokShop(actor, shopId, input) {
      requireShopAssignmentAccess(actor)
      if (
        !isRecord(input) ||
        Object.keys(input).some((key) => key !== 'userId') ||
        typeof input.userId !== 'string'
      )
        fail(400, 'INVALID_FIELDS', 'Yêu cầu phân công TikTok Shop không hợp lệ.')
      const cleanShopId = cleanClientKey(shopId, 'TikTok Shop ID')
      const cleanUserId = cleanClientKey(input.userId, 'User ID')
      requireShopExists(actor.tenantId, cleanShopId)
      requireAssignableUser(actor, cleanUserId)
      if (actor.role === 'manager' && !leaderCanAccessShop(actor, cleanShopId))
        fail(403, 'FORBIDDEN', 'Shop không nằm trong phạm vi danh mục được cấp cho Leader.')
      const timestamp = now().toISOString()
      transaction(db, () => {
        db.prepare(
          `INSERT INTO tiktokshop_user_assignments(
            tenant_id,shop_id,user_id,assigned_by,created_at
          ) VALUES(?,?,?,?,?) ON CONFLICT(tenant_id,shop_id,user_id) DO NOTHING`,
        ).run(actor.tenantId, cleanShopId, cleanUserId, actor.userId, timestamp)
        db.prepare(
          `INSERT INTO audit_events(id,tenant_id,actor_id,action,entity_id,details_json,created_at)
          VALUES(?,?,?,?,?,?,?)`,
        ).run(
          randomUUID(),
          actor.tenantId,
          actor.userId,
          'tiktokshop.assignment.add',
          cleanShopId,
          JSON.stringify({ userId: cleanUserId }),
          timestamp,
        )
      })
      return { assigned: true, shopId: cleanShopId, userId: cleanUserId }
    },
    unassignTikTokShop(actor, shopId, userId) {
      requireShopAssignmentAccess(actor)
      const cleanShopId = cleanClientKey(shopId, 'TikTok Shop ID')
      const cleanUserId = cleanClientKey(userId, 'User ID')
      requireShopExists(actor.tenantId, cleanShopId)
      requireAssignableUser(actor, cleanUserId)
      if (actor.role === 'manager' && !leaderCanAccessShop(actor, cleanShopId))
        fail(403, 'FORBIDDEN', 'Shop không nằm trong phạm vi danh mục được cấp cho Leader.')
      const timestamp = now().toISOString()
      return transaction(db, () => {
        const result = db
          .prepare(
            'DELETE FROM tiktokshop_user_assignments WHERE tenant_id=? AND shop_id=? AND user_id=?',
          )
          .run(actor.tenantId, cleanShopId, cleanUserId)
        if (!result.changes)
          fail(404, 'TIKTOK_SHOP_ASSIGNMENT_NOT_FOUND', 'Không tìm thấy phân công Shop này.')
        db.prepare(
          `INSERT INTO audit_events(id,tenant_id,actor_id,action,entity_id,details_json,created_at)
          VALUES(?,?,?,?,?,?,?)`,
        ).run(
          randomUUID(),
          actor.tenantId,
          actor.userId,
          'tiktokshop.assignment.remove',
          cleanShopId,
          JSON.stringify({ userId: cleanUserId }),
          timestamp,
        )
        return { removed: true, shopId: cleanShopId, userId: cleanUserId }
      })
    },
  }
  return assignmentOperations
}
