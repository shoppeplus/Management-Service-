import { execFileSync } from 'node:child_process'
import { resolve } from 'node:path'
import { Client } from 'pg'
import { recoveryCluster } from './recovery-cluster.mjs'

const bin =
  process.env.SMARTSALES_PG_BIN ||
  resolve('var/nam-runtime/node_modules/@embedded-postgres/windows-x64/native/bin')
const soak = process.argv.includes('--soak')
const bench = soak || process.argv.includes('--benchmark')
const cluster = recoveryCluster(bin)
try {
  const url = await cluster.init()
  const client = new Client({ connectionString: url })
  await client.connect()
  try {
    if (bench) await client.query('CREATE DATABASE smartsales_bench_local')
    else {
      await client.query('CREATE DATABASE smartsales_test_api')
      await client.query('CREATE DATABASE smartsales_test_restore')
    }
  } finally {
    await client.end()
  }
  const env = {
    ...process.env,
    NODE_OPTIONS: [process.env.NODE_OPTIONS, '--experimental-sqlite'].filter(Boolean).join(' '),
    SMARTSALES_PG_BIN: bin,
    SMARTSALES_BENCH_URL: new URL('/smartsales_bench_local', url).href,
    SMARTSALES_TEST_POSTGRES_URL: new URL('/smartsales_test_api', url).href,
    SMARTSALES_TEST_RESTORE_URL: new URL('/smartsales_test_restore', url).href,
  }
  const vitest = 'node_modules/vitest/vitest.mjs'
  const args = bench
    ? ['--experimental-sqlite', 'server/modules/postgres/benchmark.mjs', '--large']
    : ['--experimental-sqlite', vitest, 'run', '--hookTimeout=90000']
  if (soak) args.push('--soak')
  execFileSync(process.execPath, args, { env, stdio: 'inherit', windowsHide: true })
} finally {
  cluster.dispose()
}
