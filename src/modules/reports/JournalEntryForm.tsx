import { Plus } from 'lucide-react'
import type { Dispatch, FormEvent, SetStateAction } from 'react'
import type { AccountingAccount } from './accountingService'
import { useI18n } from '../../i18n'
import type { JournalLineInput } from './ledgerFields'
import { RPT } from './classes'
type Props = {
  submitJournal: (event: FormEvent<HTMLFormElement>) => Promise<void>
  entryDate: string
  setEntryDate: (value: string) => void
  memo: string
  setMemo: (value: string) => void
  lines: JournalLineInput[]
  setLines: Dispatch<SetStateAction<JournalLineInput[]>>
  accounts: AccountingAccount[]
  emptyLine: () => JournalLineInput
  saving: boolean
  loading: boolean
}
export function JournalEntryForm({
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
}: Props) {
  const { t } = useI18n()
  return (
    <details className={RPT.entryPanel}>
      <summary>
        <Plus size={16} />
        {t('Lập bút toán thủ công', 'Create manual journal entry')}
      </summary>
      <form onSubmit={(event) => void submitJournal(event)}>
        <div className={RPT.entryFields}>
          <label>
            {t('Ngày hạch toán', 'Entry date')}
            <input
              required
              type="date"
              value={entryDate}
              onChange={(event) => setEntryDate(event.target.value)}
            />
          </label>
          <label>
            {t('Diễn giải chứng từ', 'Journal memo')}
            <input
              required
              minLength={1}
              maxLength={1000}
              value={memo}
              onChange={(event) => setMemo(event.target.value)}
            />
          </label>
        </div>
        <div className={RPT.entryLines}>
          {lines.map((line, index) => (
            <div className={RPT.entryLine} key={index}>
              <label>
                {t('Tài khoản', 'Account')}
                <select
                  required
                  value={line.accountCode}
                  onChange={(event) =>
                    setLines((current) =>
                      current.map((item, lineIndex) =>
                        lineIndex === index ? { ...item, accountCode: event.target.value } : item,
                      ),
                    )
                  }
                >
                  <option value="">{t('Chọn tài khoản', 'Select account')}</option>
                  {accounts.map((account) => (
                    <option key={account.code} value={account.code}>
                      {account.code} — {account.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                {t('Nợ (VND)', 'Debit (VND)')}
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={line.debit}
                  onChange={(event) =>
                    setLines((current) =>
                      current.map((item, lineIndex) =>
                        lineIndex === index ? { ...item, debit: event.target.value } : item,
                      ),
                    )
                  }
                />
              </label>
              <label>
                {t('Có (VND)', 'Credit (VND)')}
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={line.credit}
                  onChange={(event) =>
                    setLines((current) =>
                      current.map((item, lineIndex) =>
                        lineIndex === index ? { ...item, credit: event.target.value } : item,
                      ),
                    )
                  }
                />
              </label>
              <label>
                {t('Diễn giải dòng', 'Line description')}
                <input
                  maxLength={500}
                  value={line.description}
                  onChange={(event) =>
                    setLines((current) =>
                      current.map((item, lineIndex) =>
                        lineIndex === index ? { ...item, description: event.target.value } : item,
                      ),
                    )
                  }
                />
              </label>
              {lines.length > 2 && (
                <button
                  className={RPT.removeLine}
                  type="button"
                  onClick={() =>
                    setLines((current) => current.filter((_, lineIndex) => lineIndex !== index))
                  }
                >
                  {t('Xóa dòng', 'Remove line')}
                </button>
              )}
            </div>
          ))}
        </div>
        <div className={RPT.entryFooter}>
          <button
            type="button"
            className={RPT.secondaryButton}
            onClick={() => setLines((current) => [...current, emptyLine()])}
          >
            <Plus size={14} />
            {t('Thêm dòng', 'Add line')}
          </button>
          <button type="submit" disabled={saving || loading}>
            {saving ? t('Đang ghi sổ…', 'Posting…') : t('Ghi sổ bút toán', 'Post journal entry')}
          </button>
        </div>
      </form>
    </details>
  )
}
