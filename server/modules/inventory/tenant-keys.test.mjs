import { expect, it } from 'vitest'
import { openDatabase } from '../../database.mjs'

it('scopes every business primary key and reference to the tenant', () => {
  const db = openDatabase()
  try {
    const globalKeys = new Map([
      ['access_tokens', 'token_hash'],
      ['facebook_oauth_states', 'state_hash'],
      ['tiktok_oauth_states', 'state_hash'],
      ['login_events', 'id'],
      ['audit_events', 'sequence'],
      ['ai_inbox_events', 'sequence'],
      ['serial_issues', 'sequence'],
      ['ledger', 'sequence'],
    ])
    for (const { name } of db.prepare("SELECT name FROM sqlite_schema WHERE type='table'").all()) {
      const columns = db.prepare(`PRAGMA table_info("${name}")`).all()
      if (!columns.some((column) => column.name === 'tenant_id')) continue
      const key = columns.filter((column) => column.pk).map((column) => column.name)
      if (globalKeys.has(name)) expect(key, name).toEqual([globalKeys.get(name)])
      else expect(key, name).toContain('tenant_id')
      const keys = db.prepare(`PRAGMA foreign_key_list("${name}")`).all()
      for (const fk of keys.filter((item) => item.table !== 'tenants')) {
        expect(
          keys.some(
            (item) => item.id === fk.id && item.from === 'tenant_id' && item.to === 'tenant_id',
          ),
          name,
        ).toBe(true)
      }
    }
  } finally {
    db.close()
  }
})

it('permits repeated warehouse IDs and codes across tenants only', () => {
  const db = openDatabase()
  try {
    db.exec(`
      INSERT INTO tenants(id,name,created_at) VALUES ('a','A','now'),('b','B','now');
      INSERT INTO warehouses(id,tenant_id,code,name,created_at) VALUES
        ('local','a','main','A','now'),('local','b','main','B','now');
      INSERT INTO locations(id,tenant_id,warehouse_id,code,name) VALUES
        ('bin','a','local','01','A'),('bin','b','local','01','B');
    `)
    expect(() =>
      db.exec(
        "INSERT INTO warehouses(id,tenant_id,code,name,created_at) VALUES ('new','a','main','A','now')",
      ),
    ).toThrow(/UNIQUE/)
    expect(() =>
      db.exec(
        "INSERT INTO warehouses(id,tenant_id,code,name,created_at) VALUES ('local','a','other','A','now')",
      ),
    ).toThrow(/UNIQUE/)
    expect(db.prepare('PRAGMA foreign_key_check').all()).toEqual([])
  } finally {
    db.close()
  }
})
