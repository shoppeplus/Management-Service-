import { readFileSync, readdirSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { afterEach, expect, it } from 'vitest'
import { openDatabase, transaction } from '../../database.mjs'

let db
afterEach(() => db?.close())

function seed() {
  db.exec(`
    INSERT INTO tenants(id,name,created_at) VALUES ('a','A','now'),('b','B','now');
    INSERT INTO users(id,tenant_id,name,role,active) VALUES ('same','a','A','owner',1);
    INSERT INTO account_credentials VALUES ('same','a','a@example.test','hash','now','now');
    INSERT INTO channel_connections(id,tenant_id,channel,account_name,status,created_at,updated_at)
      VALUES ('same','a','messenger','A','connected','now','now');
    INSERT INTO facebook_oauth_states VALUES ('first','a','same','data','iv','tag','later','now');
    INSERT INTO tiktok_oauth_states VALUES ('first','a','same','tiktok','data','iv','tag','later','now');
  `)
}

it('rejects OAuth references to another tenant even when the user exists', () => {
  db = openDatabase()
  seed()
  for (const table of ['facebook_oauth_states', 'tiktok_oauth_states']) {
    expect(() => db.exec(`UPDATE ${table} SET tenant_id='b' WHERE tenant_id='a'`)).toThrow(
      /FOREIGN KEY/,
    )
  }
})

it('allows identical local identities but preserves global sign-in uniqueness', () => {
  db = openDatabase()
  seed()
  db.exec(`
    INSERT INTO users(id,tenant_id,name,role,active) VALUES ('same','b','B','owner',1);
    INSERT INTO account_credentials VALUES ('same','b','b@example.test','hash','now','now');
    INSERT INTO channel_connections(id,tenant_id,channel,account_name,status,created_at,updated_at)
      VALUES ('same','b','messenger','B','connected','now','now');
  `)
  expect(() =>
    db.exec("UPDATE account_credentials SET email='A@example.test' WHERE tenant_id='b'"),
  ).toThrow(/UNIQUE/)
  expect(
    db
      .prepare('SELECT account_name FROM channel_connections WHERE tenant_id=? AND id=?')
      .get('a', 'same').account_name,
  ).toBe('A')
})

it('upgrades populated SQLite 048 with all tenant foreign keys intact', () => {
  const dir = new URL('../../migrations/', import.meta.url)
  db = new DatabaseSync(':memory:')
  for (const file of readdirSync(dir)
    .filter((name) => /^0(0\d|[1-3]\d|4[0-8])_.*\.sql$/.test(name))
    .sort()) {
    db.exec('PRAGMA foreign_keys=OFF')
    transaction(db, () => db.exec(readFileSync(new URL(file, dir), 'utf8')))
  }
  seed()
  transaction(db, () => db.exec(readFileSync(new URL('049_tenant_keys.sql', dir), 'utf8')))
  db.exec(`
    INSERT INTO warehouses(rowid,id,tenant_id,code,name,created_at) VALUES (77,'wh','a','main','A','now');
    INSERT INTO locations(id,tenant_id,warehouse_id,code,name) VALUES ('bin','a','wh','01','A');
  `)
  const schema = () =>
    db
      .prepare(
        "SELECT name,replace(sql,char(13),'') AS ddl FROM sqlite_schema WHERE type IN ('index','trigger') AND sql IS NOT NULL ORDER BY name",
      )
      .all()
  const before = schema()
  for (const file of readdirSync(dir)
    .filter((name) => /^05[0-3]_.*\.sql$/.test(name))
    .sort()) {
    transaction(db, () => {
      db.exec(readFileSync(new URL(file, dir), 'utf8'))
      expect(db.prepare('PRAGMA foreign_key_check').all(), file).toEqual([])
    })
  }
  expect(schema()).toEqual(before)
  expect(
    db.prepare('SELECT rowid,name FROM warehouses WHERE tenant_id=? AND id=?').get('a', 'wh'),
  ).toEqual({ rowid: 77, name: 'A' })
  expect(db.prepare('PRAGMA integrity_check').get().integrity_check).toBe('ok')
  db.exec('PRAGMA foreign_keys=ON')
  expect(db.prepare('PRAGMA foreign_key_check').all()).toEqual([])
  for (const table of [
    'users',
    'account_credentials',
    'channel_connections',
    'facebook_oauth_states',
    'tiktok_oauth_states',
  ]) {
    expect(db.prepare(`SELECT count(*) AS n FROM ${table} WHERE tenant_id=?`).get('a').n).toBe(1)
  }
  for (const { name } of db.prepare("SELECT name FROM sqlite_schema WHERE type='table'").all()) {
    const keys = db.prepare(`PRAGMA foreign_key_list("${name}")`).all()
    for (const key of keys.filter((k) => k.table === 'users')) {
      expect(
        keys.some((k) => k.id === key.id && k.from === 'tenant_id' && k.to === 'tenant_id'),
        name,
      ).toBe(true)
    }
  }
})
