import { useI18n } from '../../../../i18n'
import { INV } from '../../../../components/inventoryShellClasses'
export function ReturnIssuePicker({
  searchable,
  term,
  setTerm,
  pages,
  issuePage,
  changePage,
  issues,
  sourceDocumentId,
  setSourceDocumentId,
  setReference,
}: {
  searchable: boolean
  term: string
  setTerm: (term: string) => void
  pages?: number
  issuePage: number
  changePage: (page: number) => void
  issues?: { id: string; number: string; reference: string }[]
  sourceDocumentId: string
  setSourceDocumentId: (id: string) => void
  setReference: (reference: string) => void
}) {
  const { t } = useI18n()
  return (
    <>
      {searchable && (
        <div>
          <input
            maxLength={200}
            placeholder={t('Tìm phiếu xuất', 'Search issues')}
            aria-label={t('Tìm phiếu xuất', 'Search issues')}
            value={term}
            onChange={(e) => {
              setTerm(e.target.value)
              changePage(1)
            }}
          />
          {pages && pages > 1 && (
            <nav className={INV.pagination}>
              <button
                type="button"
                disabled={issuePage === 1}
                onClick={() => changePage(issuePage - 1)}
              >
                {t('Trước', 'Previous')}
              </button>
              <span>
                {issuePage} / {pages}
              </span>
              <button
                type="button"
                disabled={issuePage >= pages}
                onClick={() => changePage(issuePage + 1)}
              >
                {t('Sau', 'Next')}
              </button>
            </nav>
          )}
        </div>
      )}
      <label>
        <span>{t('Phiếu xuất gốc đã ghi sổ', 'Original posted issue')}</span>
        <select
          required
          disabled={!issues}
          value={sourceDocumentId}
          onChange={(event) => {
            setSourceDocumentId(event.target.value)
            setReference(
              issues?.find((document) => document.id === event.target.value)?.number ?? '',
            )
          }}
        >
          <option value="">{t('Chọn phiếu xuất', 'Select issue')}</option>
          {issues?.map((document) => (
            <option key={document.id} value={document.id}>
              {document.number} · {document.reference}
            </option>
          ))}
        </select>
      </label>
    </>
  )
}
