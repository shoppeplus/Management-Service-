import { readFileSync, readdirSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { expect, it } from 'vitest'
import { transaction } from '../../database.mjs'

it('upgrades a populated 053 schema without changing columns, indexes, rowids or shop ownership', () => {
  const db = new DatabaseSync(':memory:')
  const folder = new URL('../../migrations/', import.meta.url)
  const migration = '054_restrict_dependent_deletes.sql'
  const apply = (file) => {
    const sql = readFileSync(new URL(file, folder), 'utf8')
    if (/^\s*PRAGMA foreign_keys\s*=\s*OFF/i.test(sql)) db.exec('PRAGMA foreign_keys = OFF')
    transaction(db, () => db.exec(sql))
    db.exec('PRAGMA foreign_keys = ON')
  }
  const definitions = () =>
    db
      .prepare('SELECT sql FROM sqlite_schema WHERE sql IS NOT NULL ORDER BY type,name')
      .all()
      .map(({ sql }) => sql.replace(/"([a-z_]+)"/g, '$1').replace(/\s+/g, ' '))
  try {
    for (const file of readdirSync(folder)
      .filter((f) => f.endsWith('.sql') && f < migration)
      .sort())
      apply(file)
    const before = definitions()
    const now = new Date().toISOString()
    for (const [index, tenant] of ['first', 'second'].entries()) {
      db.prepare('INSERT INTO tenants(id,name,created_at) VALUES(?,?,?)').run(tenant, tenant, now)
      db.prepare('INSERT INTO users(id,tenant_id,name,role) VALUES(?,?,?,?)').run(
        tenant,
        tenant,
        tenant,
        'owner',
      )
      db.prepare('INSERT INTO tiktokshop_accounts VALUES(?,?,?,?,?,?,?,?)').run(
        tenant,
        tenant,
        'test',
        'test',
        'test',
        tenant,
        now,
        now,
      )
      db.prepare(
        'INSERT INTO tiktokshop_account_categories(rowid,tenant_id,shop_id,category,assigned_by,created_at) VALUES (?,?,?,?,?,?)',
      ).run(100 + index, tenant, tenant, 'QA', tenant, now)
    }
    apply(migration)
    expect(definitions()).toEqual(
      before.map((sql) => sql.replaceAll('ON DELETE CASCADE', 'ON DELETE RESTRICT')),
    )
    for (const [index, tenant] of ['first', 'second'].entries()) {
      expect(
        db
          .prepare(
            'SELECT rowid,shop_id,category,assigned_by FROM tiktokshop_account_categories WHERE tenant_id=?',
          )
          .get(tenant),
      ).toEqual({ rowid: 100 + index, shop_id: tenant, category: 'QA', assigned_by: tenant })
    }
    expect(db.prepare('PRAGMA foreign_key_check').all()).toEqual([])
    expect(db.prepare('PRAGMA integrity_check').get().integrity_check).toBe('ok')
  } finally {
    db.close()
  }
})
