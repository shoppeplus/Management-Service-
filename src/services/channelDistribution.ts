import { notifyAuthenticationExpired } from './authSession'

export interface DistributionPerson {
  id: string
  name: string
}

interface ChannelBase {
  id: string
  channel: 'messenger' | 'tiktok' | 'shopee' | 'lazada'
  accountName: string
  categories: string[]
}

export interface RemovalSale {
  leaderId: string
  saleId: string
  open: number
  pending: number
  resolved: number
  closed: number
}
export interface AdminDistributionChannel extends ChannelBase {
  leaderIds: string[]
  removalImpact?: { version: string; sales: RemovalSale[] }
}

export interface LeadDistributionSale extends DistributionPerson {
  currentOpenCount: number
}

export interface LeadDistributionChannel extends ChannelBase {
  saleIds: string[]
  sales: LeadDistributionSale[]
  unassignedOpenCount: number
  lastSaleId: string | null
}

export interface AdminDistributionSnapshot {
  role: 'admin'
  categories: string[]
  leaders: DistributionPerson[]
  connections: AdminDistributionChannel[]
}

export interface LeadDistributionSnapshot {
  role: 'manager'
  salesOptions: DistributionPerson[]
  connections: LeadDistributionChannel[]
}

export interface DistributionPreview {
  unassignedOpenCount: number
  sales: Array<{
    id: string
    currentOpenCount: number
    projectedOpenCount: number
  }>
}

export type ChannelDistributionSnapshot = AdminDistributionSnapshot | LeadDistributionSnapshot

const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value)

const isStringList = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item) => typeof item === 'string')

const isPerson = (value: unknown): value is DistributionPerson =>
  isRecord(value) && typeof value.id === 'string' && typeof value.name === 'string'

const channelTypes = ['messenger', 'tiktok', 'shopee', 'lazada']

const isChannelBase = (value: unknown): value is ChannelBase =>
  isRecord(value) &&
  typeof value.id === 'string' &&
  typeof value.channel === 'string' &&
  channelTypes.includes(value.channel) &&
  typeof value.accountName === 'string' &&
  isStringList(value.categories)

const isRemovalImpact = (value: unknown) =>
  isRecord(value) &&
  typeof value.version === 'string' &&
  /^[a-f0-9]{64}$/.test(value.version) &&
  Array.isArray(value.sales) &&
  value.sales.every(
    (sale: unknown) =>
      isRecord(sale) &&
      typeof sale.leaderId === 'string' &&
      typeof sale.saleId === 'string' &&
      [sale.open, sale.pending, sale.resolved, sale.closed].every(
        (n) => typeof n === 'number' && Number.isSafeInteger(n) && n >= 0,
      ),
  )

const isAdminSnapshot = (value: unknown): value is AdminDistributionSnapshot =>
  isRecord(value) &&
  value.role === 'admin' &&
  isStringList(value.categories) &&
  Array.isArray(value.leaders) &&
  value.leaders.every(isPerson) &&
  Array.isArray(value.connections) &&
  value.connections.every(
    (connection) =>
      isChannelBase(connection) &&
      isRecord(connection) &&
      isStringList(connection.leaderIds) &&
      isRemovalImpact(connection.removalImpact),
  )

const isLeadChannel = (value: unknown): value is LeadDistributionChannel =>
  isChannelBase(value) &&
  isRecord(value) &&
  isStringList(value.saleIds) &&
  Number.isSafeInteger(value.unassignedOpenCount) &&
  (value.lastSaleId === null || typeof value.lastSaleId === 'string') &&
  Array.isArray(value.sales) &&
  value.sales.every(
    (sale) =>
      isPerson(sale) &&
      isRecord(sale) &&
      Number.isSafeInteger(sale.currentOpenCount) &&
      typeof sale.currentOpenCount === 'number' &&
      sale.currentOpenCount >= 0,
  )

const isLeadSnapshot = (value: unknown): value is LeadDistributionSnapshot =>
  isRecord(value) &&
  value.role === 'manager' &&
  Array.isArray(value.salesOptions) &&
  value.salesOptions.every(isPerson) &&
  Array.isArray(value.connections) &&
  value.connections.every(isLeadChannel)

const isPreview = (value: unknown): value is DistributionPreview =>
  isRecord(value) &&
  Number.isSafeInteger(value.unassignedOpenCount) &&
  typeof value.unassignedOpenCount === 'number' &&
  value.unassignedOpenCount >= 0 &&
  Array.isArray(value.sales) &&
  value.sales.every(
    (sale) =>
      isRecord(sale) &&
      typeof sale.id === 'string' &&
      Number.isSafeInteger(sale.currentOpenCount) &&
      Number.isSafeInteger(sale.projectedOpenCount) &&
      typeof sale.currentOpenCount === 'number' &&
      sale.currentOpenCount >= 0 &&
      typeof sale.projectedOpenCount === 'number' &&
      sale.projectedOpenCount >= 0,
  )

const defaultBaseUrl =
  import.meta.env.VITE_API_BASE_URL ||
  (typeof window === 'undefined' ? '' : `${window.location.origin}/api/v1`)

export function createChannelDistributionService({
  baseUrl = defaultBaseUrl,
  fetchImpl = globalThis.fetch,
}: {
  baseUrl?: string
  fetchImpl?: typeof fetch
} = {}) {
  const request = async (path: string, method = 'GET', body?: unknown): Promise<unknown> => {
    if (!baseUrl) throw new Error('Live Mode cần VITE_API_BASE_URL hợp lệ. Chưa kết nối backend.')
    let response: Response
    try {
      response = await fetchImpl(`${baseUrl.replace(/\/$/, '')}${path}`, {
        method,
        credentials: 'include',
        headers: {
          Accept: 'application/json',
          ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
        signal: AbortSignal.timeout(15000),
      })
    } catch (error) {
      throw new Error(
        error instanceof Error && error.name === 'TimeoutError'
          ? 'Yêu cầu quá thời gian. Hãy thử lại.'
          : 'Không thể kết nối API phân bổ kênh. Kiểm tra backend và thử lại.',
      )
    }

    let result: unknown
    try {
      result = await response.json()
    } catch {
      throw new Error('API phân bổ kênh trả về JSON không hợp lệ.')
    }
    if (!response.ok) {
      if (response.status === 401) notifyAuthenticationExpired()
      const error = isRecord(result) && isRecord(result.error) ? result.error : {}
      throw new Error(
        typeof error.message === 'string'
          ? error.message
          : `API phân bổ kênh trả về lỗi ${response.status}. Thay đổi chưa được lưu.`,
      )
    }
    return result
  }

  const parseSnapshot = (value: unknown): ChannelDistributionSnapshot => {
    if (isAdminSnapshot(value) || isLeadSnapshot(value)) return value
    throw new Error('Vai trò hoặc danh sách kênh phân bổ không hợp lệ.')
  }

  const connectionPath = (connectionId: string, action = '') =>
    `/channel-distribution/connections/${encodeURIComponent(connectionId)}${action}`

  return {
    async load(): Promise<ChannelDistributionSnapshot> {
      return parseSnapshot(await request('/channel-distribution'))
    },
    async updateConnection(
      connectionId: string,
      categories: string[],
      leaderIds: string[],
      confirmedRemoval?: string,
    ): Promise<ChannelDistributionSnapshot> {
      return parseSnapshot(
        await request(connectionPath(connectionId), 'PATCH', {
          categories,
          leaderIds,
          confirmedRemoval,
        }),
      )
    },
    async preview(connectionId: string, saleIds: string[]): Promise<DistributionPreview> {
      const result = await request(connectionPath(connectionId, '/preview'), 'POST', { saleIds })
      if (!isPreview(result)) throw new Error('Bản xem trước phân bổ không hợp lệ.')
      return result
    },
    async distribute(connectionId: string, saleIds: string[]): Promise<LeadDistributionChannel> {
      const result = await request(connectionPath(connectionId, '/distribute'), 'POST', { saleIds })
      if (!isLeadChannel(result)) throw new Error('Kết quả chia hội thoại không hợp lệ.')
      return result
    },
  }
}

export const channelDistributionService = createChannelDistributionService()
