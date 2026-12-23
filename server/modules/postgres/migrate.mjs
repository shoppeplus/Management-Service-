import { copySnapshot } from './copy.mjs'
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'

const migrations = new URL('../../migrations/postgres/', import.meta.url)
const ledgerMigration = '010_reservation_ledger.sql'
const migrationSql = (name) =>
  readFileSync(new URL(name, migrations), 'utf8').replaceAll('\r\n', '\n')
export async function migrate(client, snapshot) {
  await client.query('BEGIN')
  try {
    await client.query("SELECT pg_advisory_xact_lock(hashtext('smartsales:writer'))")
    await client.query(
      'CREATE TABLE IF NOT EXISTS schema_migrations(version TEXT PRIMARY KEY, checksum TEXT NOT NULL, applied_at TEXT NOT NULL)',
    )
    const applied = await client.query(
      'SELECT version,checksum FROM schema_migrations ORDER BY version',
    )
    if (snapshot && applied.rows.length)
      throw new Error('Snapshot import requires an empty database')
    const files = readdirSync(migrations)
      .filter((f) => /^\d+_.+\.sql$/.test(f))
      .sort()
    if (
      !files.length ||
      applied.rows.length > files.length ||
      (snapshot && !files.includes('006_references.sql'))
    )
      throw new Error('PostgreSQL migration history mismatch')
    for (const [index, name] of files.entries()) {
      const sql = migrationSql(name)
      const checksum = createHash('sha256').update(sql).digest('hex')
      const old = applied.rows[index]
      if (old) {
        if (old.version !== name || old.checksum !== checksum)
          throw new Error('PostgreSQL migration history mismatch')
        continue
      }
      if (snapshot && name === '006_references.sql') {
        // SQLite already has reservation columns. Copy before FKs, then validate references.
        await client.query(migrationSql(ledgerMigration))
        await copySnapshot(client, snapshot)
      }
      if (!snapshot || name !== ledgerMigration) await client.query(sql)
      await client.query('INSERT INTO schema_migrations VALUES ($1,$2,$3)', [
        name,
        checksum,
        new Date().toISOString(),
      ])
    }
    await client.query('COMMIT')
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  }
}
