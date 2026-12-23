import { DASH } from '../../components/dashboardShellClasses'

export const RPT = {
  page: `${DASH.page} !max-w-[1900px]`,
  filterBar: `${DASH.filterBar} !gap-[14px] min-h-[39px] max-[700px]:flex-wrap max-[700px]:!gap-[10px]`,
  dateRange: 'text-[var(--secondary-text)] text-xs whitespace-nowrap',
  content: '[&_.dashboard-metrics]:mb-[17px]',
  sectionSwitch:
    "flex gap-[5px] w-fit max-w-full overflow-x-auto m-0 mb-[15px] p-1 border border-[#e8e4ef] rounded-[10px] bg-[#f7f6f9] [&_button]:min-h-10 [&_button]:shrink-0 [&_button]:px-[13px] [&_button]:border-0 [&_button]:rounded-[7px] [&_button]:bg-transparent [&_button]:text-[var(--secondary-text)] [&_button]:font-[inherit] [&_button]:text-xs [&_button]:font-bold [&_button]:cursor-pointer [&_button[aria-selected='true']]:bg-white [&_button[aria-selected='true']]:text-[#5e3faa] [&_button[aria-selected='true']]:shadow-[0_1px_4px_rgb(34_24_55_/_10%)]",
  ledger:
    'mt-3 [.accountant-workspace_&]:mt-0 p-[22px] border border-[#e8e4ef] rounded-2xl bg-white shadow-[0_8px_24px_rgb(34_24_55_/_4%)] max-[700px]:p-3.5',
  heading:
    'relative flex items-start justify-between gap-3.5 max-[700px]:flex-col [&_h1]:mt-1.5 [&_h1]:mb-[5px] [&_h1]:text-[#241d33] [&_h1]:text-[19px] [&_p]:max-w-[760px] [&_p]:m-0 [&_p]:text-[#746d7e] [&_p]:text-xs [&_p]:leading-[1.6]',
  eyebrow: 'text-[#7553c7] text-xs font-extrabold tracking-[0.1em]',
  actionsMenu:
    'relative shrink-0 max-[700px]:self-end [&>summary]:grid [&>summary]:w-[34px] [&>summary]:h-[34px] [&>summary]:place-items-center [&>summary]:border [&>summary]:border-[#e2ddeb] [&>summary]:rounded-[9px] [&>summary]:bg-white [&>summary]:text-[#5e526f] [&>summary]:cursor-pointer [&>summary]:list-none [&>summary::-webkit-details-marker]:hidden',
  entryMenu:
    'relative shrink-0 [&>summary]:grid [&>summary]:w-[34px] [&>summary]:h-[34px] [&>summary]:place-items-center [&>summary]:border [&>summary]:border-[#e2ddeb] [&>summary]:rounded-[9px] [&>summary]:bg-white [&>summary]:text-[#5e526f] [&>summary]:cursor-pointer [&>summary]:list-none [&>summary::-webkit-details-marker]:hidden [&>div]:absolute [&>div]:z-[4] [&>div]:top-[calc(100%+6px)] [&>div]:right-0 [&>div]:grid [&>div]:min-w-[154px] [&>div]:p-[5px] [&>div]:border [&>div]:border-[#e8e4ef] [&>div]:rounded-[10px] [&>div]:bg-white [&>div]:shadow-[0_8px_24px_rgb(34_24_55_/_14%)] [&>div_button]:flex [&>div_button]:min-h-[34px] [&>div_button]:items-center [&>div_button]:gap-2 [&>div_button]:px-[9px] [&>div_button]:border-0 [&>div_button]:rounded-md [&>div_button]:bg-transparent [&>div_button]:text-[#453b59] [&>div_button]:font-[inherit] [&>div_button]:text-xs [&>div_button]:text-left [&>div_button]:cursor-pointer [&>div_button:hover]:bg-[#f7f5fa]',
  actionsPopover:
    'absolute z-[4] top-[calc(100%+6px)] right-0 grid min-w-[154px] p-[5px] border border-[#e8e4ef] rounded-[10px] bg-white shadow-[0_8px_24px_rgb(34_24_55_/_14%)] [&_button]:flex [&_button]:min-h-[34px] [&_button]:items-center [&_button]:gap-2 [&_button]:px-[9px] [&_button]:border-0 [&_button]:rounded-md [&_button]:bg-transparent [&_button]:text-[#453b59] [&_button]:font-[inherit] [&_button]:text-xs [&_button]:text-left [&_button]:cursor-pointer [&_button:hover]:bg-[#f7f5fa] [&_button:disabled]:cursor-not-allowed [&_button:disabled]:opacity-55',
  secondaryButton:
    'inline-flex min-h-9 items-center justify-center gap-[7px] px-3 border border-[#e2ddeb] rounded-[9px] bg-white text-[#453b59] font-[inherit] text-xs font-[650] cursor-pointer disabled:cursor-not-allowed disabled:opacity-55',
  filters:
    'flex items-center justify-start flex-wrap gap-3.5 mt-[18px] mb-3.5 p-3 rounded-[10px] bg-[#f8f7fb] [&_label]:grid [&_label]:gap-[5px] [&_label]:text-[#6f687a] [&_label]:text-xs [&_label]:font-[650] [&_input]:min-h-[34px] [&_input]:box-border [&_input]:px-[9px] [&_input]:py-1.5 [&_input]:border [&_input]:border-[#ded9e8] [&_input]:rounded-[7px] [&_input]:bg-white [&_input]:text-[#2d263c] [&_input]:font-[inherit] [&_input]:text-xs [&>span]:ml-auto [&>span]:text-[#746d7e] [&>span]:text-xs max-[700px]:[&>span]:w-full max-[700px]:[&>span]:ml-0',
  viewSelect:
    'flex w-fit items-center gap-2 mt-3 text-[#746d7e] text-xs font-[650] [&_select]:min-h-[34px] [&_select]:py-[5px] [&_select]:pr-7 [&_select]:pl-[9px] [&_select]:border [&_select]:border-[#e2ddeb] [&_select]:rounded-lg [&_select]:bg-white [&_select]:text-[#453b59] [&_select]:font-[inherit] [&_select]:text-xs',
  tableWrap: 'overflow-auto',
  table:
    'w-full min-w-[760px] border-collapse text-xs [&_th]:py-2.5 [&_th]:px-[9px] [&_th]:border-b [&_th]:border-[#f0edf4] [&_th]:text-right [&_th]:whitespace-nowrap [&_td]:py-2.5 [&_td]:px-[9px] [&_td]:border-b [&_td]:border-[#f0edf4] [&_td]:text-right [&_td]:whitespace-nowrap [&_th:first-child]:text-left [&_td:first-child]:text-left [&_thead_th]:text-[#726b7d] [&_thead_th]:text-xs [&_thead_th]:font-[750] [&_tbody_td:first-child_strong]:block [&_tbody_td:first-child_strong]:text-[#43365f] [&_tbody_td:first-child_span]:block [&_tbody_td:first-child_span]:mt-[3px] [&_tbody_td:first-child_span]:text-[#817a8b] [&_tfoot_th]:border-t [&_tfoot_th]:border-[#e5e0eb] [&_tfoot_th]:text-[#44375c]',
  lineTable: 'min-w-[540px]!',
  journalList: 'grid gap-3 pt-3.5',
  loadMore: 'justify-self-center my-1 mx-auto',
  journal: 'overflow-hidden border border-[#ece8f2] rounded-[10px]',
  journalHeading:
    'relative flex items-center justify-between gap-3.5 py-3 px-3.5 bg-[#faf9fc] [&_strong]:block [&_strong]:text-[#44365f] [&_strong]:text-xs [&_span]:block [&_span]:mt-1 [&_span]:text-[#746d7e] [&_span]:text-xs',
  reversalForm:
    'grid grid-cols-[minmax(140px,220px)_minmax(220px,1fr)] items-end gap-3 p-3 border-t border-[#ece8f2] max-[700px]:grid-cols-1 [&_label]:grid [&_label]:gap-[5px] [&_label]:text-[#6f687a] [&_label]:text-xs [&_label]:font-[650] [&_input]:min-h-[34px] [&_input]:box-border [&_input]:px-[9px] [&_input]:py-1.5 [&_input]:border [&_input]:border-[#ded9e8] [&_input]:rounded-[7px] [&_input]:bg-white [&_input]:text-[#2d263c] [&_input]:font-[inherit] [&_input]:text-xs [&_button]:inline-flex [&_button]:min-h-9 [&_button]:items-center [&_button]:justify-center [&_button]:gap-[7px] [&_button]:px-3 [&_button]:border [&_button]:border-[#6848b2] [&_button]:rounded-[9px] [&_button]:bg-[#6848b2] [&_button]:text-white [&_button]:font-[inherit] [&_button]:text-xs [&_button]:font-[650] [&_button]:cursor-pointer [&_button:disabled]:cursor-not-allowed [&_button:disabled]:opacity-55',
  accountGrid:
    'grid grid-cols-[repeat(auto-fill,minmax(190px,1fr))] gap-2.5 pt-3.5 [&_article]:grid [&_article]:gap-[5px] [&_article]:p-[13px] [&_article]:border [&_article]:border-[#ece8f2] [&_article]:rounded-[10px] [&_strong]:text-[#5b4291] [&_strong]:text-xs [&_span]:text-[#393244] [&_span]:text-xs [&_span]:font-[650] [&_small]:text-[#817a8b] [&_small]:text-xs',
  empty: 'py-5 px-2.5 text-[#817a8b] text-center text-xs',
  alert: 'my-3 py-2.5 px-3 rounded-lg text-xs bg-[#fff1ef] text-[#a53d33]',
  notice: 'my-3 py-2.5 px-3 rounded-lg text-xs bg-[#eff9f3] text-[#26734a]',
  entryPanel:
    'mt-4 pt-3.5 border-t border-[#ece8f2] [&_summary]:flex [&_summary]:items-center [&_summary]:gap-[7px] [&_summary]:text-[#6548a2] [&_summary]:text-xs [&_summary]:font-bold [&_summary]:cursor-pointer [&_summary]:list-none [&_summary::-webkit-details-marker]:hidden [&_form]:grid [&_form]:gap-3.5 [&_form]:mt-3.5 [&_input]:min-h-[34px] [&_input]:box-border [&_input]:px-[9px] [&_input]:py-1.5 [&_input]:border [&_input]:border-[#ded9e8] [&_input]:rounded-[7px] [&_input]:bg-white [&_input]:text-[#2d263c] [&_input]:font-[inherit] [&_input]:text-xs [&_select]:min-h-[34px] [&_select]:box-border [&_select]:px-[9px] [&_select]:py-1.5 [&_select]:border [&_select]:border-[#ded9e8] [&_select]:rounded-[7px] [&_select]:bg-white [&_select]:text-[#2d263c] [&_select]:font-[inherit] [&_select]:text-xs',
  entryFields:
    'grid grid-cols-[minmax(140px,220px)_minmax(220px,1fr)] gap-3 max-[700px]:grid-cols-1 [&_label]:grid [&_label]:gap-[5px] [&_label]:text-[#6f687a] [&_label]:text-xs [&_label]:font-[650]',
  entryLines: 'grid gap-2.5',
  entryLine:
    'grid grid-cols-[minmax(180px,1.3fr)_repeat(2,minmax(110px,0.7fr))_minmax(170px,1fr)_auto] items-end gap-[9px] max-[700px]:grid-cols-[repeat(2,minmax(0,1fr))] max-[700px]:p-2.5 max-[700px]:border max-[700px]:border-[#ece8f2] max-[700px]:rounded-[9px] max-[700px]:[&_label:first-child]:col-span-full max-[700px]:[&_label:last-of-type]:col-span-full [&_label]:grid [&_label]:gap-[5px] [&_label]:text-[#6f687a] [&_label]:text-xs [&_label]:font-[650]',
  removeLine:
    'min-h-[34px] border-0 bg-transparent text-[#a24949] font-[inherit] text-xs cursor-pointer max-[700px]:justify-self-start',
  entryFooter:
    "flex items-center justify-end gap-3.5 [&_button]:inline-flex [&_button]:min-h-9 [&_button]:items-center [&_button]:justify-center [&_button]:gap-[7px] [&_button]:px-3 [&_button]:border [&_button]:border-[#e2ddeb] [&_button]:rounded-[9px] [&_button]:bg-white [&_button]:text-[#453b59] [&_button]:font-[inherit] [&_button]:text-xs [&_button]:font-[650] [&_button]:cursor-pointer [&_button:disabled]:cursor-not-allowed [&_button:disabled]:opacity-55 [&_button[type='submit']]:border-[#6848b2] [&_button[type='submit']]:bg-[#6848b2] [&_button[type='submit']]:text-white",
  disclaimer:
    'max-w-[760px] mt-4 mb-0 pt-3 border-t border-[#f0edf4] text-[#746d7e] text-xs leading-[1.6]',
} as const

export const ACC = {
  workspace:
    'accountant-workspace w-[min(100%,1500px)] mx-auto pt-[26px] px-[30px] pb-[42px] text-[#29233a] max-[800px]:pt-5 max-[800px]:px-4 max-[800px]:pb-8',
  header:
    'flex items-start justify-between gap-6 mb-[22px] max-[800px]:grid [&_h1]:mt-[7px] [&_h1]:mb-1.5 [&_h1]:text-[25px] [&_h1]:tracking-[-0.035em] [&_p]:max-w-[700px] [&_p]:m-0 [&_p]:text-[#746d7e] [&_p]:text-xs [&_p]:leading-[1.65]',
  eyebrow:
    'inline-flex items-center gap-[7px] text-[#6747ad] text-[10px] font-extrabold tracking-[0.1em]',
  controlNote:
    'flex min-w-[250px] items-center gap-2.5 py-3 px-3.5 border border-[#e8e1f3] rounded-xl bg-[linear-gradient(135deg,#fbfaff,#f5f1fb)] text-[#6546a7] max-[800px]:w-fit [&_span]:grid [&_span]:gap-[3px] [&_strong]:text-[#382d4d] [&_strong]:text-[11px] [&_small]:text-[#746d7e] [&_small]:text-[10px]',
  metrics:
    'grid grid-cols-[repeat(3,minmax(0,1fr))] gap-3 m-0 max-[560px]:grid-cols-1 max-[560px]:gap-2 [&_article]:grid [&_article]:gap-[7px] [&_article]:min-w-0 [&_article]:py-[15px] [&_article]:px-[17px] [&_article]:border [&_article]:border-[#ebe7f0] [&_article]:rounded-[13px] [&_article]:bg-white [&_article]:shadow-[0_5px_16px_rgb(34_24_55_/_3%)] max-[560px]:[&_article]:grid-cols-[1fr_auto] max-[560px]:[&_article]:items-center max-[560px]:[&_article]:py-[11px] max-[560px]:[&_article]:px-[13px] [&_article>span]:flex [&_article>span]:items-center [&_article>span]:gap-[7px] [&_article>span]:text-[#716b80] [&_article>span]:text-[11px] [&_article>span]:font-[650] max-[560px]:[&_article>span]:col-start-1 [&_article>span_svg]:text-[#7251b8] [&_article>strong]:overflow-hidden [&_article>strong]:text-[#29233a] [&_article>strong]:text-[clamp(18px,2vw,23px)] [&_article>strong]:tracking-[-0.035em] [&_article>strong]:text-ellipsis [&_article>strong]:whitespace-nowrap max-[560px]:[&_article>strong]:col-start-2 max-[560px]:[&_article>strong]:row-[1_/_span_2] max-[560px]:[&_article>strong]:text-[17px] [&_article>small]:text-[#8a8492] [&_article>small]:text-[10px] max-[560px]:[&_article>small]:col-start-1',
  taskLayout: 'grid grid-cols-[220px_minmax(0,1fr)] items-start gap-[18px] max-[800px]:grid-cols-1',
  menu: "grid content-start gap-1 p-2.5 border border-[#e8e4ef] rounded-[14px] bg-white shadow-[0_8px_24px_rgb(34_24_55_/_4%)] max-[800px]:flex max-[800px]:flex-wrap max-[800px]:items-center [&_button]:flex [&_button]:min-h-[38px] [&_button]:items-center [&_button]:gap-[9px] [&_button]:px-2.5 [&_button]:border-0 [&_button]:rounded-[9px] [&_button]:bg-transparent [&_button]:text-[#635b70] [&_button]:font-[inherit] [&_button]:text-[11px] [&_button]:font-semibold [&_button]:text-left [&_button]:cursor-pointer [&_button:hover]:bg-[#f7f5fa] [&_button:hover]:text-[#53358f] [&_button[aria-current='page']]:bg-[#f0ebf8] [&_button[aria-current='page']]:text-[#53358f] [&_button[aria-current='page']]:font-[750] [&_button>svg]:flex-none [&_button>svg]:text-[#7658b4]",
  menuLabel:
    'pt-2 px-[9px] pb-[5px] text-[#948d9b] text-[9px] font-extrabold tracking-[0.1em] not-first:mt-2 not-first:border-t not-first:border-[#f0edf3] not-first:pt-[13px] max-[800px]:not-first:mt-0 max-[800px]:not-first:border-t-0 max-[800px]:not-first:pt-2',
  menuCount:
    'inline-grid min-w-[18px] h-[18px] ml-auto place-items-center px-1 rounded-[9px] bg-[#eee9f7] text-[#6042a2] text-[10px]',
  taskContent: 'min-w-0',
  overview:
    'p-[19px] border border-[#e8e4ef] rounded-[15px] bg-white shadow-[0_8px_24px_rgb(34_24_55_/_4%)] max-[560px]:p-[13px]',
  shortcuts:
    'grid grid-cols-[repeat(2,minmax(0,1fr))] gap-2.5 mt-3.5 max-[560px]:grid-cols-1 [&_button]:flex [&_button]:min-h-16 [&_button]:items-center [&_button]:gap-[11px] [&_button]:p-3 [&_button]:border [&_button]:border-[#ece8f1] [&_button]:rounded-[10px] [&_button]:bg-white [&_button]:text-[#6546a7] [&_button]:text-left [&_button]:cursor-pointer [&_button:hover]:border-[#d7cbea] [&_button:hover]:bg-[#fbfaff] [&_button>span]:grid [&_button>span]:gap-1 [&_strong]:text-[#40374f] [&_strong]:text-[11px] [&_small]:text-[#898291] [&_small]:text-[10px]',
  message:
    'flex items-center gap-[9px] m-0 mb-[13px] py-[11px] px-[13px] border rounded-[10px] text-xs [&_button]:ml-auto [&_button]:border-0 [&_button]:bg-transparent [&_button]:text-inherit [&_button]:font-[inherit] [&_button]:font-bold [&_button]:cursor-pointer',
  messageError: 'border-[#f0caca] bg-[#fff8f8] text-[#a23232]',
  messageSuccess: 'border-[#cce8d7] bg-[#f5fcf7] text-[#267242]',
  approvals:
    'p-[19px] border border-[#e8e4ef] rounded-[15px] bg-white shadow-[0_8px_24px_rgb(34_24_55_/_4%)] max-[560px]:p-[13px]',
  sectionHeading:
    'flex items-start justify-between gap-[15px] mb-3.5 [&_h2]:m-0 [&_h2]:mb-1 [&_h2]:text-[#30283e] [&_h2]:text-[15px] [&_p]:m-0 [&_p]:text-[#817a8a] [&_p]:text-[11px] [&_p]:leading-[1.5]',
  receiptWarning:
    'flex items-start gap-2.5 mb-[15px] py-3 px-[13px] border border-[#f0d7a8] rounded-[10px] bg-[#fffaf0] text-[#88550d] text-[11px] [&>svg]:flex-none [&>svg]:mt-px [&_strong]:text-[#70430a] [&_p]:my-1 [&_p]:text-[#775a31] [&_p]:leading-[1.55] [&_ul]:flex [&_ul]:flex-wrap [&_ul]:gap-y-1 [&_ul]:gap-x-4 [&_ul]:mt-1.5 [&_ul]:mb-0 [&_ul]:pl-[17px] [&_ul]:text-[#70430a]',
  orderList: 'grid gap-2.5',
  orderCard:
    'flex items-start justify-between gap-5 p-[15px] border border-[#ece8f1] rounded-xl bg-white max-[560px]:grid max-[560px]:gap-3',
  orderMain: 'flex-1 min-w-0',
  orderTitle:
    'flex items-center justify-between gap-3.5 mb-3 max-[560px]:items-start [&>div]:flex [&>div]:items-center [&>div]:gap-[9px] max-[560px]:[&>div]:items-start max-[560px]:[&>div]:flex-col [&>strong]:text-[#53358f] [&>strong]:text-sm [&>strong]:whitespace-nowrap',
  orderNumber: 'text-[#30283e] text-[13px] font-extrabold',
  pendingTag: 'py-1 px-[7px] rounded-md bg-[#fff4e5] text-[#9b5b0c] text-[9px] font-[750]',
  orderMeta:
    'grid grid-cols-[repeat(4,minmax(100px,1fr))] gap-3 max-[800px]:grid-cols-[repeat(2,minmax(0,1fr))] [&>span]:grid [&>span]:gap-1 [&>span]:[overflow-wrap:anywhere] [&>span]:text-[#41394e] [&>span]:text-[11px] [&>span]:font-[650] [&_small]:text-[#898291] [&_small]:text-[9px] [&_small]:font-medium',
  orderReference: 'mt-[9px] mb-0 text-[#746d7e] text-[10px]',
  orderNote: 'mt-[9px] mb-0 text-[#4b4357] text-[10px]',
  orderDetails:
    'mt-3 border-t border-[#f0edf3] text-[#655b73] text-[10px] [&_summary]:w-fit [&_summary]:pt-2.5 [&_summary]:text-[#6042a2] [&_summary]:font-bold [&_summary]:cursor-pointer',
  lineList:
    'grid mt-[7px] border border-[#eeeaf3] rounded-lg [&>div]:flex [&>div]:justify-between [&>div]:gap-3 [&>div]:py-[9px] [&>div]:px-[11px] [&>div+div]:border-t [&>div+div]:border-[#f0edf3] [&>div>span]:grid [&>div>span]:gap-[3px] [&>div>span:last-child]:text-right [&_small]:text-[#898291] [&_small]:text-[9px] [&_strong]:text-[#40374f] [&_strong]:text-[10px]',
  createdBy: 'inline-block mt-[7px] text-[#898291] text-[9px]',
  approveButton:
    'inline-flex min-h-9 shrink-0 items-center justify-center gap-[7px] px-3 border-0 rounded-[9px] bg-[#6747ad] text-white font-[inherit] text-[11px] font-bold cursor-pointer disabled:cursor-wait disabled:opacity-65 max-[560px]:w-full',
  empty:
    'grid min-h-[150px] justify-items-center content-center gap-[7px] text-[#847c8d] text-[11px] text-center [&_svg]:text-[#7759b7] [&_strong]:text-[#40374f] [&_strong]:text-xs',
} as const
