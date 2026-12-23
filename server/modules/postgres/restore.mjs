import { DatabaseSync } from 'node:sqlite'
import { Client } from 'pg'
import { z } from 'zod'
import { postgresOptions } from './service.mjs'
import { migrate } from './migrate.mjs'

const args = z
  .tuple([z.string().min(1)])
  .rest(z.string().min(1))
  .safeParse(process.argv.slice(2))
if (!args.success || args.data.length < 2)
  throw new Error('Expected offline snapshot path and tenant IDs')
const [path, ...tenantIds] = args.data
const { connectionString, tls } = postgresOptions(process.env.DATABASE_URL)
const client = new Client({
  connectionString,
  ssl: tls ? { rejectUnauthorized: true } : false,
  connectionTimeoutMillis: 8000,
})
const source = new DatabaseSync(path, { readOnly: true })
try {
  await client.connect()
  await migrate(client, { source, tenantIds })
  console.log('Snapshot reconciled and committed. Users must sign in again.')
} catch (error) {
  console.error(
    'Snapshot import failed. Check the target schema, source version and tenant selection.',
    /^[0-9A-Z]{5}$/.test(error.code) ? error.code : '',
  )
  process.exitCode = 1
} finally {
  source.close()
  await client.end()
}
