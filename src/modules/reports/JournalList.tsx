import { MoreHorizontal, RotateCcw } from 'lucide-react'
import type { FormEvent } from 'react'
import type { AccountingJournal } from './accountingService'
import { useI18n } from '../../i18n'
import { RPT } from './classes'
type Props = {
  journals: AccountingJournal[]
  canPost: boolean
  setReversingId: (value: string) => void
  reversingId: string
  setReverseReason: (value: string) => void
  currency: (value: number) => string
  submitReversal: (event: FormEvent<HTMLFormElement>, journal: AccountingJournal) => Promise<void>
  reverseDate: string
  setReverseDate: (value: string) => void
  reverseReason: string
  saving: boolean
  nextOffset: number | null
  loadingMore: boolean
  loadMore: () => Promise<void>
}
export function JournalList({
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
}: Props) {
  const { t } = useI18n()
  return (
    <div className={RPT.journalList}>
      {journals.length === 0 && (
        <p className={RPT.empty}>
          {t('Chưa có chứng từ ghi sổ trong kỳ này.', 'No posted entries in this period.')}
        </p>
      )}
      {journals.map((journal) => (
        <article className={RPT.journal} key={journal.id}>
          <div className={RPT.journalHeading}>
            <div>
              <strong>{journal.number}</strong>
              <span>
                {journal.entryDate} · {journal.memo}
              </span>
            </div>
            {canPost && !journal.reversalOfId && (
              <details className={RPT.entryMenu}>
                <summary
                  aria-label={t('Tác vụ chứng từ', 'Journal actions')}
                  title={t('Tác vụ chứng từ', 'Journal actions')}
                >
                  <MoreHorizontal size={18} />
                </summary>
                <div>
                  <button
                    type="button"
                    onClick={(event) => {
                      setReversingId(reversingId === journal.id ? '' : journal.id)
                      setReverseReason('')
                      event.currentTarget.closest('details')?.removeAttribute('open')
                    }}
                  >
                    <RotateCcw size={14} />
                    {t('Đảo bút toán', 'Reverse')}
                  </button>
                </div>
              </details>
            )}
          </div>
          <div className={RPT.tableWrap}>
            <table className={`${RPT.table} ${RPT.lineTable}`}>
              <thead>
                <tr>
                  <th>{t('Tài khoản', 'Account')}</th>
                  <th>{t('Diễn giải', 'Description')}</th>
                  <th>{t('Nợ', 'Debit')}</th>
                  <th>{t('Có', 'Credit')}</th>
                </tr>
              </thead>
              <tbody>
                {journal.lines.map((line) => (
                  <tr key={`${journal.id}-${line.lineNumber}`}>
                    <td>
                      <strong>{line.accountCode}</strong>
                      <span>{line.accountName}</span>
                    </td>
                    <td>{line.description || '—'}</td>
                    <td>{currency(line.debit)}</td>
                    <td>{currency(line.credit)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {reversingId === journal.id && (
            <form
              className={RPT.reversalForm}
              onSubmit={(event) => void submitReversal(event, journal)}
            >
              <label>
                {t('Ngày đảo', 'Reversal date')}
                <input
                  type="date"
                  required
                  value={reverseDate}
                  onChange={(event) => setReverseDate(event.target.value)}
                />
              </label>
              <label>
                {t('Lý do', 'Reason')}
                <input
                  required
                  minLength={3}
                  maxLength={1000}
                  value={reverseReason}
                  onChange={(event) => setReverseReason(event.target.value)}
                />
              </label>
              <button type="submit" disabled={saving}>
                {t('Xác nhận đảo', 'Confirm reversal')}
              </button>
            </form>
          )}
        </article>
      ))}
      {nextOffset !== null && (
        <button
          type="button"
          className={`${RPT.secondaryButton} ${RPT.loadMore}`}
          disabled={loadingMore}
          onClick={() => void loadMore()}
        >
          {loadingMore ? t('Đang tải…', 'Loading…') : t('Tải thêm chứng từ', 'Load more entries')}
        </button>
      )}
    </div>
  )
}
