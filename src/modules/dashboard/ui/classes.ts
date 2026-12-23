import { DASH } from '../../../components/dashboardShellClasses'

export const DB_TONES: Record<string, string> = {
  purple: 'border-[#e0e7ff] bg-[#eef2ff] text-[#4f46e5]',
  blue: 'border-[#e0f2fe] bg-[#f0f9ff] text-[#0369a1]',
  green: 'border-[#d1fae5] bg-[#ecfdf5] text-[#047857]',
  amber: 'border-[#fef3c7] bg-[#fffbeb] text-[#b45309]',
  red: 'border-[#ffe4e6] bg-[#fff1f2] text-[#be123c]',
}

export const DB_STATUS_COLORS: Record<string, string> = {
  confirmed: 'bg-[#bdaddf]',
  packing: 'bg-[#e1c58d]',
  shipped: 'bg-[#a6c3e4]',
  delivered: 'bg-[#a5c9b4]',
  cancelled: 'bg-[#d8aeb9]',
  returned: 'bg-[#c5b4c7]',
}

export const DB_ATTENTION_ICON_TONES: Record<string, string> = {
  overdue: 'bg-[#fcf0f2] text-[#716b80]',
  urgent: 'bg-[#fcf0f2] text-[#716b80]',
  exception: 'bg-[#fcf5e9] text-[#716b80]',
}

export const DB_REASON_TONES: Record<string, string> = {
  overdue: 'bg-[#fcf0f3] text-[#ad5c72]',
  urgent: 'bg-[#fcf0f3] text-[#ad5c72]',
  exception: 'bg-[#fcf5e9] text-[#93723c]',
}

export const DB_PAYMENT_TONES: Record<string, string> = {
  paid: 'text-[#4f7a61]',
  refunded: 'text-[#92667c]',
}

export const DB = {
  page: 'mx-auto max-w-[1480px] px-7 pt-6 pb-8 text-[#0f172a] max-[800px]:px-4 max-[800px]:pt-[18px] max-[800px]:pb-6 [&_a:focus-visible]:outline-2 [&_a:focus-visible]:outline-offset-2 [&_a:focus-visible]:outline-[#574bc9] [&_button:focus-visible]:outline-2 [&_button:focus-visible]:outline-offset-2 [&_button:focus-visible]:outline-[#574bc9] [&_select:focus-visible]:outline-2 [&_select:focus-visible]:outline-offset-2 [&_select:focus-visible]:outline-[#574bc9]',
  heading:
    'mb-4 flex items-end justify-between gap-5 max-[800px]:items-start max-[560px]:mb-[17px] max-[560px]:flex-col max-[560px]:gap-[17px] [&_h1]:mt-0 [&_h1]:text-[clamp(22px,1.9vw,26px)] [&_h1]:leading-[1.2] [&_h1]:font-bold [&_h1]:tracking-[-0.03em] [&_h1]:text-[#0f172a] [&_p]:mt-1 [&_p]:text-[13px] [&_p]:leading-[1.5] [&_p]:text-[#475569]',
  headingCopy: 'min-w-0',
  headingActions:
    'flex shrink-0 items-center gap-2.5 max-[800px]:flex-col-reverse max-[800px]:items-stretch max-[800px]:gap-[7px] max-[560px]:w-full max-[560px]:flex-row max-[560px]:justify-between [&_.button]:inline-flex [&_.button]:min-h-[38px] [&_.button]:items-center [&_.button]:justify-center [&_.button]:gap-[7px] [&_.button]:rounded-[9px] [&_.button]:px-3.5 [&_.button]:py-2 [&_.button]:text-[13px] [&_.button]:font-[550] [&_.button]:transition-[background-color,border-color,color,box-shadow,transform] [&_.button]:duration-160 [&_.button-primary]:bg-[#574bc9] [&_.button-primary]:text-white [&_.button-primary]:shadow-[0_2px_6px_rgba(87,75,201,0.24)] [&_.button-primary:hover]:bg-[#483db8] [&_.button-primary:hover]:shadow-[0_4px_12px_rgba(87,75,201,0.3)] max-[560px]:[&_.button]:min-h-11 max-[560px]:[&_.button]:text-[13px]',
  refresh:
    'inline-flex min-h-[38px] items-center justify-center gap-[7px] rounded-[9px] border border-[#e2e8f0] bg-white px-3.5 py-2 text-[13px] font-[550] text-[#334155] shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-[background-color,border-color,color,box-shadow,transform] duration-160 hover:not-disabled:border-[#cbd5e1] hover:not-disabled:bg-[#f8fafc] hover:not-disabled:text-[#0f172a] max-[560px]:min-h-11 max-[560px]:text-[13px]',
  filterBar:
    'mb-[18px] flex flex-wrap items-center gap-x-4 gap-y-3 rounded-xl border border-[#e2e8f0] bg-white px-3 py-2 shadow-[0_1px_2px_rgba(15,23,42,0.04)]',
  periodFilter:
    'flex gap-0.5 rounded-lg border border-[#e2e8f0] bg-[#f1f5f9] p-[3px] max-[560px]:flex-1 [&_button]:min-h-8 [&_button]:min-w-[74px] [&_button]:rounded-md [&_button]:px-3 [&_button]:py-1.5 [&_button]:text-[13px] [&_button]:font-medium [&_button]:text-[#475569] [&_button:hover:not([aria-pressed="true"])]:text-[#0f172a] [&_button[aria-pressed="true"]]:bg-white [&_button[aria-pressed="true"]]:font-semibold [&_button[aria-pressed="true"]]:text-[#0f172a] [&_button[aria-pressed="true"]]:shadow-[0_1px_3px_rgba(15,23,42,0.08)] max-[560px]:[&_button]:min-h-9 max-[560px]:[&_button]:min-w-0 max-[560px]:[&_button]:flex-1',
  dateMeta: 'flex min-w-0 flex-wrap items-center gap-x-3.5 gap-y-2 max-[560px]:w-full',
  dateRange:
    'inline-flex items-center gap-[7px] rounded-[7px] border border-[#e2e8f0] bg-[#f8fafc] px-2.5 py-[5px] text-[12.5px] font-medium tabular-nums text-[#334155] [&>svg]:text-[#574bc9]',
  compareRange: 'text-[12.5px] tabular-nums text-[#64748b]',
  updated:
    'ml-auto inline-flex items-center gap-1.5 text-[12.5px] whitespace-nowrap tabular-nums text-[#64748b] max-[560px]:ml-0 [&_time]:ml-0 [&_time]:font-[550] [&_time]:text-[#334155]',
  refreshError: `${DASH.refreshError} !mb-4 !rounded-[10px] !text-[13px]`,
  metrics:
    'mb-5 grid grid-cols-3 gap-4 max-[1120px]:grid-cols-2 max-[1120px]:[&>:last-child:nth-child(odd)]:col-span-full max-[560px]:grid-cols-1',
  metric:
    'relative flex min-w-0 flex-col rounded-xl border border-[#e2e8f0] bg-white px-5 py-[18px] shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-[border-color,box-shadow] duration-160 hover:border-[#cbd5e1] hover:shadow-[0_6px_16px_rgba(15,23,42,0.06)] [&>p]:mt-1.5 [&>p]:mb-3.5 [&>p]:text-[12.5px] [&>p]:leading-[1.45] [&>p]:text-[#64748b] max-[560px]:[&>p]:mb-3',
  metricHeading:
    'flex min-h-9 items-center justify-between gap-3 [&>span:first-child]:text-[13px] [&>span:first-child]:leading-[1.4] [&>span:first-child]:font-semibold [&>span:first-child]:text-[#475569]',
  iconMetric:
    'inline-grid size-9 shrink-0 place-items-center rounded-[10px] border border-transparent max-[560px]:size-[34px]',
  iconWork:
    'inline-grid size-10 shrink-0 place-items-center rounded-[10px] border border-transparent max-[560px]:size-[34px]',
  metricValue:
    'mt-2.5 block text-[clamp(24px,2vw,30px)] leading-[1.2] font-bold tracking-[-0.03em] text-[#0f172a] tabular-nums [overflow-wrap:anywhere]',
  comparison:
    'mt-auto inline-flex flex-wrap items-center gap-2 text-[12.5px] text-[#64748b] [&>span:last-child]:ml-0 [&>span:last-child]:text-xs [&>span:last-child]:text-[#64748b]',
  comparisonBadge:
    'inline-flex items-center gap-1 rounded-full bg-[#f1f5f9] px-2 py-0.5 text-xs font-semibold leading-[1.4] tabular-nums text-[#475569]',
  comparisonBadgeUp: '!bg-[#ecfdf5] !text-[#047857]',
  comparisonBadgeDown: '!bg-[#fff1f2] !text-[#be123c]',
  workSection:
    'mb-5 [&>header]:mb-2.5 [&>header]:flex [&>header]:items-center [&>header]:justify-between [&>header]:gap-2.5 max-[560px]:[&>header]:flex-col max-[560px]:[&>header]:items-start max-[560px]:[&>header]:gap-1.5 [&_h2]:flex [&_h2]:items-center [&_h2]:gap-2 [&_h2]:text-sm [&_h2]:font-[650] [&_h2]:text-[#0f172a] [&_h2>svg]:text-[#574bc9]',
  workScope: 'rounded-full bg-[#f1f5f9] px-2.5 py-[3px] text-xs font-medium text-[#475569]',
  workGrid: 'grid grid-cols-3 gap-3.5 max-[1120px]:grid-cols-2 max-[560px]:grid-cols-1',
  workItem:
    'flex min-w-0 items-center gap-3.5 rounded-xl border border-[#e2e8f0] bg-white px-[18px] py-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-[border-color,box-shadow,transform,background-color] duration-160 hover:-translate-y-px hover:border-[#c7d2fe] hover:shadow-[0_6px_16px_rgba(15,23,42,0.06)] data-[active=true]:data-[tone=amber]:border-[#fde68a] data-[active=true]:data-[tone=red]:border-[#fecdd3] max-[1120px]:last:odd:col-span-full [&>div]:min-w-0 [&>div]:flex-1 [&>div>span]:block [&>div>span]:text-[13px] [&>div>span]:leading-[1.35] [&>div>span]:font-semibold [&>div>span]:text-[#334155] [&_strong]:mt-0.5 [&_strong]:block [&_strong]:text-2xl [&_strong]:leading-tight [&_strong]:font-bold [&_strong]:tabular-nums [&_strong]:text-[#0f172a] data-[active=false]:[&_strong]:text-[#334155] [&_small]:mt-0.5 [&_small]:block [&_small]:text-xs [&_small]:leading-[1.4] [&_small]:text-[#64748b] [&>svg]:shrink-0 [&>svg]:text-[#94a3b8] [&>svg]:transition-[transform,color] [&>svg]:duration-160 hover:[&>svg]:translate-x-0.5 hover:[&>svg]:-translate-y-0.5 hover:[&>svg]:text-[#574bc9]',
  mainGrid:
    'mb-[18px] grid grid-cols-[minmax(0,1.75fr)_minmax(300px,1fr)] items-start gap-4 max-[1000px]:grid-cols-[minmax(0,1.5fr)_minmax(240px,1fr)] max-[800px]:grid-cols-1 max-[560px]:mb-[14px] max-[560px]:gap-[14px]',
  ordersGrid:
    'mb-[18px] grid grid-cols-[minmax(0,2.2fr)_minmax(260px,1fr)] items-stretch gap-4 max-[800px]:grid-cols-1 max-[560px]:mb-[14px] max-[560px]:gap-[14px]',
  bottomGrid:
    'mb-[18px] grid grid-cols-3 items-start gap-4 has-[>:only-child]:grid-cols-1 has-[>:nth-child(2):last-child]:grid-cols-2 max-[1000px]:grid-cols-2 max-[560px]:mb-[14px] max-[560px]:grid-cols-1 max-[560px]:gap-[14px]',
  panel:
    'min-w-0 overflow-hidden rounded-xl border border-[#e2e8f0] bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]',
  panelHeading:
    'flex items-start justify-between gap-3.5 border-b border-[#f1f5f9] px-5 pt-[18px] pb-3.5 max-[560px]:flex-col max-[560px]:items-stretch [&>div]:min-w-0 [&_h2]:text-[15px] [&_h2]:leading-[1.35] [&_h2]:font-[650] [&_h2]:text-[#0f172a] [&_p]:mt-[3px] [&_p]:max-w-[460px] [&_p]:text-[12.5px] [&_p]:leading-[1.45] [&_p]:text-[#64748b]',
  segmented:
    'flex shrink-0 flex-nowrap gap-0.5 rounded-lg border border-[#e2e8f0] bg-[#f1f5f9] p-[3px] max-[560px]:self-start [&_button]:min-h-[30px] [&_button]:rounded-md [&_button]:px-[11px] [&_button]:py-[5px] [&_button]:text-[12.5px] [&_button]:font-medium [&_button]:whitespace-nowrap [&_button]:text-[#475569] [&_button[aria-pressed="true"]]:bg-white [&_button[aria-pressed="true"]]:font-semibold [&_button[aria-pressed="true"]]:text-[#0f172a] [&_button[aria-pressed="true"]]:shadow-[0_1px_3px_rgba(15,23,42,0.08)]',
  chartSummary:
    'flex items-center gap-2 px-5 pt-3 pb-1.5 text-[12.5px] font-medium text-[#475569] max-[560px]:px-4',
  chartKey: 'size-2 rounded-full bg-[#574bc9]',
  chartPeriod: 'ml-auto rounded-full bg-[#f1f5f9] px-2 py-0.5 text-xs text-[#64748b]',
  chartWrap:
    'px-[18px] pt-2 pb-0 pl-[9px] max-[560px]:px-[10px] max-[560px]:pl-[2px] [&_svg]:block [&_svg]:min-h-[170px] [&_svg]:w-full [&_svg]:overflow-visible min-[1600px]:[&_svg]:max-h-[330px] max-[800px]:[&_svg]:max-h-[280px] max-[560px]:[&_svg]:min-h-[150px]',
  chartLabel: 'fill-[#64748b] text-[11px]',
  chartControls:
    "mx-5 flex items-center gap-2.5 border-y border-[#f1f5f9] py-3 max-[560px]:mx-4 max-[560px]:flex-wrap max-[560px]:gap-[7px] [&>label]:flex [&>label]:items-center [&>label]:gap-1.5 [&>label]:text-[#475569] max-[560px]:[&>label>svg]:hidden [&_select]:min-h-8 [&_select]:max-w-[135px] [&_select]:rounded-[7px] [&_select]:border [&_select]:border-[#e2e8f0] [&_select]:bg-[#f8fafc] [&_select]:px-2.5 [&_select]:py-[5px] [&_select]:text-[12.5px] [&_select]:text-[#0f172a] [&>strong]:text-[13px] [&>strong]:font-[650] [&>strong]:tabular-nums [&>strong]:text-[#0f172a] [&>strong]:[overflow-wrap:anywhere] [&>button]:ml-auto [&>button]:flex [&>button]:min-h-[34px] [&>button]:items-center [&>button]:justify-center [&>button]:gap-[3px] [&>button]:rounded-md [&>button]:px-2 [&>button]:py-1 [&>button]:text-[12.5px] [&>button]:font-[550] [&>button]:whitespace-nowrap [&>button]:text-[#574bc9] [&>button:hover]:bg-[#eef2ff] [&>button[aria-expanded='true']>svg]:rotate-90",
  chartTable:
    'mt-[10px] max-h-[290px] [&_th[scope="row"]]:border-b [&_th[scope="row"]]:border-[#f4eef8] [&_th[scope="row"]]:bg-white [&_th[scope="row"]]:font-normal [&_thead_th]:sticky [&_thead_th]:top-0',
  panelNote: 'px-5 pt-2.5 pb-3.5 text-xs leading-[1.5] text-[#64748b] max-[560px]:px-4',
  empty:
    'flex min-h-[170px] flex-col items-center justify-center gap-2.5 px-5 py-7 text-center text-[#716b80] [&_p]:max-w-[340px] [&_p]:text-[13px] [&_p]:leading-[1.55] [&_p]:text-[#475569]',
  emptyIcon: 'inline-grid size-11 place-items-center rounded-xl bg-[#f1f5f9] text-[#64748b]',
  attentionPanel:
    '[&_.dashboard-empty-icon]:!bg-[#ecfdf5] [&_.dashboard-empty-icon]:!text-[#059669]',
  sectionIcon:
    'inline-grid size-8 place-items-center rounded-[9px] bg-[#eef2ff] p-0 text-[#574bc9]',
  attentionList:
    'm-0 max-h-[325px] list-none overflow-y-auto px-3.5 py-1.5 max-[800px]:max-h-[300px] [&_li+li]:border-t [&_li+li]:border-[#f1f5f9] [&_a]:flex [&_a]:items-center [&_a]:gap-2.5 [&_a]:rounded-lg [&_a]:px-2 [&_a]:py-2.5 [&_a:hover]:bg-[#f8fafc] [&_a>svg]:shrink-0 [&_a>svg]:text-[#716b80]',
  attentionIcon: 'grid size-8 shrink-0 place-items-center rounded-lg bg-[#f3effa] text-[#716b80]',
  attentionCopy:
    'block min-w-0 flex-1 [&>span]:flex [&>span]:flex-wrap [&>span]:items-center [&>span]:gap-1.5 [&_strong]:text-[13px] [&_strong]:font-semibold [&_strong]:text-[#0f172a] [&_strong]:[overflow-wrap:anywhere] [&_small]:mt-1 [&_small]:block [&_small]:truncate [&_small]:text-xs [&_small]:leading-[1.7] [&_small]:text-[#64748b] max-[560px]:[&_small]:overflow-visible max-[560px]:[&_small]:whitespace-normal',
  reason:
    'rounded-full bg-[#f5effc] px-[7px] py-0.5 text-[11.5px] font-semibold whitespace-nowrap text-[#716b80]',
  attentionFooter:
    'm-0 flex items-center gap-1.5 border-t border-[#f1f5f9] bg-[#f8fafc] px-5 py-3 text-[12.5px] font-medium text-[#475569]',
  textLink:
    'inline-flex min-h-8 items-center gap-[5px] rounded-[7px] px-2 py-1 text-[12.5px] font-semibold whitespace-nowrap text-[#574bc9] hover:bg-[#eef2ff]',
  tableScroll:
    'overflow-x-auto [&_table]:w-full [&_table]:border-collapse [&_table]:text-left [&_th]:border-b [&_th]:border-[#e2e8f0] [&_th]:bg-[#f8fafc] [&_th]:px-3.5 [&_th]:py-2.5 [&_th]:text-xs [&_th]:font-semibold [&_th]:whitespace-nowrap [&_th]:text-[#475569] [&_td]:border-t [&_td]:border-[#f1f5f9] [&_td]:px-3.5 [&_td]:py-3 [&_td]:text-[13px] [&_td]:leading-[1.6] [&_td]:tabular-nums [&_td]:text-[#334155] [&_th:first-child]:pl-[22px] [&_td:first-child]:pl-[22px] [&_th:last-child]:pr-[22px] [&_th:last-child]:text-right [&_td:last-child]:pr-[22px] [&_td:last-child]:text-right [&_tbody_tr:hover_td]:bg-[#f8fafc] [&_.ops-badge]:px-1.5 [&_.ops-badge]:py-1 [&_.ops-badge]:text-[11px] [&_.ops-badge]:whitespace-nowrap',
  orderNumber:
    'flex items-center gap-[5px] text-[13px] font-[650] whitespace-nowrap text-[#0f172a] hover:text-[#7d57a3] hover:underline',
  orderCustomer: 'mt-[3px] block text-xs text-[#64748b] hover:text-[#7d57a3] hover:underline',
  orderTotal: 'font-[650] whitespace-nowrap text-[#0f172a]',
  statusTotal:
    'mx-5 mt-3.5 mb-2.5 flex items-baseline gap-[7px] [&>strong]:text-[26px] [&>strong]:font-bold [&>strong]:tracking-[-0.7px] [&>strong]:tabular-nums [&>strong]:text-[#0f172a] [&>span]:text-[13px] [&>span]:text-[#334155]',
  statusStack:
    'mx-[22px] mb-[15px] flex h-[10px] gap-[3px] overflow-hidden rounded-[6px] bg-[#f6f1f9] max-[1000px]:mx-4 max-[800px]:mx-[22px] [&>span]:min-w-[3px]',
  statusList:
    'm-0 list-none px-[22px] pt-0 pb-[19px] max-[1000px]:px-4 max-[800px]:grid max-[800px]:grid-cols-2 max-[800px]:gap-x-7 max-[800px]:px-[22px] max-[560px]:gap-x-[18px] [&_li]:mt-3 [&_li]:flex [&_li]:items-center [&_li]:justify-between [&_li]:gap-2.5 [&_li]:text-[13px] [&_li]:text-[#334155] [&_li>span]:flex [&_li>span]:items-center [&_li>span]:gap-2 [&_li_i]:size-[6px] [&_li_i]:rounded-[2px] [&_strong]:text-[13px] [&_strong]:font-[550] [&_strong]:text-[#334155]',
  productList:
    'm-0 list-none px-[22px] pt-0 pb-[22px] [&_li]:flex [&_li]:items-start [&_li]:gap-[13px] [&_li]:border-b [&_li]:border-[#f4edf8] [&_li]:py-[14px] [&_li:first-child]:pt-[1px] [&_li:last-child]:border-b-0 [&_li:last-child]:pb-0 [&_li>div]:min-w-0 [&_li>div]:flex-1 [&_strong]:block [&_strong]:text-[12px] [&_strong]:leading-[1.6] [&_strong]:font-[550] [&_strong]:text-[#716b80] [&_strong]:[overflow-wrap:anywhere] [&_small]:mt-[3px] [&_small]:block [&_small]:text-[11px] [&_small]:text-[#716b80]',
  productRank:
    'mt-[2px] grid size-[25px] shrink-0 place-items-center rounded-[7px] border border-[#eee5f6] bg-[#fcf9fe] text-[11px] text-[#716b80]',
  progress:
    'mt-[9px] h-1 overflow-hidden rounded-[4px] bg-[#f5eff9] [&>span]:block [&>span]:h-full [&>span]:rounded-[inherit] [&>span]:bg-[#bfa4d9] [&>span]:opacity-65',
  productAmount:
    'mt-[7px] flex items-center justify-between gap-[5px] text-[11px] text-[#716b80] [&_b]:font-medium [&_b]:text-[#716b80]',
  categoryPanel: 'mb-[18px]',
  categoryFilter:
    'inline-flex flex-wrap items-center gap-2 text-[12.5px] font-medium text-[#475569] [&_select]:min-h-[34px] [&_select]:rounded-lg [&_select]:border [&_select]:border-[#e2e8f0] [&_select]:bg-[#f8fafc] [&_select]:px-2.5 [&_select]:py-[5px] [&_select]:text-[12.5px] [&_select]:text-[#0f172a]',
  categoryError:
    'mx-5 mt-3 rounded-lg border border-[#fecdd3] bg-[#fff1f2] px-3 py-2.5 text-[12.5px] text-[#be123c]',
  categoryProducts: 'mt-1 block',
  stockCount:
    'flex items-center gap-1.5 rounded-[6px] bg-[#f0f7f2] px-[9px] py-[7px] text-[11px] whitespace-nowrap text-[#716b80] max-[560px]:p-[6px]',
  stockCountHasItems: '!bg-[#fcf7ed]',
  stockIndicator:
    'grid size-8 shrink-0 place-items-center rounded-[7px] bg-[#fcf6e9] text-[#716b80]',
  stockIndicatorEmpty: '!bg-[#fcf0f3]',
  stockGrid:
    'grid grid-cols-3 gap-3 px-5 pt-4 pb-[18px] max-[1200px]:grid-cols-2 max-[560px]:grid-cols-1 max-[560px]:gap-[9px] max-[560px]:px-4 max-[560px]:pb-4 [&_article]:flex [&_article]:min-w-0 [&_article]:items-center [&_article]:gap-[9px] [&_article]:rounded-[10px] [&_article]:border [&_article]:border-[#e2e8f0] [&_article]:bg-[#f8fafc] [&_article]:px-3.5 [&_article]:py-3 [&_article>div]:min-w-0 [&_article>div]:flex-1 [&_strong]:block [&_strong]:text-[13px] [&_strong]:leading-[1.7] [&_strong]:font-semibold [&_strong]:text-[#0f172a] [&_strong]:[overflow-wrap:anywhere] [&_small]:mt-[3px] [&_small]:block [&_small]:text-xs [&_small]:text-[#64748b]',
  stockValue:
    'rounded-full bg-[#eef2ff] px-2 py-[3px] text-xs font-semibold whitespace-nowrap text-[#4338ca]',
  stockValueEmpty: '!bg-[#fff1f2] !text-[#be123c]',
  stockClear:
    'flex items-center gap-2.5 px-5 pt-4 pb-[18px] text-[13px] leading-[1.8] text-[#047857] max-[560px]:items-start max-[560px]:px-4 [&>svg]:shrink-0',
  pageFooter:
    'mt-5 flex items-center justify-between gap-2.5 border-t border-[#e2e8f0] pt-3.5 text-[12.5px] leading-[1.8] text-[#64748b] max-[560px]:mt-[18px] max-[560px]:flex-col max-[560px]:items-start max-[560px]:gap-[5px] [&>span]:flex [&>span]:items-center [&>span]:gap-1.5 [&>span>span]:size-1 [&>span>span]:shrink-0 [&>span>span]:rounded-full [&>span>span]:bg-[#b5c7ba] [&>a]:flex [&>a]:min-h-8 [&>a]:items-center [&>a]:gap-1.5 [&>a]:text-[12.5px] [&>a]:font-semibold [&>a]:whitespace-nowrap [&>a]:text-[#574bc9]',
} as const
