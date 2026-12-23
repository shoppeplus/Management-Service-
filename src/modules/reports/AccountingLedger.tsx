import { exportLedger } from './ledgerExport'
import { JournalList } from './JournalList'
import { JournalEntryForm } from './JournalEntryForm'
import { Download, MoreHorizontal, RefreshCw } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { useI18n } from '../../i18n'
import { useAppAccess } from '../../lib/access'
import { accountingService, AccountingApiError } from './accountingService'
import type {
  AccountingAccount,
  AccountingJournal,
  JournalInput,
  TrialBalance,
} from './accountingService'

export type AccountingLedgerTab = 'trial' | 'journals' | 'accounts'
import { type JournalLineInput, today, monthStart, emptyLine, money } from './ledgerFields'
import { RPT } from './classes'
export default function AccountingLedger({
  initialTab = 'trial',
  showViewSelect = true,
}: {
  initialTab?: AccountingLedgerTab
  showViewSelect?: boolean
} = {}) {
  const { t, locale } = useI18n()
  const access = useAppAccess()
  const canPost = access.permissions.includes('accounting.post')
  const [tab, setTab] = useState<AccountingLedgerTab>(initialTab)
  const [from, setFrom] = useState(monthStart)
  const [to, setTo] = useState(today)
  const [accounts, setAccounts] = useState<AccountingAccount[]>([])
  const [journals, setJournals] = useState<AccountingJournal[]>([])
  const [nextOffset, setNextOffset] = useState<number | null>(null)
  const [trial, setTrial] = useState<TrialBalance | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [entryDate, setEntryDate] = useState(today)
  const [memo, setMemo] = useState('')
  const [lines, setLines] = useState<JournalLineInput[]>([emptyLine(), emptyLine()])
  const [reversingId, setReversingId] = useState('')
  const [reverseReason, setReverseReason] = useState('')
  const [reverseDate, setReverseDate] = useState(today)
  const requestId = useRef(0)

  const load = useCallback(async () => {
    const currentRequest = ++requestId.current
    setLoading(true)
    setLoadingMore(false)
    setError('')
    try {
      const [nextAccounts, nextTrial, nextJournals] = await Promise.all([
        accountingService.listAccounts(),
        accountingService.trialBalance({ from, to }),
        accountingService.listJournals({ from, to, limit: 100 }),
      ])
      if (currentRequest === requestId.current) {
        setAccounts(nextAccounts)
        setTrial(nextTrial)
        setJournals(nextJournals.entries)
        setNextOffset(nextJournals.nextOffset)
      }
    } catch (cause) {
      if (currentRequest === requestId.current)
        setError(
          cause instanceof AccountingApiError
            ? cause.message
            : t('Không tải được dữ liệu sổ kế toán.', 'Unable to load accounting ledger data.'),
        )
    } finally {
      if (currentRequest === requestId.current) setLoading(false)
    }
  }, [from, to, t])

  useEffect(() => {
    void load()
  }, [load])

  const currency = useMemo(() => (value: number) => `${money(value, locale)} ₫`, [locale])

  const loadMore = async () => {
    if (nextOffset === null || loadingMore) return
    const currentRequest = requestId.current
    setLoadingMore(true)
    setError('')
    try {
      const page = await accountingService.listJournals({
        from,
        to,
        limit: 100,
        offset: nextOffset,
      })
      if (currentRequest === requestId.current) {
        setJournals((current) => [...current, ...page.entries])
        setNextOffset(page.nextOffset)
      }
    } catch (cause) {
      if (currentRequest === requestId.current)
        setError(
          cause instanceof AccountingApiError
            ? cause.message
            : t('Không tải thêm được sổ nhật ký.', 'Unable to load more journal entries.'),
        )
    } finally {
      if (currentRequest === requestId.current) setLoadingMore(false)
    }
  }

  const exportCurrent = () =>
    exportLedger({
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
    })

  const submitJournal = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSaving(true)
    setError('')
    setNotice('')
    try {
      const input: JournalInput = {
        entryDate,
        memo,
        sourceType: 'adjustment',
        lines: lines.map((line) => ({
          accountCode: line.accountCode,
          description: line.description,
          debit: line.debit === '' ? 0 : Number(line.debit),
          credit: line.credit === '' ? 0 : Number(line.credit),
        })),
      }
      await accountingService.createJournal(input)
      setMemo('')
      setLines([emptyLine(), emptyLine()])
      setNotice(t('Đã ghi sổ bút toán.', 'Journal entry posted.'))
      await load()
    } catch (cause) {
      setError(
        cause instanceof AccountingApiError
          ? cause.message
          : t('Không ghi được bút toán.', 'Unable to post journal entry.'),
      )
    } finally {
      setSaving(false)
    }
  }

  const submitReversal = async (event: FormEvent<HTMLFormElement>, journal: AccountingJournal) => {
    event.preventDefault()
    setSaving(true)
    setError('')
    setNotice('')
    try {
      await accountingService.reverseJournal(journal.id, {
        entryDate: reverseDate,
        reason: reverseReason,
      })
      setReversingId('')
      setReverseReason('')
      setNotice(t('Đã ghi nhận bút toán đảo.', 'Reversal entry posted.'))
      await load()
    } catch (cause) {
      setError(
        cause instanceof AccountingApiError
          ? cause.message
          : t('Không đảo được bút toán.', 'Unable to reverse journal entry.'),
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className={RPT.ledger} aria-label={t('Sổ kế toán', 'Accounting ledger')}>
      <header className={RPT.heading}>
        <div>
          <span className={RPT.eyebrow}>{t('NỀN TẢNG KẾ TOÁN', 'ACCOUNTING FOUNDATION')}</span>
          <h1>{t('Sổ kế toán nội bộ', 'Internal accounting ledger')}</h1>
          <p>
            {t(
              'Sổ kép VND trung lập, chưa cấu hình theo chế độ kế toán hoặc biểu mẫu pháp định. Chỉ gồm chứng từ đã được ghi sổ.',
              'A neutral VND double-entry ledger, not configured for a statutory accounting standard or filing. Includes posted entries only.',
            )}
          </p>
        </div>
        <details className={RPT.actionsMenu}>
          <summary
            aria-label={t('Tác vụ khác', 'More actions')}
            title={t('Tác vụ khác', 'More actions')}
          >
            <MoreHorizontal size={19} />
          </summary>
          <div className={RPT.actionsPopover}>
            <button
              type="button"
              disabled={exporting}
              onClick={(event) => {
                void exportCurrent()
                event.currentTarget.closest('details')?.removeAttribute('open')
              }}
            >
              <Download size={15} />
              {exporting ? t('Đang xuất…', 'Exporting…') : t('Xuất CSV', 'Export CSV')}
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={(event) => {
                void load()
                event.currentTarget.closest('details')?.removeAttribute('open')
              }}
            >
              <RefreshCw size={15} className={loading ? 'spin' : ''} />
              {t('Làm mới', 'Refresh')}
            </button>
          </div>
        </details>
      </header>

      <div className={RPT.filters}>
        <label>
          {t('Từ ngày', 'From')}
          <input
            type="date"
            value={from}
            max={to}
            onChange={(event) => setFrom(event.target.value)}
          />
        </label>
        <label>
          {t('Đến ngày', 'To')}
          <input
            type="date"
            value={to}
            min={from}
            onChange={(event) => setTo(event.target.value)}
          />
        </label>
        <span>{t('Đơn vị tiền tệ: VND', 'Currency: VND')}</span>
      </div>

      {showViewSelect && (
        <label className={RPT.viewSelect}>
          <span>{t('Xem', 'View')}</span>
          <select
            aria-label={t('Chế độ sổ kế toán', 'Accounting view')}
            value={tab}
            onChange={(event) => {
              const value = event.currentTarget.value
              if (value === 'trial' || value === 'journals' || value === 'accounts') setTab(value)
            }}
          >
            <option value="trial">{t('Bảng cân đối thử', 'Trial balance')}</option>
            <option value="journals">{t('Sổ nhật ký', 'Journal')}</option>
            <option value="accounts">{t('Hệ thống tài khoản', 'Chart of accounts')}</option>
          </select>
        </label>
      )}

      {error && (
        <div className={RPT.alert} role="alert">
          {error}
        </div>
      )}
      {notice && (
        <div className={RPT.notice} role="status">
          {notice}
        </div>
      )}
      {loading && <p className={RPT.empty}>{t('Đang tải sổ kế toán…', 'Loading ledger…')}</p>}

      {!loading && !error && tab === 'trial' && trial && (
        <div className={RPT.tableWrap}>
          <table className={RPT.table}>
            <thead>
              <tr>
                <th>{t('Tài khoản', 'Account')}</th>
                <th>{t('Số dư đầu kỳ', 'Opening')}</th>
                <th>{t('Phát sinh Nợ', 'Period debit')}</th>
                <th>{t('Phát sinh Có', 'Period credit')}</th>
                <th>{t('Dư Nợ cuối kỳ', 'Closing debit')}</th>
                <th>{t('Dư Có cuối kỳ', 'Closing credit')}</th>
              </tr>
            </thead>
            <tbody>
              {trial.accounts.map((row) => (
                <tr key={row.code}>
                  <td>
                    <strong>{row.code}</strong>
                    <span>{row.name}</span>
                  </td>
                  <td>{currency(row.openingBalance)}</td>
                  <td>{currency(row.periodDebit)}</td>
                  <td>{currency(row.periodCredit)}</td>
                  <td>{currency(row.closingDebit)}</td>
                  <td>{currency(row.closingCredit)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <th>{t('Tổng cộng', 'Total')}</th>
                <th />
                <th>{currency(trial.totals.periodDebit)}</th>
                <th>{currency(trial.totals.periodCredit)}</th>
                <th>{currency(trial.totals.closingDebit)}</th>
                <th>{currency(trial.totals.closingCredit)}</th>
              </tr>
            </tfoot>
          </table>
        </div>
      )}

      {!loading && !error && tab === 'journals' && (
        <JournalList
          {...{
            journals,
            canPost,
            setReversingId,
            reversingId,
            setReverseReason,
            currency,
            submitReversal,
            reverseDate,
            setReverseDate,
            reverseReason,
            saving,
            nextOffset,
            loadingMore,
            loadMore,
          }}
        />
      )}

      {!loading && !error && tab === 'accounts' && (
        <div className={RPT.accountGrid}>
          {accounts.map((account) => (
            <article key={account.code}>
              <strong>{account.code}</strong>
              <span>{account.name}</span>
              <small>
                {account.category} ·{' '}
                {account.normalBalance === 'debit'
                  ? t('Dư Nợ', 'Debit balance')
                  : t('Dư Có', 'Credit balance')}
              </small>
            </article>
          ))}
        </div>
      )}

      {canPost && tab === 'journals' && (
        <JournalEntryForm
          {...{
            submitJournal,
            entryDate,
            setEntryDate,
            memo,
            setMemo,
            lines,
            setLines,
            accounts,
            emptyLine,
            saving,
            loading,
          }}
        />
      )}
      <p className={RPT.disclaimer}>
        {t(
          'Dữ liệu hiện chưa tự đồng bộ từ đơn hàng, thanh toán, thuế, mua hàng, chi phí hoặc biến động kho. Không dùng để kê khai hay lập báo cáo pháp định.',
          'Entries are not yet automatically sourced from orders, payments, tax, purchases, expenses or stock movements. Do not use for statutory reporting.',
        )}
      </p>
    </section>
  )
}
