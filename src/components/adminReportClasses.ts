import { DASH } from './dashboardShellClasses'

export const ADM = {
  page: `${DASH.page} [&_.dashboard-metrics]:!grid-cols-5 [&_.dashboard-metrics]:!gap-3 max-[1100px]:[&_.dashboard-metrics]:!grid-cols-3 max-[760px]:[&_.dashboard-metrics]:!grid-cols-2 max-[420px]:[&_.dashboard-metrics]:!grid-cols-1`,
  filterBar: `${DASH.filterBar} !mb-4 flex-wrap !gap-x-3 !gap-y-[10px]`,
  periodFilter:
    "flex gap-[3px] rounded-[10px] border border-[#e7e5ef] bg-[#f4f3f8] p-1 max-[560px]:flex-1 [&_button]:min-h-[36px] [&_button]:min-w-[76px] [&_button]:rounded-[7px] [&_button]:px-3 [&_button]:py-[7px] [&_button]:text-[12px] [&_button]:text-ink-secondary [&_button]:transition-[background-color,color,box-shadow] [&_button]:duration-140 [&_button[aria-pressed='true']]:bg-white [&_button[aria-pressed='true']]:font-[650] [&_button[aria-pressed='true']]:text-[#6653ae] [&_button[aria-pressed='true']]:shadow-[0_1px_3px_rgb(52_45_80/12%)] max-[560px]:[&_button]:min-w-0 max-[560px]:[&_button]:flex-1",
  updated:
    'ml-auto inline-flex items-center gap-[5px] text-[12px] whitespace-nowrap text-ink-secondary [&_time]:text-ink-secondary max-[800px]:ml-0 max-[420px]:ml-0 max-[420px]:w-full',
  customRange:
    'inline-flex min-h-[46px] items-center gap-[9px] py-[5px] pr-[7px] pl-3 border border-[#e5e3ed] rounded-[10px] bg-white text-[#777286] shadow-[0_1px_2px_rgb(42_38_61/3%)] transition-[border-color,box-shadow] duration-140 focus-within:border-[#a99bd4] focus-within:shadow-[0_0_0_3px_rgb(119_91_169/12%)] [&>svg]:flex-none [&>svg]:text-[#77708d] [&_input]:w-[138px] [&_input]:min-w-0 [&_input]:min-h-[32px] [&_input]:border-0 [&_input]:bg-transparent [&_input]:text-[#555164] [&_input]:font-[inherit] [&_input]:text-[12px] [&_input:focus]:outline-none [&_button]:min-h-[34px] [&_button]:px-3 [&_button]:py-[7px] [&_button]:border-0 [&_button]:rounded-[7px] [&_button]:bg-[#6860b3] [&_button]:text-white [&_button]:text-[11px] [&_button]:font-[650] [&_button]:transition-[background-color,box-shadow] [&_button]:duration-140 [&_button:hover:not(:disabled)]:bg-[#59509f] [&_button:hover:not(:disabled)]:shadow-[0_2px_6px_rgb(76_65_139/20%)] [&_button:disabled]:bg-[#f0eff4] [&_button:disabled]:text-[#aaa7b3] [&_button:disabled]:cursor-not-allowed max-[420px]:w-full max-[420px]:gap-[6px] max-[420px]:[&_input]:w-auto max-[420px]:[&_input]:flex-1 max-[420px]:[&_input]:text-[11px] max-[420px]:[&_button]:px-[10px]',
  kpiCard: `${DASH.metric} block text-inherit no-underline transition-[border-color,box-shadow,transform] duration-160 hover:!border-[#d7d1ea] hover:shadow-[0_8px_18px_rgb(70_64_93/7%)]`,
  kpiFooter: 'mt-[10px] flex min-h-6 items-end justify-between gap-2 text-[#746b91]',
  kpiComparison: 'min-w-0 text-[12px] font-semibold [overflow-wrap:anywhere]',
  sparkline: 'h-6 w-16 flex-none overflow-visible text-[#7764c5]',
  departments: 'mt-5 grid grid-cols-5 gap-[15px] max-[1100px]:grid-cols-2 max-[760px]:grid-cols-1',
  departmentCard:
    'min-w-0 rounded-[11px] border border-[#e7e7f0] bg-white p-[18px] text-inherit no-underline shadow-[0_2px_6px_#34354402] transition-[border-color,box-shadow,transform] duration-160 hover:border-[#d7d1ea] hover:shadow-[0_8px_18px_rgb(70_64_93/7%)] [&>header]:flex [&>header]:items-center [&>header]:gap-[11px] [&>header>div]:min-w-0 [&>header>div]:flex-1 [&_h2]:text-[13px] [&_h2]:font-[650] [&_h2]:text-[#464354] [&_header_p]:mt-1 [&_header_p]:text-[10px] [&_header_p]:leading-[1.5] [&_header_p]:text-[#8a8797] [&_dl]:mt-[18px] [&_dl]:mb-[14px] [&_dl]:grid [&_dl]:gap-[10px] [&_dl>div]:flex [&_dl>div]:items-baseline [&_dl>div]:justify-between [&_dl>div]:gap-3 [&_dt]:text-[11px] [&_dt]:text-[#716b80] [&_dd]:text-right [&_dd]:text-[12px] [&_dd]:font-[650] [&_dd]:text-[#464354]',
  healthPill: 'flex-none rounded-full px-2 py-[5px] text-[9px] font-[650] whitespace-nowrap',
  healthAllClear: 'bg-[#edf7f1] text-[#44785b]',
  healthFollowUp: 'bg-[#fcf3e7] text-[#9c6631]',
  statusList:
    'mb-3 flex flex-wrap gap-[6px] [&_span]:inline-flex [&_span]:items-center [&_span]:gap-[6px] [&_span]:rounded-full [&_span]:bg-[#f5f4f8] [&_span]:px-2 [&_span]:py-[5px] [&_span]:text-[10px] [&_span]:text-[#716b80] [&_strong]:text-[#554c69]',
  lowerGrid:
    'mt-[15px] grid grid-cols-[minmax(0,1.1fr)_minmax(320px,0.9fr)] gap-[15px] max-[760px]:grid-cols-1 max-[760px]:gap-3',
  reportGrid: 'mt-[15px] grid grid-cols-2 gap-[15px] max-[760px]:grid-cols-1 max-[760px]:gap-3',
  reportPanel:
    'min-w-0 overflow-hidden rounded-[11px] border border-[#e7e7f0] bg-white shadow-[0_2px_6px_#34354402] [&>header]:px-[18px] [&>header]:pt-4 [&>header]:pb-3 [&_h2]:text-[13px] [&_h2]:font-[650] [&_h2]:text-[#464354] [&_header_p]:mt-1 [&_header_p]:text-[10px] [&_header_p]:leading-[1.5] [&_header_p]:text-[#8a8797]',
  reportFull: 'mt-[15px]',
  tableWrap: 'overflow-x-auto',
  tableScroll: 'max-h-[520px] overflow-auto',
  reportTable:
    'w-full border-collapse text-left [&_th]:border-t [&_th]:border-[#f0eff4] [&_th]:px-3 [&_th]:py-[10px] [&_th]:text-[10px] [&_th]:text-[#716b80] [&_th]:whitespace-nowrap max-[760px]:[&_th]:px-2 max-[760px]:[&_th]:py-[9px] [&_td]:border-t [&_td]:border-[#f0eff4] [&_td]:px-3 [&_td]:py-[10px] [&_td]:text-[10px] [&_td]:text-[#716b80] [&_td]:whitespace-nowrap max-[760px]:[&_td]:px-2 max-[760px]:[&_td]:py-[9px] [&_th:first-child]:pl-[18px] [&_td:first-child]:pl-[18px] max-[760px]:[&_th:first-child]:pl-3 max-[760px]:[&_td:first-child]:pl-3 [&_thead_th]:font-[550] [&_thead_th]:text-[#8a8797] [&_tbody_th]:font-semibold [&_tbody_th]:text-[#464354] [&_small]:mt-[3px] [&_small]:block [&_small]:text-[9px] [&_small]:font-normal [&_small]:text-[#8a8797]',
  lineItem: 'block min-w-[150px] whitespace-nowrap [&_small]:ml-1 [&_small]:!inline',
  description:
    'min-w-[260px] max-w-[420px] !whitespace-normal leading-[1.5] [&_small]:whitespace-normal',
  overdueCell: '!text-[#a64b51] font-[650] [&_small]:!text-[#a64b51]',
  attentionList: 'max-h-[360px] list-none overflow-y-auto',
  attentionItem:
    'grid grid-cols-[auto_minmax(0,1fr)_auto] items-baseline gap-x-2 gap-y-[3px] border-t border-[#f0eff4] px-4 py-[10px] [&>span]:text-[9px] [&>span]:font-[650] [&>span]:text-[#8a6c38] [&_strong]:truncate [&_strong]:text-[10px] [&_strong]:text-[#464354] [&_small]:col-[2/-1] [&_small]:text-[9px] [&_small]:text-[#8a8797] [&_time]:col-[2/-1] [&_time]:text-[9px] [&_time]:text-[#8a8797]',
  emptyAttention: 'px-4 py-5 text-[11px] text-[#8a8797]',
  timeline:
    'm-0 list-none px-[18px] pt-[2px] pb-[14px] [&_li+li]:border-t [&_li+li]:border-[#f0eff4] [&_a]:grid [&_a]:grid-cols-[8px_minmax(0,1fr)] [&_a]:items-start [&_a]:gap-[10px] [&_a]:py-[10px] [&_a]:text-inherit [&_a]:no-underline [&_a:hover_strong]:text-[#6654b4] [&_strong]:block [&_strong]:text-[10px] [&_strong]:leading-[1.45] [&_strong]:text-[#464354] [&_time]:mt-[3px] [&_time]:block [&_time]:text-[9px] [&_time]:text-[#8a8797]',
  timelineDot: 'mt-[5px] h-[7px] w-[7px] rounded-full bg-[#7767c8] shadow-[0_0_0_3px_#f0edfb]',
  trendScroll: 'overflow-x-auto px-[18px] pt-2 pb-1',
  salesTrend:
    'flex h-[132px] min-w-max items-end gap-[5px] border-b border-[#e8e7ef] px-[2px] pt-2',
  salesTrendDay:
    'flex h-full flex-[0_0_30px] flex-col items-center justify-end gap-[5px] text-[8px] text-[#888499] [&_time]:text-[8px] [&_time]:whitespace-nowrap',
  salesTrendValue: 'min-h-[10px] text-[8px] text-[#706696]',
  salesTrendBar:
    'w-[15px] min-h-[2px] rounded-t-[4px] bg-[linear-gradient(180deg,#9b88d7,#6956c6)]',
  readonlyNote:
    'mt-4 mx-[2px] mb-0 flex items-center gap-[7px] text-[10px] leading-[1.6] text-[#8a8797] [&_svg]:flex-none [&_svg]:text-[#775ba9]',
  accountSummary:
    'grid grid-cols-4 gap-3 px-[18px] pt-4 max-[1100px]:grid-cols-2 max-[760px]:gap-2 max-[760px]:px-3 max-[760px]:pt-3 [&_article]:grid [&_article]:min-w-0 [&_article]:gap-[6px] [&_article]:rounded-[9px] [&_article]:border [&_article]:border-[#eeedf4] [&_article]:bg-[#fcfbfe] [&_article]:px-[15px] [&_article]:py-[13px] max-[760px]:[&_article]:p-[11px] [&_article>span]:text-[10px] [&_article>span]:text-[#777487] [&_article>strong]:text-[22px] [&_article>strong]:leading-[1.15] [&_article>strong]:text-[#454256] [&_article>small]:text-[9px] [&_article>small]:text-[#9a97a6]',
  accountFilters:
    'grid grid-cols-[minmax(220px,1.6fr)_repeat(2,minmax(150px,0.7fr))] items-end gap-3 px-[18px] py-4 max-[760px]:grid-cols-1 max-[760px]:p-3 [&>label]:grid [&>label]:min-w-0 [&>label]:gap-[6px] [&>label]:text-[10px] [&>label]:font-semibold [&>label]:text-[#777487] [&_input]:min-h-[38px] [&_input]:w-full [&_input]:rounded-[7px] [&_input]:border [&_input]:border-[#e3e1eb] [&_input]:bg-white [&_input]:px-[10px] [&_input]:py-2 [&_input]:font-[inherit] [&_input]:text-[11px] [&_input]:text-[#464354] [&_select]:min-h-[38px] [&_select]:w-full [&_select]:rounded-[7px] [&_select]:border [&_select]:border-[#e3e1eb] [&_select]:bg-white [&_select]:px-[10px] [&_select]:py-2 [&_select]:font-[inherit] [&_select]:text-[11px] [&_select]:text-[#464354]',
  accountTable:
    'w-full min-w-[860px] border-collapse text-left text-[13px] tabular-nums [&_th]:bg-[#fbfbfe] [&_th]:px-[14px] [&_th]:py-[13px] [&_th]:text-[11px] [&_th]:font-semibold [&_th]:tracking-[0.3px] [&_th]:whitespace-nowrap [&_th]:text-(--secondary-text) max-[1200px]:[&_th]:px-2.5 [&_td]:border-t [&_td]:border-[#f0f1f6] [&_td]:px-[14px] [&_td]:py-[14px] [&_td]:align-middle [&_td]:leading-[1.55] max-[1200px]:[&_td]:px-2.5 [&_td_strong]:font-semibold [&_td_small]:mt-[3px] [&_td_small]:block [&_td_small]:text-xs [&_td_small]:text-(--secondary-text) [&_td:nth-child(2)]:min-w-[140px] [&_td:nth-child(2)]:max-w-[230px] [&_td:nth-child(2)_small]:leading-[1.45] [&_td:nth-child(2)_small]:whitespace-normal [&_td:nth-child(3)]:min-w-[100px] [&_td:nth-child(4)]:min-w-[145px] [&_td:nth-child(6)]:min-w-[130px]',
  accountActions:
    'flex flex-nowrap items-center gap-[7px] [&_.button]:inline-flex [&_.button]:!min-h-[34px] [&_.button]:items-center [&_.button]:gap-[5px] [&_.button]:!px-[9px] [&_.button]:whitespace-nowrap',
  accountMenu:
    'relative flex-none [&>summary]:grid [&>summary]:h-[34px] [&>summary]:w-[34px] [&>summary]:cursor-pointer [&>summary]:list-none [&>summary]:place-items-center [&>summary]:rounded-[8px] [&>summary]:border [&>summary]:border-[#e3e1eb] [&>summary]:bg-white [&>summary]:text-[#675b7b] [&>summary::-webkit-details-marker]:hidden',
  accountMenuPopover:
    'absolute top-[calc(100%+5px)] right-0 z-20 grid min-w-[165px] rounded-[9px] border border-[#e6e2ec] bg-white p-[5px] shadow-[0_8px_22px_rgb(34_24_55/16%)] [&_button]:flex [&_button]:min-h-[34px] [&_button]:cursor-pointer [&_button]:items-center [&_button]:gap-2 [&_button]:rounded-[6px] [&_button]:border-0 [&_button]:bg-transparent [&_button]:px-[9px] [&_button]:text-left [&_button]:font-[inherit] [&_button]:text-[11px] [&_button]:whitespace-nowrap [&_button]:text-[#514860] [&_button:hover]:bg-[#f6f4f9] [&_button:disabled]:cursor-not-allowed [&_button:disabled]:opacity-55',
  activityStatus:
    'inline-flex items-center gap-[7px] text-[10px] font-[650] whitespace-nowrap text-[#777487]',
  activityDot: 'h-2 w-2 rounded-full bg-[#a6a4b1]',
  activityOnline: '!text-[#287c58]',
  activityDotOnline: '!bg-[#31a873] shadow-[0_0_0_3px_#e1f4e9]',
  roleDescription: 'block text-[10px] leading-[1.6] text-[#7e7a8d]',
} as const
