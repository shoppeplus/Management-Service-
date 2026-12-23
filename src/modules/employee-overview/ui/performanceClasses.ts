export const PERF_KPI_TONES: Record<'violet' | 'green' | 'blue' | 'amber', string> = {
  violet: 'bg-[#f2f0ff] text-[#6258c9]',
  green: 'bg-[#ecfdf5] text-[#059669]',
  blue: 'bg-[#eff6ff] text-[#2563eb]',
  amber: 'bg-[#fff7ed] text-[#ea580c]',
}

export const PERF_CHANGE_TONES: Record<string, string> = {
  positive: 'text-[#07805b]',
  negative: 'text-[#bd3b35]',
  neutral: 'text-[#8792a4]',
}

export const PERF_BAR_FILLS: Record<string, string> = {
  high: 'fill-[#5182d9]',
  normal: 'fill-[#6c63c9]',
  low: 'fill-[#29a77c]',
  urgent: 'fill-[#dd6861]',
  unclassified: 'fill-[#a4adbb]',
}

export const PERF = {
  card: 'grid min-w-0 gap-[18px] rounded-[13px] border border-[#e0e5ef] bg-gradient-to-b from-white to-[#fbfcff] p-[18px] shadow-[0_8px_24px_rgb(24_39_75/5%)] max-[620px]:rounded-xl max-[620px]:p-[15px]',
  heading:
    'flex items-start justify-between gap-3 [&>div]:flex [&>div]:min-w-0 [&>div]:items-center [&>div]:gap-[9px] [&>div>div]:grid [&>div>div]:gap-[3px] [&_h2]:m-0 [&_h2]:text-sm [&_h2]:font-[750] [&_h2]:tracking-[-0.01em] [&_h2]:text-[#263248] [&>div>div>p]:m-0 [&>div>div>p]:text-[10px] [&>div>div>p]:leading-[1.45] [&>div>div>p]:text-[#78859a]',
  dataCount:
    'shrink-0 rounded-[7px] border border-[#e8eaf0] bg-[#f8fafc] px-2 py-[5px] text-[9px] font-bold text-[#69758a]',
  toolbar:
    'flex flex-wrap items-center gap-3 rounded-xl border border-[#e9ebf1] bg-white p-3 shadow-[0_2px_6px_rgb(15_23_42/2%)] max-[620px]:flex-col max-[620px]:items-start',
  rangeOptions:
    'inline-flex shrink-0 gap-[3px] rounded-lg border border-[#e8eaf0] bg-[#f2f4f8] p-[3px] max-[620px]:w-full',
  rangeBtn:
    'min-h-[29px] cursor-pointer rounded-md border-0 bg-transparent px-[9px] py-1.5 text-[10px] font-[650] whitespace-nowrap text-[#69758a] hover:text-[#4338a8] max-[620px]:flex-1 max-[620px]:px-[5px]',
  rangeBtnActive:
    'min-h-[29px] cursor-pointer rounded-md border-0 bg-white px-[9px] py-1.5 text-[10px] font-[650] whitespace-nowrap text-[#4338a8] shadow-[0_1px_3px_rgb(15_23_42/10%)] max-[620px]:flex-1 max-[620px]:px-[5px]',
  customRange:
    'flex flex-[1_1_260px] flex-wrap items-end gap-2 max-[620px]:w-full max-[620px]:flex-col max-[620px]:items-start [&_label]:flex [&_label]:items-center [&_label]:gap-1.5 [&_label>span]:text-[9px] [&_label>span]:font-[650] [&_label>span]:text-[#748096] [&_input]:min-h-[30px] [&_input]:rounded-[7px] [&_input]:border [&_input]:border-[#dfe3eb] [&_input]:bg-white [&_input]:px-2 [&_input]:py-[5px] [&_input]:text-[10px] [&_input]:text-[#3d4960] [&_input]:outline-none [&_input:focus]:border-[#9a92e5] [&_input:focus]:shadow-[0_0_0_3px_rgb(101_88_210/10%)]',
  compareToggle:
    'ml-auto inline-flex cursor-pointer items-center gap-[7px] text-[10px] font-[650] whitespace-nowrap text-[#596579] max-[620px]:ml-0 [&_input]:m-0 [&_input]:size-3.5 [&_input]:accent-[#5145bd]',
  inlineAlert:
    'flex items-center justify-between gap-2.5 rounded-lg border border-[#fecaca] bg-[#fff7f7] px-[11px] py-[9px] text-[10px] text-[#991b1b] [&_button]:cursor-pointer [&_button]:rounded-md [&_button]:border [&_button]:border-[#fca5a5] [&_button]:bg-white [&_button]:px-2 [&_button]:py-[5px] [&_button]:font-bold [&_button]:text-[#991b1b]',
  selectedPeriod:
    'flex min-h-[38px] flex-wrap items-center gap-[9px] rounded-lg border-l-[3px] border-[#7168c9] bg-[#f5f6ff] px-3 py-2 text-[10px] font-bold text-[#536176] max-[620px]:items-start [&>svg]:text-[#7168c9] [&_small]:ml-[5px] [&_small]:text-[9px] [&_small]:font-medium [&_small]:text-[#8a94a5] max-[620px]:[&_small]:ml-[21px] max-[620px]:[&_small]:basis-full',
  kpiGrid: 'grid grid-cols-4 gap-3.5 max-[980px]:grid-cols-2 max-[620px]:gap-2.5',
  kpi: 'grid min-h-[138px] min-w-0 gap-3 rounded-[14px] border border-[#e7eaf0] bg-white p-4 shadow-[0_3px_10px_rgb(15_23_42/3%)] transition-[border-color,box-shadow,transform] duration-150 ease-in-out hover:-translate-y-0.5 hover:border-[#d7d4f5] hover:shadow-[0_8px_18px_rgb(45_40_104/8%)] max-[620px]:min-h-[124px] max-[620px]:gap-[9px] max-[620px]:p-3',
  kpiTop: 'flex min-w-0 items-center gap-[7px]',
  kpiIcon: 'grid size-[29px] shrink-0 place-items-center rounded-lg max-[620px]:size-[26px]',
  kpiTitle:
    'flex-1 truncate text-[9px] leading-[1.3] font-bold text-[#69758a] max-[620px]:text-[8px]',
  kpiValue:
    'self-end text-[clamp(19px,2vw,25px)] leading-[1.1] tracking-[-0.035em] text-[#202c41] tabular-nums max-[620px]:text-xl',
  kpiFooter:
    'grid min-w-0 gap-[5px] text-[9px] leading-[1.35] text-[#8994a6] max-[620px]:text-[8px] [&>span:first-child]:truncate',
  kpiChange: 'inline-flex w-fit max-w-full items-center gap-1 truncate [&_svg]:shrink-0',
  chartGrid: 'grid grid-cols-[minmax(0,1.5fr)_minmax(250px,1fr)] gap-4 max-[980px]:grid-cols-1',
  chartCard:
    'min-w-0 rounded-[14px] border border-[#e7eaf0] bg-white p-[18px] shadow-[0_3px_10px_rgb(15_23_42/3%)] max-[620px]:p-3 [&>header]:mb-4 [&>header]:flex [&>header]:items-start [&>header]:justify-between [&>header]:gap-3 [&>header_h3]:m-0 [&>header_h3]:text-[11px] [&>header_h3]:font-[750] [&>header_h3]:text-[#2e3a50] [&>header_p]:mt-1 [&>header_p]:mb-0 [&>header_p]:text-[9px] [&>header_p]:leading-[1.45] [&>header_p]:text-[#8792a4] [&_select]:min-h-[30px] [&_select]:shrink-0 [&_select]:rounded-[7px] [&_select]:border [&_select]:border-[#dfe3eb] [&_select]:bg-white [&_select]:px-2 [&_select]:py-[5px] [&_select]:text-[10px] [&_select]:text-[#3d4960] [&_select]:outline-none [&_select:focus]:border-[#9a92e5] [&_select:focus]:shadow-[0_0_0_3px_rgb(101_88_210/10%)]',
  chartCardWide: 'col-span-full max-[980px]:col-auto',
  chartLegend:
    'mb-3 flex flex-wrap gap-3.5 text-[9px] text-[#738096] [&>span]:inline-flex [&>span]:items-center [&>span]:gap-1.5 [&_i]:h-[3px] [&_i]:w-4 [&_i]:rounded',
  chartScroll: 'overflow-x-auto overscroll-x-contain',
  chartEmpty:
    'flex min-h-[110px] items-center justify-center gap-2 p-[15px] text-center text-[10px] text-[#8792a4]',
  chartNote: 'mt-2.5 mb-0 text-[9px] leading-normal text-[#8792a4]',
  deadlineChart:
    'flex min-h-[172px] items-center justify-center gap-[9px] max-[620px]:justify-around [&>svg]:w-[min(45%,150px)] [&>svg]:shrink-0',
  deadlineLegend:
    'grid min-w-[100px] gap-2.5 [&>div]:grid [&>div]:grid-cols-[9px_minmax(0,1fr)_auto] [&>div]:items-center [&>div]:gap-1.5 [&>div]:text-[9px] [&>div]:text-[#647086] [&_strong]:text-[10px] [&_strong]:text-[#344054] [&_strong]:tabular-nums [&>p]:m-0 [&>p]:text-[9px] [&>p]:leading-[1.4] [&>p]:text-[#8994a6]',
  durationStrip:
    'grid grid-cols-3 overflow-hidden rounded-xl border border-[#e7eaf0] bg-white shadow-[0_3px_10px_rgb(15_23_42/3%)] [&>div]:grid [&>div]:gap-1.5 [&>div]:border-r [&>div]:border-[#e7eaf0] [&>div]:px-[15px] [&>div]:py-3 [&>div:last-child]:border-r-0 max-[620px]:[&>div]:gap-1 max-[620px]:[&>div]:px-2 max-[620px]:[&>div]:py-2.5 [&_span]:text-[9px] [&_span]:text-[#8792a4] [&_strong]:text-xs [&_strong]:text-[#344054] [&_strong]:tabular-nums max-[620px]:[&_strong]:text-[10px]',
  definitions:
    'rounded-xl border border-[#e8eaf0] bg-white px-4 py-3.5 [&_summary]:inline-flex [&_summary]:cursor-pointer [&_summary]:list-none [&_summary]:items-center [&_summary]:gap-[7px] [&_summary]:text-[10px] [&_summary]:font-bold [&_summary]:text-[#596579] [&_summary::-webkit-details-marker]:hidden [&_summary_svg]:text-[#7770c6] [&_ul]:mt-2.5 [&_ul]:mb-0 [&_ul]:grid [&_ul]:gap-1.5 [&_ul]:pl-[18px] [&_ul]:text-[9px] [&_ul]:leading-normal [&_ul]:text-[#78859a]',
} as const
