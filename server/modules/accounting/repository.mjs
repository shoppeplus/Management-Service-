import { randomUUID } from 'node:crypto'

export const STARTER_CHART = [
  ['A-CASH', 'Cash on hand', 'asset', 'debit'],
  ['A-BANK', 'Bank accounts', 'asset', 'debit'],
  ['A-AR', 'Accounts receivable', 'asset', 'debit'],
  ['A-INVENTORY', 'Inventory', 'asset', 'debit'],
  ['A-TAX-REC', 'Recoverable tax', 'asset', 'debit'],
  ['L-AP', 'Accounts payable', 'liability', 'credit'],
  ['L-TAX-PAY', 'Tax payable', 'liability', 'credit'],
  ['E-CAPITAL', 'Owner equity', 'equity', 'credit'],
  ['R-SALES', 'Sales revenue', 'revenue', 'credit'],
  ['R-RETURNS', 'Sales returns and discounts', 'revenue', 'debit'],
  ['X-COGS', 'Cost of goods sold', 'expense', 'debit'],
  ['X-OPERATING', 'Operating expenses', 'expense', 'debit'],
  ['X-DELIVERY', 'Delivery expenses', 'expense', 'debit'],
]

export function createAccountingRepository(db, { stamp }) {
  const get = (sql, ...values) => db.prepare(sql).get(...values)
  const all = (sql, ...values) => db.prepare(sql).all(...values)
  const run = (sql, ...values) => db.prepare(sql).run(...values)

  const getJournal = async (tenantId, id) => {
    const journal = await get(
      `SELECT id,number,entry_date AS entryDate,memo,source_type AS sourceType,
        source_reference AS sourceReference,currency_code AS currencyCode,
        reversal_of_id AS reversalOfId,created_by AS createdBy,created_at AS createdAt
       FROM accounting_journals WHERE tenant_id=? AND id=?`,
      tenantId,
      id,
    )
    if (!journal) return null
    journal.lines = await all(
      `SELECT l.line_number AS lineNumber,a.code AS accountCode,a.name AS accountName,
        l.description,l.debit_amount AS debit,l.credit_amount AS credit,
        l.counterparty_type AS counterpartyType,
        l.counterparty_reference AS counterpartyReference,l.tax_code AS taxCode,
        l.tax_rate_basis_points AS taxRateBasisPoints,l.tax_amount AS taxAmount
       FROM accounting_journal_lines l JOIN accounting_accounts a
         ON a.tenant_id=l.tenant_id AND a.id=l.account_id
       WHERE l.tenant_id=? AND l.journal_id=? ORDER BY l.line_number`,
      tenantId,
      id,
    )
    return journal
  }

  return {
    getActiveUser(tenantId, userId) {
      return get('SELECT role FROM users WHERE tenant_id=? AND id=? AND active=1', tenantId, userId)
    },
    async ensureChart(tenantId) {
      const current = stamp()
      const seed = async (executor) => {
        for (const [code, name, category, normalBalance] of STARTER_CHART) {
          await executor
            .prepare(
              `INSERT INTO accounting_accounts(
              id,tenant_id,code,name,category,normal_balance,description,is_system,active,
              created_at,updated_at
            ) VALUES(?,?,?,?,?,?,'Generic starter chart; confirm mapping with an accountant.',1,1,?,?)
            ON CONFLICT(tenant_id,code) DO NOTHING`,
            )
            .run(randomUUID(), tenantId, code, name, category, normalBalance, current, current)
        }
      }
      if (db.isTransaction) {
        await seed(db)
      } else {
        await db.tenantWriter(tenantId).transaction(seed)
      }
    },
    async listAccounts(tenantId) {
      const rows = await all(
        `SELECT code,name,category,normal_balance AS normalBalance,description,is_system AS isSystem
         FROM accounting_accounts WHERE tenant_id=? AND active=1 ORDER BY code`,
        tenantId,
      )
      return rows.map((row) => ({ ...row, isSystem: Boolean(row.isSystem) }))
    },
    findActiveAccountByCode(tenantId, code) {
      return get(
        'SELECT id FROM accounting_accounts WHERE tenant_id=? AND code=? AND active=1',
        tenantId,
        code,
      )
    },
    findAccountByCode(tenantId, code) {
      return get('SELECT id FROM accounting_accounts WHERE tenant_id=? AND code=?', tenantId, code)
    },
    findReversalByOriginalId(tenantId, journalId) {
      return get(
        'SELECT id FROM accounting_journals WHERE tenant_id=? AND reversal_of_id=?',
        tenantId,
        journalId,
      )
    },
    getJournal,
    async insertJournal(actor, values) {
      const id = randomUUID()
      const createdAt = stamp()
      const number = `JE-${values.entryDate.replaceAll('-', '')}-${id.slice(0, 8).toUpperCase()}`
      await run(
        `INSERT INTO accounting_journals(
          id,tenant_id,number,entry_date,memo,source_type,source_reference,currency_code,
          reversal_of_id,created_by,created_at
        ) VALUES(?,?,?,?,?,?,?,?,?,?,?)`,
        id,
        actor.tenantId,
        number,
        values.entryDate,
        values.memo,
        values.sourceType,
        values.sourceReference,
        'VND',
        values.reversalOfId,
        actor.userId,
        createdAt,
      )
      for (const line of values.lines) {
        await run(
          `INSERT INTO accounting_journal_lines(
            id,tenant_id,journal_id,line_number,account_id,description,debit_amount,credit_amount,
            counterparty_type,counterparty_reference,tax_code,tax_rate_basis_points,tax_amount
          ) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)`,
          line.id ?? randomUUID(),
          actor.tenantId,
          id,
          line.lineNumber,
          line.accountId,
          line.description,
          line.debit,
          line.credit,
          line.counterpartyType,
          line.counterpartyReference,
          line.taxCode,
          line.taxRateBasisPoints,
          line.taxAmount,
        )
      }
      await run(
        `INSERT INTO audit_events(id,tenant_id,actor_id,action,entity_id,details_json,created_at)
         VALUES(?,?,?,?,?,?,?)`,
        randomUUID(),
        actor.tenantId,
        actor.userId,
        values.reversalOfId ? 'accounting.journal.reversed' : 'accounting.journal.posted',
        id,
        JSON.stringify({
          number,
          sourceType: values.sourceType,
          sourceReference: values.sourceReference,
          reversalOfId: values.reversalOfId,
          total: values.total,
        }),
        stamp(),
      )
      return getJournal(actor.tenantId, id)
    },
    queryJournalIds(tenantId, { from, to, accountId, limit, offset }) {
      const accountJoin = accountId
        ? 'JOIN accounting_journal_lines filter_line ON filter_line.tenant_id=j.tenant_id AND filter_line.journal_id=j.id'
        : ''
      const accountFilter = accountId ? 'AND filter_line.account_id=?' : ''
      const values = [
        tenantId,
        from,
        from,
        to,
        to,
        ...(accountId ? [accountId] : []),
        limit + 1,
        offset,
      ]
      return all(
        `SELECT DISTINCT j.id,j.number,j.entry_date AS entryDate
         FROM accounting_journals j ${accountJoin}
         WHERE j.tenant_id=? AND (? IS NULL OR j.entry_date>=?) AND (? IS NULL OR j.entry_date<=?)
           ${accountFilter}
         ORDER BY j.entry_date DESC,j.number DESC LIMIT ? OFFSET ?`,
        ...values,
      )
    },
    queryTrialBalanceRows(tenantId, { from, to }) {
      return all(
        `SELECT a.code,a.name,a.category,a.normal_balance AS normalBalance,
          COALESCE(SUM(CASE WHEN j.entry_date<? THEN l.debit_amount ELSE 0 END),0) AS openingDebit,
          COALESCE(SUM(CASE WHEN j.entry_date<? THEN l.credit_amount ELSE 0 END),0) AS openingCredit,
          COALESCE(SUM(CASE WHEN j.entry_date>=? AND j.entry_date<=? THEN l.debit_amount ELSE 0 END),0) AS periodDebit,
          COALESCE(SUM(CASE WHEN j.entry_date>=? AND j.entry_date<=? THEN l.credit_amount ELSE 0 END),0) AS periodCredit
        FROM accounting_accounts a
        LEFT JOIN accounting_journal_lines l ON l.tenant_id=a.tenant_id AND l.account_id=a.id
        LEFT JOIN accounting_journals j ON j.tenant_id=l.tenant_id AND j.id=l.journal_id
        WHERE a.tenant_id=? AND a.active=1 AND (j.entry_date IS NULL OR j.entry_date<=?)
        GROUP BY a.id ORDER BY a.code`,
        from ?? '0000-00-00',
        from ?? '0000-00-00',
        from ?? '0000-00-00',
        to ?? '9999-12-31',
        from ?? '0000-00-00',
        to ?? '9999-12-31',
        tenantId,
        to ?? '9999-12-31',
      )
    },
  }
}
