import { z } from 'zod'
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'

function verifySource(source) {
  const directory = new URL('../../migrations/', import.meta.url)
  const files = readdirSync(directory)
    .filter((name) => /^\d+.*\.sql$/.test(name))
    .sort()
  const versions = source
    .prepare('SELECT version,checksum FROM schema_migrations ORDER BY version')
    .all()
  if (files.at(-1) !== '055_unique_external_channel_ids.sql' || files.length !== versions.length)
    throw new Error('Source version mismatch')
  for (const [index, file] of files.entries()) {
    const sql = readFileSync(new URL(file, directory), 'utf8').replaceAll('\r\n', '\n')
    const checksums = [sql, sql.replaceAll('\n', '\r\n')].map((text) =>
      createHash('sha256').update(text).digest('hex'),
    )
    if (versions[index].version !== file || !checksums.includes(versions[index].checksum))
      throw new Error('Source migration checksum mismatch')
  }
}

async function reconcileStock(client, tenant) {
  const mismatch = await client.query(
    `
    WITH stock AS (
      SELECT warehouse_id, location_id, sku_id, on_hand, inventory_value, reserved
      FROM balances WHERE tenant_id=$1
    ), movements AS (
      SELECT warehouse_id, location_id, sku_id, SUM(quantity) AS units, SUM(value_change) AS amount,
        SUM(reserved_delta) AS held
      FROM ledger WHERE tenant_id=$1 GROUP BY warehouse_id, location_id, sku_id
    )
    SELECT 1 FROM stock FULL JOIN movements USING (warehouse_id,location_id,sku_id)
    WHERE COALESCE(on_hand,0) <> COALESCE(units,0)
       OR COALESCE(reserved,0) <> COALESCE(held,0)
       OR COALESCE(inventory_value,0) <> COALESCE(amount,0)
    LIMIT 1`,
    [tenant],
  )
  if (mismatch.rowCount) throw new Error('Stock ledger reconciliation failed')
}

const tenants = z.array(z.string().trim().min(1).max(200)).min(1)
const skip = new Set(['access_tokens', 'facebook_oauth_states', 'tiktok_oauth_states'])
const quote = (key) => {
  if (!/^[a-z][a-z0-9_]*$/.test(key)) throw new Error('Invalid migration identifier')
  return '"' + key + '"'
}

// Node 22.12 lacks StatementSync.iterate. Keep memory bounded on that runtime as well.
function* snapshotRows(source, sql, tenant) {
  const select = source.prepare(sql)
  if (select.iterate) {
    yield* select.iterate(tenant)
    return
  }
  const page = source.prepare(sql + ' LIMIT 500 OFFSET ?')
  for (let offset = 0; ; offset += 500) {
    const rows = page.all(tenant, offset)
    yield* rows
    if (rows.length < 500) return
  }
}

// Runs only inside the first PostgreSQL migration, before FKs and event triggers.
// Constraints are validated when added, before committing any data.
export async function copySnapshot(client, { source, tenantIds }) {
  const ids = tenants.parse(tenantIds)
  if (new Set(ids).size !== ids.length) throw new Error('Duplicate tenant')
  source.exec('BEGIN')
  try {
    verifySource(source)
    if (source.prepare('PRAGMA foreign_key_check').get())
      throw new Error('Source database contains invalid references')
    const tables = await client.query(`SELECT table_name FROM information_schema.tables
      WHERE table_schema=current_schema() AND table_type='BASE TABLE' AND table_name<>'schema_migrations'
      ORDER BY (table_name='tenants') DESC,table_name`)
    const expected = source
      .prepare(
        "SELECT name FROM sqlite_schema WHERE type='table' AND name NOT IN ('schema_migrations','sqlite_sequence')",
      )
      .all()
    const names = new Set(tables.rows.map((row) => row.table_name))
    if (names.size !== expected.length || expected.some((row) => !names.has(row.name)))
      throw new Error('Source schema mismatch')
    for (const { table_name: table } of tables.rows) {
      if (skip.has(table)) continue
      const name = quote(table)
      const fields = source
        .prepare('PRAGMA table_info(' + name + ')')
        .all()
        .map((column) => column.name)
      const columns = fields.map(quote).join(',')
      const values = fields.map((_, i) => '$' + (i + 1)).join(',')
      const key = table === 'tenants' ? 'id' : 'tenant_id'
      const sql = 'SELECT ' + columns + ' FROM ' + name + ' WHERE ' + key + '=? ORDER BY rowid'
      let maxSequence = 0
      for (const tenant of ids) {
        let count = 0
        for (const row of snapshotRows(source, sql, tenant)) {
          const result = await client.query(
            'INSERT INTO ' +
              name +
              ' (' +
              columns +
              ') VALUES (' +
              values +
              ') RETURNING ' +
              columns,
            fields.map((f) => row[f]),
          )
          for (const field of fields) {
            const actual = result.rows[0][field]
            const expected = row[field]
            if (
              actual !== expected &&
              !(
                typeof expected === 'number' &&
                Number.isSafeInteger(expected) &&
                String(expected) === actual
              )
            )
              throw new Error('Snapshot mismatch in ' + table)
          }
          if (fields.includes('sequence')) maxSequence = Math.max(maxSequence, row.sequence)
          count++
        }
        if (table === 'tenants' && count !== 1) throw new Error('Unknown source tenant')
        const result = await client.query(
          'SELECT COUNT(*) AS total FROM ' + name + ' WHERE ' + key + '=$1',
          [tenant],
        )
        if (Number(result.rows[0].total) !== count)
          throw new Error('Row count mismatch in ' + table)
      }
      if (maxSequence > 0)
        await client.query("SELECT setval(pg_get_serial_sequence($1,'sequence'),$2,true)", [
          table,
          maxSequence,
        ])
    }
    for (const tenant of ids) await reconcileStock(client, tenant)
  } finally {
    source.exec('ROLLBACK')
  }
}
