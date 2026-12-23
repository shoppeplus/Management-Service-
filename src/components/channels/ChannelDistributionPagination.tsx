import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useI18n } from '../../i18n'
import { CH } from './classes'

export default function ChannelDistributionPagination({
  total,
  page,
  pageSize,
  onPage,
  onPageSize,
}: {
  total: number
  page: number
  pageSize: number
  onPage: (value: number) => void
  onPageSize: (value: number) => void
}) {
  const { t } = useI18n()
  const pages = Math.max(1, Math.ceil(total / pageSize))
  const first = total === 0 ? 0 : (page - 1) * pageSize + 1
  const last = Math.min(total, page * pageSize)
  const visiblePages = Array.from({ length: Math.min(5, pages) }, (_, index) => {
    const start = Math.max(1, Math.min(page - 2, pages - 4))
    return start + index
  })
  return (
    <nav className={CH.pagination} aria-label={t('Phân trang kênh', 'Channel pagination')}>
      <span>
        {t(`${first}–${last} trên ${total} kênh`, `${first}–${last} of ${total} channels`)}
      </span>
      <label className={CH.paginationGroup}>
        <span>{t('Mỗi trang', 'Rows')}</span>
        <select
          className={CH.paginationSelect}
          aria-label={t('Số kênh mỗi trang', 'Channels per page')}
          value={pageSize}
          onChange={(event) => {
            onPageSize(Number(event.target.value))
            onPage(1)
          }}
        >
          {[10, 20, 50].map((size) => (
            <option key={size} value={size}>
              {size}
            </option>
          ))}
        </select>
      </label>
      <div className={CH.paginationGroup}>
        <button
          type="button"
          className={CH.paginationBtn}
          aria-label={t('Trang trước', 'Previous page')}
          disabled={page <= 1}
          onClick={() => onPage(page - 1)}
        >
          <ChevronLeft size={15} />
        </button>
        {visiblePages.map((value) => (
          <button
            type="button"
            key={value}
            className={page === value ? CH.paginationBtnActive : CH.paginationBtn}
            aria-current={page === value ? 'page' : undefined}
            aria-label={t(`Trang ${value}`, `Page ${value}`)}
            onClick={() => onPage(value)}
          >
            {value}
          </button>
        ))}
        <button
          type="button"
          className={CH.paginationBtn}
          aria-label={t('Trang sau', 'Next page')}
          disabled={page >= pages}
          onClick={() => onPage(page + 1)}
        >
          <ChevronRight size={15} />
        </button>
      </div>
    </nav>
  )
}
