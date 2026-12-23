import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  Clock3,
  Globe2,
  LoaderCircle,
  Search,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'
import { useI18n } from '../../i18n'
import { APP_MODE } from '../../services/inboxService'
import { ModulePageHeader } from '../../components/OperationsUI'
import { OPS } from '../../components/operationsClasses'
import { marketIntelligenceService } from './service'
import type { MarketProviderStatus, MarketResearchRun } from './service'
import { formatResearchDate } from './formatters'
import { MarketReportCard } from './MarketReportCard'
import {
  marketAlertClass,
  marketCardClass,
  marketDotTone,
  marketFormClass,
  marketHeadingClass,
  marketHeadingDescClass,
  marketHeadingTitleClass,
  marketIconClass,
  marketSurfaceClass,
} from './classes'

const initialQuestion =
  'Phân tích ngắn xu hướng nhu cầu, đối thủ, cơ hội và rủi ro trong 12 tháng gần đây.'

export default function MarketIntelligencePage() {
  const { t, locale } = useI18n()
  const [status, setStatus] = useState<MarketProviderStatus | null>(null)
  const [runs, setRuns] = useState<MarketResearchRun[]>([])
  const [selectedRunId, setSelectedRunId] = useState('')
  const [industry, setIndustry] = useState('Nhà thông minh')
  const [market, setMarket] = useState('Việt Nam')
  const [question, setQuestion] = useState(initialQuestion)
  const [loading, setLoading] = useState(true)
  const [running, setRunning] = useState(false)
  const [reportToReveal, setReportToReveal] = useState('')
  const [error, setError] = useState('')
  const [historyError, setHistoryError] = useState('')
  const reportRef = useRef<HTMLElement>(null)

  const loadPage = useCallback(async () => {
    if (APP_MODE !== 'live') {
      setLoading(false)
      setError(
        t(
          'Phân tích thị trường cần chế độ Live và phiên đăng nhập quản trị.',
          'Market analysis requires Live mode and an administrator session.',
        ),
      )
      return
    }
    setLoading(true)
    setError('')
    try {
      const [providerStatus, history] = await Promise.all([
        marketIntelligenceService.status(),
        marketIntelligenceService.listRuns(),
      ])
      setStatus(providerStatus)
      setRuns(history)
      setSelectedRunId((selected) => selected || history[0]?.id || '')
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : t('Không tải được phân tích thị trường.', 'Unable to load market analysis.'),
      )
    } finally {
      setLoading(false)
    }
  }, [t])

  useEffect(() => {
    void loadPage()
  }, [loadPage])

  const selectedRun = useMemo(
    () => runs.find((run) => run.id === selectedRunId) ?? runs[0] ?? null,
    [runs, selectedRunId],
  )

  useEffect(() => {
    if (!reportToReveal || selectedRun?.id !== reportToReveal) return
    const report = reportRef.current
    if (!report) return
    if (typeof report.scrollIntoView === 'function')
      report.scrollIntoView({ behavior: 'smooth', block: 'start' })
    report.focus({ preventScroll: true })
    setReportToReveal('')
  }, [reportToReveal, selectedRun])

  const runResearch = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (running || !status?.ready) return
    setRunning(true)
    setError('')
    setHistoryError('')
    try {
      const result = await marketIntelligenceService.research({
        industry: industry.trim(),
        market: market.trim(),
        question: question.trim(),
      })
      setRuns((current) =>
        [result.run, ...current.filter((run) => run.id !== result.run.id)].slice(0, 20),
      )
      setSelectedRunId(result.run.id)
      setReportToReveal(result.run.id)
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : t('Không thể hoàn tất phân tích.', 'Unable to complete analysis.'),
      )
      try {
        const history = await marketIntelligenceService.listRuns()
        setRuns(history)
        setSelectedRunId((selected) => selected || history[0]?.id || '')
      } catch (historyCause) {
        setHistoryError(
          historyCause instanceof Error
            ? historyCause.message
            : t('Không tải được lịch sử nghiên cứu.', 'Unable to load research history.'),
        )
      }
    } finally {
      setRunning(false)
    }
  }

  const providerState = (configured: boolean) => (
    <span
      className={`col-span-full inline-flex items-center gap-[5px] text-[10px] max-[680px]:col-start-2 max-[680px]:col-end-auto max-[680px]:justify-self-end ${
        configured ? 'text-[#28714d]' : 'text-[#a56a24]'
      }`}
    >
      {configured ? (
        <CheckCircle2 size={14} aria-hidden="true" />
      ) : (
        <AlertTriangle size={14} aria-hidden="true" />
      )}
      {configured ? t('Đã cấu hình', 'Configured') : t('Chưa cấu hình', 'Not configured')}
    </span>
  )

  return (
    <main
      className={`${OPS.page} max-w-[1280px]! [&_:focus-visible]:outline-2 [&_:focus-visible]:outline-offset-[3px] [&_:focus-visible]:outline-[#8976bd] max-[680px]:[&_.ops-page-heading]:items-start`}
    >
      <ModulePageHeader
        eyebrow="SMARTSALES / MARKET INTELLIGENCE"
        title={t('Phân tích thị trường bằng AI', 'AI market intelligence')}
        description={t(
          'Gemini tự tìm kiếm thông tin công khai trên web và trả về bản phân tích ngắn gọn.',
          'Gemini searches public web information and returns a concise analysis.',
        )}
      />

      {error && (
        <div className={marketAlertClass} role="alert">
          <AlertTriangle size={18} aria-hidden="true" />
          <p>{error}</p>
        </div>
      )}

      {loading ? (
        <div
          className="flex items-center gap-[9px] p-[25px] text-[12px] text-[#747b8e]"
          role="status"
        >
          <LoaderCircle size={19} className="spin" aria-hidden="true" />
          {t('Đang tải trạng thái dịch vụ…', 'Loading provider status…')}
        </div>
      ) : (
        <>
          {status && (
            <section
              className={`${marketSurfaceClass} mb-5 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6 gap-y-4 px-5 py-[18px] max-[980px]:grid-cols-1 max-[680px]:p-[15px] ${
                status.ready ? 'border-[#cfe7d8]' : ''
              }`}
            >
              <div className={marketHeadingClass}>
                <span className={marketIconClass}>
                  <ShieldCheck size={19} aria-hidden="true" />
                </span>
                <div>
                  <h2 className={marketHeadingTitleClass}>
                    {t('Trạng thái dịch vụ AI', 'AI provider status')}
                  </h2>
                  <p className={marketHeadingDescClass}>
                    {status.ready
                      ? t(
                          'Gemini đã sẵn sàng tìm kiếm web và phân tích khi bạn gửi yêu cầu.',
                          'Gemini is ready to search the web and analyze when you submit a request.',
                        )
                      : t(
                          'Thiếu cấu hình Gemini. Thêm khóa vào .env rồi khởi động lại API.',
                          'Gemini configuration is missing. Add its key to .env and restart the API.',
                        )}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap justify-end gap-2 max-[980px]:justify-start max-[680px]:grid max-[680px]:grid-cols-1">
                <div className="grid grid-cols-[auto_auto] items-center gap-x-[10px] gap-y-[5px] rounded-[8px] border border-[#ececf2] px-[10px] py-2 text-[10px] max-[680px]:grid-cols-[1fr_auto]">
                  <strong className="text-[10px] text-[#4a4b60]">
                    {t('Tìm kiếm web & phân tích', 'Web search & analysis')}
                  </strong>
                  <small>
                    {status.provider.name} · {status.provider.model}
                  </small>
                  {providerState(status.provider.configured)}
                </div>
              </div>
              {!status.ready && (
                <p className="col-span-full -mt-1 flex justify-end gap-[7px] max-[980px]:justify-start">
                  <code className="rounded-[5px] border border-[#eeeaf5] bg-[#faf9fc] px-[6px] py-[3px] text-[10px] text-[#6d5f86]">
                    GEMINI_API_KEY
                  </code>
                </p>
              )}
            </section>
          )}

          <div className="grid grid-cols-[minmax(0,1.35fr)_minmax(300px,0.85fr)] items-start gap-5 max-[980px]:grid-cols-1">
            <section className={marketCardClass}>
              <div className={`${marketHeadingClass} mb-5`}>
                <span className={marketIconClass}>
                  <Search size={19} aria-hidden="true" />
                </span>
                <div>
                  <h2 className={marketHeadingTitleClass}>
                    {t('Tạo nghiên cứu mới', 'Start new research')}
                  </h2>
                  <p className={marketHeadingDescClass}>
                    {t(
                      'Chọn ngành, thị trường và câu hỏi cần trả lời.',
                      'Choose the industry, market, and research question.',
                    )}
                  </p>
                </div>
              </div>
              <form className={marketFormClass} onSubmit={(event) => void runResearch(event)}>
                <div className="grid grid-cols-2 gap-3 max-[680px]:grid-cols-1">
                  <label>
                    {t('Ngành hàng', 'Industry')}
                    <input
                      value={industry}
                      maxLength={120}
                      minLength={2}
                      required
                      onChange={(event) => setIndustry(event.target.value)}
                    />
                  </label>
                  <label>
                    {t('Thị trường / khu vực', 'Market / region')}
                    <input
                      value={market}
                      maxLength={120}
                      minLength={2}
                      required
                      onChange={(event) => setMarket(event.target.value)}
                    />
                  </label>
                </div>
                <label>
                  {t('Câu hỏi nghiên cứu', 'Research question')}
                  <textarea
                    value={question}
                    rows={4}
                    minLength={8}
                    maxLength={600}
                    required
                    onChange={(event) => setQuestion(event.target.value)}
                  />
                </label>
                <div className="flex items-start gap-2 rounded-[7px] bg-[#f5f4fa] px-[11px] py-[10px] text-[10px] leading-[1.6] text-[#747287] [&_svg]:shrink-0 [&_svg]:text-[#7866a7]">
                  <ShieldCheck size={15} aria-hidden="true" />
                  <span>
                    {t(
                      'Ngành hàng, khu vực và câu hỏi được gửi tới Gemini để tìm kiếm web và phân tích. Không nhập dữ liệu khách hàng hoặc bí mật doanh nghiệp.',
                      'The industry, region, and question are sent to Gemini for web search and analysis. Do not enter customer data or business secrets.',
                    )}
                  </span>
                </div>
                <button
                  type="submit"
                  className="button button-primary inline-flex min-h-10 items-center gap-2 self-start disabled:cursor-not-allowed disabled:opacity-55"
                  disabled={!status?.ready || running}
                >
                  {running ? (
                    <LoaderCircle size={16} className="spin" aria-hidden="true" />
                  ) : (
                    <Sparkles size={16} aria-hidden="true" />
                  )}
                  {running
                    ? t(
                        'Gemini đang tìm trên web và phân tích…',
                        'Gemini is searching the web and analyzing…',
                      )
                    : t('Phân tích thị trường', 'Analyze market')}
                </button>
              </form>
            </section>

            <section className={`${marketCardClass} min-h-[280px]`}>
              <div className={`${marketHeadingClass} mb-5`}>
                <span className={marketIconClass}>
                  <Clock3 size={19} aria-hidden="true" />
                </span>
                <div>
                  <h2 className={marketHeadingTitleClass}>
                    {t('Lịch sử nghiên cứu', 'Research history')}
                  </h2>
                  <p className={marketHeadingDescClass}>
                    {t(
                      'Tối đa 20 lần nghiên cứu gần nhất của doanh nghiệp.',
                      'The 20 most recent runs for this business.',
                    )}
                  </p>
                </div>
              </div>
              {historyError && (
                <p className="text-[11px] text-[#a14436]" role="alert">
                  {historyError}
                </p>
              )}
              {runs.length ? (
                <ul className="m-0 flex max-h-[420px] list-none flex-col gap-[6px] overflow-auto pr-1">
                  {runs.map((run) => {
                    const selected = run.id === selectedRun?.id
                    return (
                      <li key={run.id}>
                        <button
                          type="button"
                          className={`flex w-full cursor-pointer items-start gap-[9px] rounded-[8px] border p-[10px] text-left text-[#4b4d60] hover:border-[#e6e1f1] hover:bg-[#f8f6fc] ${
                            selected
                              ? 'border-[#e6e1f1] bg-[#f8f6fc]'
                              : 'border-transparent bg-transparent'
                          }`}
                          aria-current={selected ? 'true' : undefined}
                          onClick={() => setSelectedRunId(run.id)}
                        >
                          <span
                            className={`mt-[5px] h-2 w-2 shrink-0 rounded-full ${
                              marketDotTone[run.status] ?? 'bg-[#a8adbb]'
                            }`}
                          />
                          <span className="flex min-w-0 flex-col gap-1">
                            <strong className="text-[11px]">
                              {run.industry} · {run.market}
                            </strong>
                            <small className="line-clamp-2 text-[10px] leading-[1.5] text-[#81869a]">
                              {run.question}
                            </small>
                            <small className="line-clamp-2 text-[10px] leading-[1.5] text-[#81869a]">
                              {formatResearchDate(run.createdAt, locale)}
                            </small>
                          </span>
                        </button>
                      </li>
                    )
                  })}
                </ul>
              ) : (
                <div className="grid min-h-[140px] place-items-center gap-2 text-center text-[#9894a8]">
                  <Globe2 size={24} aria-hidden="true" />
                  <p className="m-0 text-[11px]">
                    {t('Chưa có nghiên cứu nào được lưu.', 'No research has been saved yet.')}
                  </p>
                </div>
              )}
            </section>
          </div>

          {selectedRun && <MarketReportCard run={selectedRun} reportRef={reportRef} />}
        </>
      )}
    </main>
  )
}
