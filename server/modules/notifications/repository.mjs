import { randomUUID } from 'node:crypto'
import { category, eventSchema, parse } from './schema.mjs'
import { DomainError } from '../../database.mjs'
import { createAsyncDatabase } from '../../lib/async-database.mjs'

const visible = `FROM user_notifications n LEFT JOIN user_notification_preferences p
 ON p.tenant_id=n.tenant_id AND p.user_id=n.user_id AND p.category=n.category
 WHERE n.tenant_id=? AND n.user_id=? AND n.is_hidden=0 AND COALESCE(p.enabled,1)=1`

export function repository(db, { tenantId, userId }) {
  const asyncDb = createAsyncDatabase(db)
  const keys = [tenantId, userId]
  const preferences = async () => {
    const result = Object.fromEntries(category.options.map((c) => [c, true]))
    for (const row of await asyncDb
      .prepare(
        'SELECT category,enabled FROM user_notification_preferences WHERE tenant_id=? AND user_id=?',
      )
      .all(...keys))
      result[row.category] = Boolean(row.enabled)
    return result
  }
  function changed(result) {
    if (!result.changes) throw new DomainError(404, 'NOT_FOUND', 'Không tìm thấy thông báo.')
    return { ok: true }
  }
  return {
    preferences,
    async savePreferences(values) {
      const save = asyncDb.prepare(
        `INSERT INTO user_notification_preferences(tenant_id,user_id,category,enabled,updated_at) VALUES(?,?,?,?,?)
    ON CONFLICT(tenant_id,user_id,category) DO UPDATE SET enabled=excluded.enabled,updated_at=excluded.updated_at`,
      )
      for (const [key, value] of Object.entries(values))
        await save.run(...keys, key, Number(value), new Date().toISOString())
      return { preferences: await preferences() }
    },
    async list(limit) {
      const rows = await asyncDb
        .prepare(
          `SELECT n.id,n.category,n.priority,n.title,n.body,n.body_en AS bodyEn,
    n.thumbnail_url AS thumbnailUrl,n.target_url AS targetUrl,n.entity_type AS entityType,n.entity_id AS entityId,
    n.is_read AS isRead,n.created_at AS createdAt,n.read_at AS readAt ${visible} ORDER BY n.created_at DESC,n.rowid DESC LIMIT ?`,
        )
        .all(...keys, limit)
      const { unreadCount } = await asyncDb
        .prepare(`SELECT COUNT(*) AS unreadCount ${visible} AND n.is_read=0`)
        .get(...keys)
      return {
        unreadCount,
        items: rows.map((row) => ({ ...row, isRead: Boolean(row.isRead) })),
        preferences: await preferences(),
      }
    },
    async read(id, isRead) {
      return changed(
        await asyncDb
          .prepare(
            'UPDATE user_notifications SET is_read=?,read_at=? WHERE tenant_id=? AND user_id=? AND id=? AND is_hidden=0',
          )
          .run(Number(isRead), isRead ? new Date().toISOString() : null, ...keys, id),
      )
    },
    async hide(id) {
      return changed(
        await asyncDb
          .prepare(
            'UPDATE user_notifications SET is_hidden=1,is_read=1,read_at=COALESCE(read_at,?) WHERE tenant_id=? AND user_id=? AND id=? AND is_hidden=0',
          )
          .run(new Date().toISOString(), ...keys, id),
      )
    },
    async hideAll() {
      await asyncDb
        .prepare(
          'UPDATE user_notifications SET is_hidden=1,is_read=1,read_at=COALESCE(read_at,?) WHERE tenant_id=? AND user_id=? AND is_hidden=0',
        )
        .run(new Date().toISOString(), ...keys)
      return { ok: true }
    },
    async readAll() {
      await asyncDb
        .prepare(
          'UPDATE user_notifications SET is_read=1,read_at=? WHERE tenant_id=? AND user_id=? AND is_read=0',
        )
        .run(new Date().toISOString(), ...keys)
      return { ok: true }
    },
  }
}

export async function atomicNotificationAsync(db, write) {
  const asyncDb = createAsyncDatabase(db)
  if (db.isTransaction || asyncDb.isTransaction) return write(asyncDb)
  if (asyncDb.dialect === 'postgres' || typeof db.exec !== 'function')
    return asyncDb.transaction(write)
  if (db.isTransaction !== undefined) return asyncDb.transaction(write)
  db.exec('SAVEPOINT notify_users')
  try {
    const result = await write(asyncDb)
    db.exec('RELEASE notify_users')
    return result
  } catch (error) {
    db.exec('ROLLBACK TO notify_users')
    db.exec('RELEASE notify_users')
    throw error
  }
}

export function createAsyncWriter(db) {
  const asyncDb = createAsyncDatabase(db)
  const insert = asyncDb.prepare(
    `INSERT INTO user_notifications(id,tenant_id,user_id,category,priority,title,body,body_en,thumbnail_url,target_url,entity_type,entity_id,created_at)
  SELECT ?,tenant_id,id,?,?,?,?,?,?,?,?,?,? FROM users WHERE tenant_id=? AND id=? AND active=1 AND status='active'
  ON CONFLICT(tenant_id,user_id,category,entity_type,entity_id) WHERE resolved_at IS NULL DO NOTHING`,
  )
  return async (event, createdAt = new Date().toISOString()) => {
    let created = 0
    for (const userId of new Set(event.userIds)) {
      created += (
        await insert.run(
          randomUUID(),
          event.category,
          event.priority,
          event.title,
          event.body,
          event.bodyEn ?? null,
          event.thumbnailUrl ?? null,
          event.targetUrl ?? null,
          event.entityType ?? null,
          event.entityId ?? null,
          createdAt,
          event.tenantId,
          userId,
        )
      ).changes
    }
    return { created }
  }
}

export async function notifyUsersAsync(db, input) {
  const event = parse(eventSchema, input)
  return atomicNotificationAsync(db, (tx) => createAsyncWriter(tx)(event))
}
