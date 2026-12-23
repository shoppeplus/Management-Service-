import { randomUUID } from 'node:crypto'
import { DomainError } from '../../database.mjs'
import { hasPermissionAsync } from '../../access-control.mjs'
import { createAsyncDatabase } from '../../lib/async-database.mjs'
import {
  createJournalSchema,
  journalLineSchema,
  listJournalsFilterSchema,
  parseWithDomainError,
  reverseJournalSchema,
  trialBalanceFilterSchema,
} from './schema.mjs'
import { createAccountingRepository } from './repository.mjs'

const fail = (status, code, message) => {
  throw new DomainError(status, code, message)
}

export function createAccounting(db, { now = () => new Date() } = {}) {
  const asyncDb = createAsyncDatabase(db)
  const stamp = () => now().toISOString()
  const repo = createAccountingRepository(asyncDb, { stamp })

  const identity = async (actor, permission) => {
    if (!actor || typeof actor.tenantId !== 'string' || typeof actor.userId !== 'string')
      fail(401, 'UNAUTHENTICATED', 'Cần đăng nhập để truy cập sổ kế toán.')
    const user = await repo.getActiveUser(actor.tenantId, actor.userId)
    if (!user || (actor.role !== undefined && actor.role !== user.role))
      fail(403, 'FORBIDDEN', 'Người dùng không thuộc doanh nghiệp này.')
    if (!(await hasPermissionAsync(asyncDb, actor.tenantId, actor.userId, user.role, permission)))
      fail(403, 'FORBIDDEN', 'Vai trò của bạn không được truy cập nghiệp vụ kế toán này.')
    return { tenantId: actor.tenantId, userId: actor.userId, role: user.role }
  }

  const normalizeLines = async (tenantId, input) => {
    if (!Array.isArray(input) || input.length < 2 || input.length > 100)
      fail(422, 'INVALID_INPUT', 'Chứng từ cần từ 2 đến 100 dòng bút toán.')
    let debits = 0n
    let credits = 0n
    const lines = []
    for (const [index, rawLine] of input.entries()) {
      const parsed = parseWithDomainError(journalLineSchema, rawLine)
      const account = await repo.findActiveAccountByCode(tenantId, parsed.accountCode)
      if (!account)
        fail(
          422,
          'ACCOUNT_NOT_FOUND',
          `Không tìm thấy tài khoản ${parsed.accountCode} đang hoạt động.`,
        )
      if (parsed.debit > 0 === parsed.credit > 0)
        fail(422, 'INVALID_LINE', 'Mỗi dòng chỉ được ghi một bên Nợ hoặc Có.')
      debits += BigInt(parsed.debit)
      credits += BigInt(parsed.credit)
      if (debits > BigInt(Number.MAX_SAFE_INTEGER) || credits > BigInt(Number.MAX_SAFE_INTEGER))
        fail(422, 'AMOUNT_OVERFLOW', 'Tổng bút toán vượt giới hạn số tiền an toàn.')
      lines.push({
        id: randomUUID(),
        lineNumber: index + 1,
        accountId: account.id,
        accountCode: parsed.accountCode,
        description: parsed.description,
        debit: parsed.debit,
        credit: parsed.credit,
        counterpartyType: parsed.counterpartyType,
        counterpartyReference: parsed.counterpartyReference,
        taxCode: parsed.taxCode,
        taxRateBasisPoints: parsed.taxRateBasisPoints,
        taxAmount: parsed.taxAmount,
      })
    }
    if (debits === 0n || debits !== credits)
      fail(422, 'UNBALANCED_ENTRY', 'Tổng phát sinh Nợ phải bằng tổng phát sinh Có và lớn hơn 0.')
    return { lines, total: Number(debits) }
  }

  return {
    async listAccounts(actor) {
      const current = await identity(actor, 'accounting.read')
      await repo.ensureChart(current.tenantId)
      return repo.listAccounts(current.tenantId)
    },
    async createJournal(actor, input) {
      const current = await identity(actor, 'accounting.post')
      const parsed = parseWithDomainError(createJournalSchema, input)
      if (parsed.currencyCode !== undefined && parsed.currencyCode !== 'VND')
        fail(422, 'UNSUPPORTED_CURRENCY', 'Sổ kế toán trung lập hiện chỉ hỗ trợ VND.')
      await repo.ensureChart(current.tenantId)
      const { lines, total } = await normalizeLines(current.tenantId, parsed.lines)
      return asyncDb.tenantWriter(current.tenantId).transaction((tx) =>
        createAccountingRepository(tx, { stamp }).insertJournal(current, {
          entryDate: parsed.entryDate,
          memo: parsed.memo,
          sourceType: parsed.sourceType,
          sourceReference: parsed.sourceReference,
          reversalOfId: null,
          lines,
          total,
        }),
      )
    },
    async listJournals(actor, filters = {}) {
      const current = await identity(actor, 'accounting.read')
      const parsed = parseWithDomainError(listJournalsFilterSchema, filters)
      const from = parsed.from ?? null
      const to = parsed.to ?? null
      if (from && to && from > to) fail(422, 'INVALID_FILTER', 'Khoảng ngày báo cáo không hợp lệ.')
      const matchingAccount = parsed.accountCode
        ? await repo.findAccountByCode(current.tenantId, parsed.accountCode)
        : null
      if (parsed.accountCode && !matchingAccount)
        fail(422, 'ACCOUNT_NOT_FOUND', `Không tìm thấy tài khoản ${parsed.accountCode}.`)
      const entries = await repo.queryJournalIds(current.tenantId, {
        from,
        to,
        accountId: matchingAccount?.id ?? null,
        limit: parsed.limit,
        offset: parsed.offset,
      })
      const hasMore = entries.length > parsed.limit
      const page = await Promise.all(
        entries.slice(0, parsed.limit).map((entry) => repo.getJournal(current.tenantId, entry.id)),
      )
      return { entries: page, nextOffset: hasMore ? parsed.offset + parsed.limit : null }
    },
    async trialBalance(actor, filters = {}) {
      const current = await identity(actor, 'accounting.read')
      const parsed = parseWithDomainError(trialBalanceFilterSchema, filters)
      const from = parsed.from ?? null
      const to = parsed.to ?? null
      if (from && to && from > to) fail(422, 'INVALID_FILTER', 'Khoảng ngày báo cáo không hợp lệ.')
      await repo.ensureChart(current.tenantId)
      const rows = await repo.queryTrialBalanceRows(current.tenantId, { from, to })
      const accounts = rows.map((row) => {
        const openingNet = row.openingDebit - row.openingCredit
        const closingNet = openingNet + row.periodDebit - row.periodCredit
        return {
          ...row,
          openingBalance: row.normalBalance === 'debit' ? openingNet : -openingNet,
          closingDebit: Math.max(closingNet, 0),
          closingCredit: Math.max(-closingNet, 0),
        }
      })
      return {
        from,
        to,
        accounts,
        totals: {
          periodDebit: rows.reduce((total, row) => total + row.periodDebit, 0),
          periodCredit: rows.reduce((total, row) => total + row.periodCredit, 0),
          closingDebit: accounts.reduce((total, row) => total + row.closingDebit, 0),
          closingCredit: accounts.reduce((total, row) => total + row.closingCredit, 0),
        },
      }
    },
    async reverseJournal(actor, journalId, input) {
      const current = await identity(actor, 'accounting.post')
      const parsed = parseWithDomainError(reverseJournalSchema, input)
      const original = await repo.getJournal(current.tenantId, journalId)
      if (!original) fail(404, 'NOT_FOUND', 'Không tìm thấy bút toán.')
      if (original.reversalOfId) fail(409, 'INVALID_REVERSAL', 'Không thể đảo một bút toán đảo.')
      if (await repo.findReversalByOriginalId(current.tenantId, journalId))
        fail(409, 'ALREADY_REVERSED', 'Bút toán này đã được đảo.')
      const lines = []
      for (const [index, line] of original.lines.entries()) {
        const account = await repo.findAccountByCode(current.tenantId, line.accountCode)
        lines.push({
          id: randomUUID(),
          lineNumber: index + 1,
          accountId: account.id,
          accountCode: line.accountCode,
          description: line.description,
          debit: line.credit,
          credit: line.debit,
          counterpartyType: line.counterpartyType,
          counterpartyReference: line.counterpartyReference,
          taxCode: line.taxCode,
          taxRateBasisPoints: line.taxRateBasisPoints,
          taxAmount: line.taxAmount === null ? null : -line.taxAmount,
        })
      }
      const total = lines.reduce((sum, line) => sum + line.debit, 0)
      return asyncDb.tenantWriter(current.tenantId).transaction((tx) =>
        createAccountingRepository(tx, { stamp }).insertJournal(current, {
          entryDate: parsed.entryDate,
          memo: `Đảo ${original.number}: ${parsed.reason}`,
          sourceType: 'adjustment',
          sourceReference: original.number,
          reversalOfId: journalId,
          lines,
          total,
        }),
      )
    },
  }
}
