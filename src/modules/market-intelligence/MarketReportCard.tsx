import type { RefObject } from 'react'
import { AlertTriangle, BrainCircuit, CheckCircle2 } from 'lucide-react'
import { useI18n } from '../../i18n'
import type { MarketResearchRun } from './service'
import { formatResearchDate, researchFailureMessage } from './formatters'
import { marketAlertClass, marketStatusTone, marketSurfaceClass } from './classes'

export function MarketReportCard({
  run,
  reportRef,
}: {
  run: MarketResearchRun
  reportRef: RefObject<HTMLElement | null>
}) {
  const { t, locale } = useI18n()

  return (
    <section
      ref={reportRef}
      className={`${marketSurfaceClass} mt-5 p-[22px] max-[680px]:p-[15px]`}
      aria-labelledby="market-report-title"
      tabIndex={-1}
    >
      <header className="flex items-start justify-between gap-5 border-b border-[#ececf2] pb-[17px] max-[680px]:flex-col max-[680px]:gap-[10px]">
        <div>
          <span className="inline-flex items-center gap-[6px] text-[9px] font-bold tracking-[0.06em] text-[#7d6aa8]">
            <BrainCircuit size={15} aria-hidden="true" />
            {t('BÁO CÁO NGHIÊN CỨU', 'RESEARCH REPORT')}
          </span>
          <h2 id="market-report-title" className="mt-2 mb-1 text-[18px] text-[#3d4154]">
            {run.industry} · {run.market}
          </h2>
          <p className="m-0 text-[11px] leading-[1.6] text-[#767d8f]">{run.question}</p>
        </div>
        <div
          className={`shrink-0 rounded-full px-[9px] py-[6px] text-[10px] font-[650] max-[680px]:-order-1 ${
            marketStatusTone[run.status] ?? 'bg-[#f1f1f4] text-[#747786]'
          }`}
        >
          {run.status === 'completed'
            ? t('Hoàn tất', 'Completed')
            : run.status === 'running'
              ? t('Đang chạy', 'Running')
              : t('Không hoàn tất', 'Failed')}
        </div>
      </header>
      {run.status === 'failed' && (
        <div className={marketAlertClass} role="status">
          <AlertTriangle size={17} aria-hidden="true" />
          <p>
            {run.errorCode === 'MARKET_NO_SOURCES'
              ? t(
                  'Không tìm thấy nguồn phù hợp. Hãy thử câu hỏi hoặc khu vực khác.',
                  'No suitable sources were found. Try a different question or region.',
                )
              : researchFailureMessage(run.errorCode, t)}
          </p>
        </div>
      )}
      {run.analysis && (
        <section
          className="my-[18px] grid grid-cols-[auto_minmax(0,1fr)] items-start gap-3 rounded-[9px] border border-[#e1dcef] border-l-4 border-l-[#7865ad] bg-[#f8f6fc] p-[18px] text-[#7160a7] [&>svg]:mt-[1px]"
          aria-labelledby="market-summary-title"
        >
          <CheckCircle2 size={21} aria-hidden="true" />
          <div>
            <h3
              id="market-summary-title"
              className="m-0 flex items-center gap-[7px] text-[13px] text-[#46495d]"
            >
              {t('Phân tích tóm tắt', 'Concise analysis')}
            </h3>
            <p className="mt-2 text-[12px] leading-[1.8] whitespace-pre-line text-[#55596d]">
              {run.analysis}
            </p>
          </div>
        </section>
      )}
      <p className="mt-4 text-right text-[10px] text-[#888d9c]">
        {t('Mô hình', 'Model')}: {run.model} · {formatResearchDate(run.createdAt, locale)}
      </p>
    </section>
  )
}
