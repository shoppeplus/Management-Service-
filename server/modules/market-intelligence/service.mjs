import { hasAdminCapabilityAsync } from '../../access-control.mjs'
import { createGeminiAnalyzer } from './gemini-adapter.mjs'
import { createHash, randomUUID } from 'node:crypto'
import { DomainError } from '../../database.mjs'
import { createAsyncDatabase } from '../../lib/async-database.mjs'
import { parseResearchInput } from './schema.mjs'
import { createMarketIntelligenceRepository } from './repository.mjs'

const fail = (status, code, message) => {
  throw new DomainError(status, code, message)
}

const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)

const parseJson = (value, fallback) => {
  try {
    return JSON.parse(value)
  } catch {
    return fallback
  }
}

const parseAnalysis = (value) => {
  if (!value) return null
  const parsed = parseJson(value, null)
  if (typeof parsed === 'string') return parsed
  if (isRecord(parsed) && typeof parsed.summary === 'string') return parsed.summary
  return null
}

const runFromRow = (row) => ({
  id: row.id,
  industry: row.industry,
  market: row.market,
  question: row.question,
  status: row.status,
  model: row.model,
  analysis: parseAnalysis(row.analysis_json),
  errorCode: row.error_code ?? null,
  createdAt: row.created_at,
  finishedAt: row.finished_at,
})

export function createMarketIntelligence(
  db,
  {
    fetchImpl = globalThis.fetch,
    geminiApiKey = process.env.GEMINI_API_KEY,
    model = process.env.GEMINI_MODEL || 'gemini-3.8-flash',
    integrationSettings,
    now = () => new Date(),
    uuid = randomUUID,
  } = {},
) {
  const asyncDb = createAsyncDatabase(db)
  const adminOnly = async (actor) => {
    if (!(await hasAdminCapabilityAsync(asyncDb, actor, 'marketIntelligence.read')))
      fail(403, 'FORBIDDEN', 'Chỉ quản trị viên mới được sử dụng phân tích thị trường.')
  }
  const repo = createMarketIntelligenceRepository(asyncDb)
  const inFlight = new Map()
  const credentialsFor = async (actor) => {
    const saved = await integrationSettings?.credentialsFor(actor, 'gemini')
    return {
      geminiApiKey: saved?.apiKey ?? geminiApiKey,
      model: saved?.model ?? model,
    }
  }
  const configured = (credentials) => Boolean(credentials.geminiApiKey && fetchImpl)

  const analyze = createGeminiAnalyzer(fetchImpl)
  const getRun = async (tenantId, id) => {
    const row = await repo.getRun(tenantId, id)
    return row ? runFromRow(row) : null
  }

  const executeResearch = async (actor, input, credentials, id) => {
    let sources = []
    try {
      const result = await analyze(input, credentials)
      sources = result.sources
      await repo.completeRun(actor.tenantId, id, {
        sourcesJson: JSON.stringify(sources),
        analysisJson: JSON.stringify(result.summary),
        finishedAt: now().toISOString(),
      })
      return { run: await getRun(actor.tenantId, id), reused: false }
    } catch (error) {
      const code = error instanceof DomainError ? error.code : 'MARKET_RESEARCH_FAILED'
      await repo.failRun(actor.tenantId, id, {
        sourcesJson: JSON.stringify(sources),
        errorCode: code,
        finishedAt: now().toISOString(),
      })
      throw error instanceof DomainError
        ? error
        : new DomainError(502, code, 'Không thể hoàn tất nghiên cứu thị trường. Hãy thử lại.')
    }
  }

  return {
    async status(actor) {
      await adminOnly(actor)
      const credentials = await credentialsFor(actor)
      return {
        ready: configured(credentials),
        provider: {
          name: 'Google Gemini',
          configured: Boolean(credentials.geminiApiKey),
          model: credentials.model,
        },
      }
    },
    async listRuns(actor) {
      await adminOnly(actor)
      const rows = await repo.listHistory(actor.tenantId)
      return { runs: rows.map(runFromRow) }
    },
    async research(actor, body, idempotencyKey) {
      await adminOnly(actor)
      const { input, idempotencyKey: validKey } = parseResearchInput(body, idempotencyKey)
      const credentials = await credentialsFor(actor)
      if (!configured(credentials))
        fail(
          503,
          'MARKET_PROVIDER_NOT_CONFIGURED',
          'Cần cấu hình GEMINI_API_KEY ở máy chủ trước khi chạy phân tích.',
        )

      const requestHash = createHash('sha256').update(JSON.stringify(input)).digest('hex')
      const id = uuid()
      const reservation = await asyncDb.tenantWriter(actor.tenantId).transaction(async (tx) => {
        const txRepo = createMarketIntelligenceRepository(tx)
        const row = await txRepo.findIdempotent(actor.tenantId, validKey)
        if (row) {
          if (row.request_hash !== requestHash)
            fail(409, 'IDEMPOTENCY_CONFLICT', 'Mã yêu cầu đã được dùng cho nội dung khác.')
          return { existing: row }
        }
        await txRepo.insertRun({
          id,
          tenantId: actor.tenantId,
          userId: actor.userId,
          idempotencyKey: validKey,
          requestHash,
          industry: input.industry,
          market: input.market,
          question: input.question,
          model: credentials.model,
          createdAt: now().toISOString(),
        })
        return { id }
      })
      if (reservation.existing) {
        const key = `${actor.tenantId}:${validKey}`
        const pending = inFlight.get(key)
        if (pending) return pending
        return { run: runFromRow(reservation.existing), reused: true }
      }

      const key = `${actor.tenantId}:${validKey}`
      const operation = executeResearch(actor, input, credentials, reservation.id)
      inFlight.set(key, operation)
      try {
        return await operation
      } finally {
        inFlight.delete(key)
      }
    },
  }
}
