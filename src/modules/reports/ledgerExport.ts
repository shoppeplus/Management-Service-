import { accountingService, AccountingApiError } from './accountingService'
import type { AccountingAccount, AccountingJournal, TrialBalance } from './accountingService'
const csvValue = (value: unknown) => `"${String(value ?? '').replaceAll('"', '""')}"`
const exportCsv = (filename: string, rows: unknown[][]) => {
  const content = `\uFEFF${rows.map((row) => row.map(csvValue).join(',')).join('\r\n')}`
  const url = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
export async function exportLedger({
  tab,
  trial,
  journals,
  accounts,
  from,
  to,
  nextOffset,
  setExporting,
  setError,
  t,
}: {
  tab: 'trial' | 'journals' | 'accounts'
  trial: TrialBalance | null
  journals: AccountingJournal[]
  accounts: AccountingAccount[]
  from: string
  to: string
  nextOffset: number | null
  setExporting: (v: boolean) => void
  setError: (v: string) => void
  t: (vi: string, en: string) => string
}) {
  if (tab === 'trial' && trial) {
    exportCsv('bang-can-doi-thu.csv', [
      [
        'Mã tài khoản',
        'Tên tài khoản',
        'Loại',
        'Số dư đầu kỳ',
        'Phát sinh Nợ',
        'Phát sinh Có',
        'Dư Nợ cuối kỳ',
        'Dư Có cuối kỳ',
      ],
      ...trial.accounts.map((row) => [
        row.code,
        row.name,
        row.category,
        row.openingBalance,
        row.periodDebit,
        row.periodCredit,
        row.closingDebit,
        row.closingCredit,
      ]),
    ])
  } else if (tab === 'journals') {
    setExporting(true)
    setError('')
    try {
      const allJournals = [...journals]
      let offset = nextOffset
      while (offset !== null) {
        const page = await accountingService.listJournals({ from, to, limit: 500, offset })
        allJournals.push(...page.entries)
        offset = page.nextOffset
      }
      exportCsv('so-nhat-ky.csv', [
        [
          'Số chứng từ',
          'Ngày',
          'Diễn giải',
          'Loại nguồn',
          'Mã nguồn',
          'Tài khoản',
          'Tên tài khoản',
          'Nợ',
          'Có',
        ],
        ...allJournals.flatMap((journal) =>
          journal.lines.map((line) => [
            journal.number,
            journal.entryDate,
            journal.memo,
            journal.sourceType,
            journal.sourceReference,
            line.accountCode,
            line.accountName,
            line.debit,
            line.credit,
          ]),
        ),
      ])
    } catch (cause) {
      setError(
        cause instanceof AccountingApiError
          ? cause.message
          : t('Không xuất được sổ nhật ký.', 'Unable to export journal entries.'),
      )
    } finally {
      setExporting(false)
    }
  } else {
    exportCsv('he-thong-tai-khoan.csv', [
      ['Mã tài khoản', 'Tên tài khoản', 'Loại', 'Tính chất số dư', 'Tài khoản hệ thống'],
      ...accounts.map((account) => [
        account.code,
        account.name,
        account.category,
        account.normalBalance,
        account.isSystem ? 'Có' : 'Không',
      ]),
    ])
  }
}
