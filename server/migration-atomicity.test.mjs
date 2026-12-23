// @vitest-environment node
import { DatabaseSync } from 'node:sqlite'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { it, expect } from 'vitest'
import { openDatabase } from './database.mjs'

it('rolls back FK-disabled DDL and checksum together when historical references are broken', () => {
  const directory = mkdtempSync(join(tmpdir(), 'migration-check-'))
  const path = join(directory, 'upgrade.db')
  try {
    const seed = new DatabaseSync(path)
    seed.exec(`PRAGMA foreign_keys=OFF;
      CREATE TABLE test_parent (id INTEGER PRIMARY KEY);
      CREATE TABLE test_child (parent_id INTEGER REFERENCES test_parent(id));
      INSERT INTO test_child VALUES (1);`)
    seed.close()
    expect(() => openDatabase(path)).toThrow(/Foreign key check failed.*019/)
    const after = new DatabaseSync(path)
    try {
      expect(
        after.prepare('SELECT version FROM schema_migrations ORDER BY version DESC LIMIT 1').get()
          .version,
      ).toMatch(/^018/)
      expect(
        after.prepare("SELECT sql FROM sqlite_schema WHERE name='users'").get().sql,
      ).not.toContain('accountant')
      after.exec('INSERT INTO test_parent VALUES (1)')
    } finally {
      after.close()
    }
    const upgraded = openDatabase(path)
    try {
      expect(upgraded.prepare('PRAGMA foreign_keys').get().foreign_keys).toBe(1)
      expect(upgraded.prepare('PRAGMA foreign_key_check').all()).toEqual([])
    } finally {
      upgraded.close()
    }
  } finally {
    rmSync(directory, { recursive: true, force: true })
  }
})
