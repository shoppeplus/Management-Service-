import { watchApi } from './staging-monitor.mjs'
import { once } from 'node:events'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build, preview } from 'vite'
import { z } from 'zod'
import { createInventoryServer } from '../../http.mjs'
import { createInventory } from '../inventory/service.mjs'
import { openPostgresPool } from './pool.mjs'
import { localPort, recoveryCluster } from './recovery-cluster.mjs'
import { prepareData, stagingConfig } from './nam-data.mjs'

async function smoke(origin, login) {
  let cookie = ''
  async function request(path, body) {
    const response = await fetch(origin + '/api/v1/' + path, {
      method: body ? 'POST' : 'GET',
      headers: { cookie, origin, 'content-type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(15000),
      redirect: 'error',
    })
    if (!response.ok) throw Object.assign(new Error(), { code: path + ' HTTP ' + response.status })
    cookie = response.headers.get('set-cookie')?.split(';')[0] ?? cookie
    return response.json()
  }
  if ((await request('health')).status !== 'ok') throw new Error('health')
  await request('auth/login', login)
  try {
    const stock = await request('inventory/workspace?view=stock')
    const orders = await request('inventory/workspace?view=orders')
    const ledger = await request('inventory/workspace?view=history')
    await request('accounting/journals')
    if (!stock.skus.length || !orders.workspace.total || !ledger.ledger.length)
      throw new Error('Missing data')
    console.log('OK — PostgreSQL, đăng nhập, sổ kế toán, kho và đơn hàng', {
      stockRows: stock.workspace.total ?? stock.balances.length,
      orders: orders.workspace.total,
      ledgerPage: ledger.ledger.length,
    })
  } finally {
    await request('auth/logout', {})
  }
}

process.chdir(fileURLToPath(new URL('../../../', import.meta.url)))
const flags = z.array(z.enum(['--check', '--connect', '--large'])).safeParse(process.argv.slice(2))
let cluster, db, api, web
let phase = 'tham số'
const stopped = new Promise((done) => {
  process.once('SIGINT', done)
  process.once('SIGTERM', done)
})
try {
  if (!flags.success) throw new Error('Chỉ hỗ trợ --check, --connect và --large.')
  const check = flags.data.includes('--check')
  const large = flags.data.includes('--large')
  const connect = flags.data.includes('--connect')
  if (large && connect) throw new Error('Chỉ nạp dữ liệu lớn trong cụm tạm.')
  if (!connect && process.env.SMARTSALES_STAGING_URL)
    throw new Error('Dùng --connect hoặc bỏ SMARTSALES_STAGING_URL để chạy local.')
  const remote = connect ? stagingConfig(process.env) : null
  const bin = process.env.SMARTSALES_PG_BIN
  if (!connect && !bin)
    throw new Error('Cần SMARTSALES_PG_BIN hoặc khởi chạy NAM.cmd trên Windows x64.')
  if (!check && !connect && !process.stdout.isTTY)
    throw new Error('Chạy trong terminal hoặc dùng --check.')
  phase = 'build Live'
  for (const key of Object.keys(process.env))
    if (/^(VITE_|TELEGRAM_|TIKTOK|GEMINI_|FACEBOOK_|INTEGRATION_|SHOPEE_|LAZADA_)/i.test(key))
      delete process.env[key]
  process.env.VITE_APP_MODE = 'live'
  process.env.NODE_ENV = 'production'
  const outDir = resolve('dist/nam-live')
  console.log('Đang build giao diện Live...')
  await build({
    envFile: false,
    logLevel: 'error',
    build: { outDir },
    plugins: [
      {
        name: 'verify-live',
        configResolved(config) {
          if (config.env.VITE_APP_MODE !== 'live') throw new Error('Live mode required')
        },
      },
    ],
  })
  phase = 'khởi động PostgreSQL'
  if (!remote) cluster = recoveryCluster(bin)
  const url = remote?.url ?? (await cluster.init())
  phase = 'kết nối và chuẩn bị dữ liệu'
  console.log(
    connect ? 'Đang kết nối smartsales_staging...' : 'Đang tạo PostgreSQL tạm với dữ liệu giả...',
  )
  const login = await prepareData({ url, password: remote?.password, large })
  process.env.NODE_ENV = 'staging'
  process.env.ALLOW_PUBLIC_REGISTRATION = 'false'
  phase = 'API'
  db = await openPostgresPool(url)
  const host = '127.0.0.1'
  const port = await localPort()
  const origin = 'http://' + host + ':' + port
  api = createInventoryServer({ db, inventory: createInventory(db), allowedOrigins: [origin] })
  watchApi(api)
  api.listen(0, host)
  await once(api, 'listening')
  const target = 'http://' + host + ':' + api.address().port
  web = await preview({
    configFile: false,
    envFile: false,
    build: { outDir },
    preview: {
      host,
      port,
      strictPort: true,
      open: false,
      proxy: { '/api/v1': target },
    },
  })
  phase = 'kiểm tra HTTP, tài khoản và dữ liệu'
  await smoke(origin, login)
  if (!check) {
    console.log('Mở', origin + '/inventory', 'trên trình duyệt. Tài khoản:', login.email)
    if (!connect) console.log('Mật khẩu tạm:', login.password)
    console.log(connect ? 'Dữ liệu staging được giữ lại.' : 'Dữ liệu tạm sẽ bị xóa khi dừng.')
    console.log('Nhấn Ctrl+C để dừng.')
    await stopped
  }
} catch (error) {
  console.error(
    'Không chạy được ở bước ' + phase + '.',
    phase === 'tham số' ? error.message : (error.code ?? 'Kiểm tra cấu hình trong NAM.md.'),
  )
  process.exitCode = 1
} finally {
  await web?.close()
  if (api?.listening) await new Promise((done) => api.close(done))
  await db?.close()
  cluster?.dispose()
}
