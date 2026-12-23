export type ChannelBrand = 'messenger' | 'tiktok' | 'shopee' | 'lazada'
export type SummaryTone = 'violet' | 'green' | 'amber' | 'blue'

const BRAND_TONES: Record<ChannelBrand, string> = {
  messenger: 'border-[#dbeafe] bg-[#eff6ff] text-[#1877f2]',
  tiktok: 'border-[#e7e5ec] bg-[#f5f4f7] text-[#25232c]',
  shopee: 'border-[#fbe0d9] bg-[#fff3ef] text-[#df563c]',
  lazada: 'border-[#e9dfff] bg-[#f6f1ff] text-[#7651c9]',
}

const BRAND_SIZES: Record<'sm' | 'md' | 'lg', string> = {
  sm: 'size-8 rounded-[9px]',
  md: 'size-[38px] rounded-[10px]',
  lg: 'size-10 rounded-[10px]',
}

export const SUMMARY_TONES: Record<SummaryTone, string> = {
  violet: 'bg-[#f0edff] text-[#6554c0]',
  green: 'bg-[#e7f7ef] text-[#16835d]',
  amber: 'bg-[#fff5df] text-[#a3630b]',
  blue: 'bg-[#eaf4ff] text-[#2874bb]',
}

export const channelBrandClass = (channel: ChannelBrand, size: 'sm' | 'md' | 'lg' = 'lg') =>
  `inline-grid shrink-0 place-items-center border ${BRAND_SIZES[size]} ${BRAND_TONES[channel]}`

export const CH = {
  panel: 'grid min-w-0 gap-[18px]',
  summaryStrip: 'grid grid-cols-4 gap-3 max-[900px]:grid-cols-2',
  summaryItem:
    'flex min-w-0 items-center gap-[11px] rounded-xl border border-[#e8e7ef] bg-white px-4 py-3.5 shadow-[0_2px_6px_rgb(34_31_52/3%)]',
  summaryIcon: 'inline-grid size-9 shrink-0 place-items-center rounded-[10px]',
  summaryCopy:
    'grid min-w-0 gap-[3px] [&>small]:truncate [&>small]:text-[11px] [&>small]:text-[#777589] [&>strong]:text-[21px] [&>strong]:leading-none [&>strong]:font-bold [&>strong]:text-[#302f40]',
  filterToolbar: 'grid gap-3 rounded-xl border border-[#e8e7ef] bg-white p-3.5',
  filterSearchRow: 'flex min-w-0 items-center gap-2.5',
  search:
    'flex min-h-10 min-w-0 flex-1 items-center gap-[9px] rounded-lg border border-[#e5e4ec] bg-[#fcfcfe] px-3 text-[#858397] focus-within:border-[#9c8bdf] focus-within:shadow-[0_0_0_3px_rgb(111_91_196/10%)] [&_input]:w-full [&_input]:min-w-0 [&_input]:border-0 [&_input]:bg-transparent [&_input]:text-xs [&_input]:text-[#343247] [&_input]:outline-none',
  viewSwitcher: 'inline-flex shrink-0 rounded-lg border border-[#e7e6ed] bg-[#f7f6fa] p-[3px]',
  viewBtn:
    'grid h-[29px] w-[31px] cursor-pointer place-items-center rounded-md border-0 bg-transparent text-[#777589]',
  viewBtnActive:
    'grid h-[29px] w-[31px] cursor-pointer place-items-center rounded-md border-0 bg-white text-[#5949ad] shadow-[0_1px_3px_rgb(34_31_52/12%)]',
  filterOptionsRow:
    'flex min-w-0 items-center justify-between gap-3 max-[1100px]:flex-col max-[1100px]:items-start',
  filterPills: 'flex min-w-0 flex-1 flex-wrap gap-1.5 max-[1100px]:w-full',
  filterPill:
    'inline-flex min-h-[30px] cursor-pointer items-center gap-1.5 rounded-[7px] border border-transparent bg-[#f5f5f8] px-[9px] py-1 text-[11px] text-[#666579] hover:bg-[#efedf7] [&>span]:text-[10px] [&>span]:text-[#8d8a9b]',
  filterPillActive:
    'inline-flex min-h-[30px] cursor-pointer items-center gap-1.5 rounded-[7px] border border-[#d8d1f4] bg-[#f0edff] px-[9px] py-1 text-[11px] font-[650] text-[#5647a8] [&>span]:text-[10px] [&>span]:text-[#8d8a9b]',
  filterControls:
    'grid w-[min(390px,100%)] shrink-0 grid-cols-2 gap-2 max-[1100px]:w-full max-[480px]:grid-cols-1',
  filterControl:
    'flex min-w-0 items-center gap-1.5 rounded-lg border border-[#e7e6ed] bg-white px-2 text-[#777589]',
  dropdown: 'relative min-w-0 flex-1',
  dropdownTrigger:
    'flex min-h-9 w-full cursor-pointer items-center justify-between gap-2 border-0 bg-transparent p-0 text-left text-[11px] text-[#4a495c] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#8e7cda]',
  dropdownLabel: 'min-w-0 truncate',
  dropdownMenu:
    'absolute top-[calc(100%+7px)] right-0 z-30 w-[min(280px,calc(100vw-32px))] rounded-[10px] border border-[#e5e2ef] bg-white p-1.5 shadow-[0_12px_30px_rgb(34_31_52/16%)]',
  dropdownSearch:
    'mb-[5px] flex min-h-[34px] items-center gap-[7px] rounded-[7px] border border-[#e8e6ee] px-[9px] text-[#858397] [&_input]:w-full [&_input]:min-w-0 [&_input]:border-0 [&_input]:bg-transparent [&_input]:text-[10px] [&_input]:outline-none',
  dropdownOptions:
    'grid max-h-[260px] gap-0.5 overflow-auto [&>p]:m-0 [&>p]:px-[9px] [&>p]:py-3 [&>p]:text-center [&>p]:text-[10px] [&>p]:text-[#858397]',
  dropdownOption:
    'flex min-h-[35px] w-full cursor-pointer items-center gap-2 rounded-md border-0 bg-transparent px-[9px] py-1.5 text-left text-[10px] text-[#555367] hover:bg-[#f3f0ff] hover:text-[#5949ad] aria-selected:bg-[#f3f0ff] aria-selected:text-[#5949ad] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#8e7cda] [&>span]:min-w-0 [&>span]:flex-1 [&>span]:truncate',
  dropdownCount: 'text-[9px] text-[#858397]',
  tableWrap: 'min-w-0 overflow-auto rounded-[11px] border border-[#e7e6ed] bg-white',
  table:
    'w-full border-collapse text-left max-[760px]:min-w-[760px] [&_th]:h-[42px] [&_th]:border-b [&_th]:border-[#ecebf1] [&_th]:bg-[#fafafd] [&_th]:px-3 [&_th]:text-[10px] [&_th]:font-[650] [&_th]:whitespace-nowrap [&_th]:text-[#777589] [&_td]:h-[58px] [&_td]:border-b [&_td]:border-[#f0eff4] [&_td]:px-3 [&_td]:py-[7px] [&_td]:text-[11px] [&_td]:text-[#4d4b5e] [&_tbody_tr:last-child_td]:border-b-0 [&_tbody_tr:hover]:bg-[#fcfbff]',
  selectCell: 'w-[38px] pr-0 text-center [&_input]:size-[15px] [&_input]:accent-[#6555bd]',
  tableAccount: 'flex min-w-[150px] items-center gap-[9px]',
  tableAccountCopy:
    'grid min-w-0 gap-[3px] [&>strong]:max-w-[190px] [&>strong]:truncate [&>strong]:text-[11px] [&>strong]:font-[650] [&>strong]:text-[#363447] [&>small]:text-[9px] [&>small]:text-[#858397]',
  tableTags:
    'flex max-w-[220px] flex-wrap gap-1 [&>span]:max-w-[100px] [&>span]:truncate [&>span]:rounded-[5px] [&>span]:bg-[#f3f0ff] [&>span]:px-1.5 [&>span]:py-[3px] [&>span]:text-[9px] [&>span]:text-[#6654ad]',
  tableMore:
    'max-w-[100px] truncate rounded-[5px] bg-[#f0eff4]! px-1.5 py-[3px] text-[9px] text-[#646174]!',
  unassignedLabel: 'text-[10px] text-[#9693a2]',
  tablePeople: 'flex min-w-[150px] items-center',
  tableAvatar:
    'grid size-[25px] -mr-1.5 place-items-center rounded-full border-2 border-white bg-[#ece9fa] text-[9px] font-bold text-[#5848aa]',
  tableNames: 'ml-[11px] max-w-[150px] min-w-0 truncate text-[10px] text-[#555367]',
  tableAssignees:
    'grid gap-[3px] [&>small]:inline-flex [&>small]:items-center [&>small]:gap-1 [&>small]:text-[9px] [&>small]:text-[#858397]',
  tableStatus:
    'inline-flex items-center gap-[5px] rounded-full px-[7px] py-[5px] text-[9px] font-[650] whitespace-nowrap',
  tableStatusConfigured: 'bg-[#eef9f3] text-[#15734f]',
  tableStatusPending: 'bg-[#fff6e3] text-[#95600f]',
  tableAction:
    'inline-flex min-h-[30px] cursor-pointer items-center gap-[5px] rounded-md border border-[#e4e0f3] bg-white px-2 py-1 text-[9px] font-[650] whitespace-nowrap text-[#5e4eae] hover:bg-[#f6f3ff]',
  tableEmpty: 'm-0 p-[18px] text-center text-[11px] text-[#777589]',
  pagination: 'flex flex-wrap items-center justify-between gap-3 text-[10px] text-[#777589]',
  paginationGroup: 'inline-flex items-center gap-[5px]',
  paginationSelect:
    'h-[29px] min-w-[29px] rounded-md border border-[#e7e6ed] bg-white px-1 text-[10px] text-[#5d5a70]',
  paginationBtn:
    'grid h-[29px] min-w-[29px] cursor-pointer place-items-center rounded-md border border-[#e7e6ed] bg-white text-[10px] text-[#5d5a70] disabled:cursor-not-allowed disabled:opacity-45',
  paginationBtnActive:
    'grid h-[29px] min-w-[29px] cursor-pointer place-items-center rounded-md border border-[#d3caf2] bg-[#f2efff] text-[10px] text-[#5545a6]',
  grid: 'channel-distribution-grid grid grid-cols-[repeat(auto-fill,minmax(460px,1fr))] items-start gap-3.5 max-[620px]:grid-cols-1',
  card: 'grid min-w-0 gap-0 overflow-hidden rounded-xl border border-[#e6e5ed] bg-white shadow-[0_3px_10px_rgb(39_34_66/4%)] transition-[border-color,box-shadow,transform] duration-150 ease-in-out hover:-translate-y-px hover:border-[#d8d2ed] hover:shadow-[0_7px_18px_rgb(39_34_66/7%)] motion-reduce:transition-none',
  cardHeader:
    'flex min-w-0 items-center gap-[11px] border-b border-[#f0eff4] px-4 py-[15px] max-[620px]:flex-wrap',
  cardTitle:
    'grid min-w-0 flex-1 gap-1 [&>strong]:truncate [&>strong]:text-[13px] [&>strong]:font-[650] [&>strong]:text-[#333244] [&>small]:truncate [&>small]:text-[10px] [&>small]:text-[#858397]',
  statusPill:
    'inline-flex shrink-0 items-center gap-[5px] rounded-full border px-2 py-[5px] text-[10px] font-[650] whitespace-nowrap max-[620px]:ml-auto',
  statusConfigured: 'border-[#ccebdc] bg-[#eef9f3] text-[#15734f]',
  statusNeedsSetup: 'border-[#f2dfb6] bg-[#fff8e9] text-[#95600f]',
  statusPending: 'border-[#f1dfb8] bg-[#fff7e7] text-[#83550b]',
  cardSummaryBody:
    'grid grid-cols-2 gap-3 px-4 py-[13px] [&>div]:grid [&>div]:min-w-0 [&>div]:gap-1 [&_small]:text-[9px] [&_small]:text-[#858397] [&>div>span]:truncate [&>div>span]:text-[10px] [&>div>span]:text-[#4d4b5e]',
  cardFooter:
    'flex min-h-[58px] items-center justify-between gap-2.5 border-t border-[#f0eff4] bg-[#fcfcfe] px-4 py-2.5 max-[620px]:flex-col max-[620px]:items-start',
  draftState:
    'inline-flex min-w-0 items-center gap-1.5 text-[10px] whitespace-nowrap text-[#777589] [&>span:first-child]:size-[7px] [&>span:first-child]:rounded-full [&>span:first-child]:bg-[#51a980]',
  draftStateDirty:
    'inline-flex min-w-0 items-center gap-1.5 text-[10px] whitespace-nowrap text-[#986414] [&>span:first-child]:size-[7px] [&>span:first-child]:rounded-full [&>span:first-child]:bg-[#e1a33f]',
  inlineSuccess: 'ml-[5px] inline-flex items-center gap-1 font-[650] text-[#16835d]',
  btnPrimary:
    'inline-flex min-h-[34px] cursor-pointer items-center justify-center gap-1.5 rounded-[7px] border border-transparent bg-[#6254c6] px-[11px] py-1.5 text-[10px] font-[650] whitespace-nowrap text-white transition-[background,border-color,opacity] duration-120 hover:not-disabled:bg-[#5143b0] disabled:cursor-not-allowed disabled:opacity-50',
  btnSecondary:
    'inline-flex min-h-[34px] cursor-pointer items-center justify-center gap-1.5 rounded-[7px] border border-[#e4e2eb] bg-white px-[11px] py-1.5 text-[10px] font-[650] whitespace-nowrap text-[#666478] transition-[background,border-color,opacity] duration-120 hover:not-disabled:border-[#cbc6dc] hover:not-disabled:bg-[#f8f7fb] disabled:cursor-not-allowed disabled:opacity-50',
  errorBanner:
    'flex items-center justify-between gap-3 rounded-[9px] border border-[#f1c7c7] bg-[#fff5f5] px-[13px] py-[11px] text-xs text-[#9f3030] [&_button]:inline-flex [&_button]:min-h-[30px] [&_button]:cursor-pointer [&_button]:items-center [&_button]:justify-center [&_button]:gap-1.5 [&_button]:rounded-[7px] [&_button]:border [&_button]:border-[#edcaca] [&_button]:bg-white [&_button]:px-[11px] [&_button]:py-1.5 [&_button]:text-[10px] [&_button]:font-[650] [&_button]:whitespace-nowrap [&_button]:text-[#923131]',
  notice: 'm-0 text-xs text-[#147d52]',
  emptyState:
    'grid justify-items-center gap-2 rounded-xl border border-dashed border-[#dcd9e8] bg-white px-5 py-[42px] text-center [&>h3]:mt-1 [&>h3]:mb-0 [&>h3]:text-sm [&>h3]:text-[#373548] [&>p]:m-0 [&>p]:max-w-[420px] [&>p]:text-[11px] [&>p]:leading-[1.55] [&>p]:text-[#777589]',
  emptyIcon:
    'inline-grid size-11 shrink-0 place-items-center rounded-[10px] bg-[#f1effb] text-[#7564c5]',
  textBtn:
    'mt-1 cursor-pointer border-0 bg-transparent py-[3px] text-[11px] font-semibold text-[#6754bd]',
  skeletonCard:
    'grid min-h-[280px] content-start gap-[18px] rounded-xl border border-[#ecebf1] bg-white p-[18px] [&>span]:animate-pulse [&>span]:rounded-md [&>span]:bg-[#f1f0f5] motion-reduce:[&>span]:animate-none [&>span:nth-child(1)]:h-[42px] [&>span:nth-child(1)]:w-[58%] [&>span:nth-child(2)]:h-[66px] [&>span:nth-child(2)]:w-[90%] [&>span:nth-child(3)]:h-[84px] [&>span:nth-child(3)]:w-[76%]',
  inlineEmpty:
    'm-0 flex items-start gap-[7px] rounded-lg border border-dashed border-[#e4e2eb] bg-[#fafafd] px-[11px] py-2.5 text-[10px] leading-normal text-[#777589]',
  bulkBar:
    'flex items-center justify-between gap-2.5 rounded-[9px] border border-[#dcd5f5] bg-[#f8f6ff] px-3 py-2.5 [&>div]:inline-flex [&>div]:items-center [&>div]:gap-2',
  bulkCount: 'inline-flex items-center gap-2 text-[11px] font-[650] text-[#5647a8]',
  bulkBackdrop:
    'fixed inset-0 z-[1001] flex items-center justify-center bg-[rgb(25_23_38/42%)] p-4',
  bulkDialog:
    'flex max-h-[min(760px,92vh)] w-[min(560px,100%)] flex-col overflow-hidden rounded-xl bg-white shadow-[0_18px_55px_rgb(18_16_31/20%)] [&>header]:flex [&>header]:items-center [&>header]:justify-between [&>header]:gap-2.5 [&>header]:border-b [&>header]:border-[#ecebf1] [&>header]:px-[18px] [&>header]:py-3.5 [&_header_h2]:m-0 [&_header_h2]:text-sm [&_header_h2]:text-[#363447] [&_header_p]:mt-1 [&_header_p]:mb-0 [&_header_p]:text-[10px] [&_header_p]:text-[#858397] [&>footer]:flex [&>footer]:items-center [&>footer]:justify-end [&>footer]:gap-2.5 [&>footer]:border-t [&>footer]:border-[#ecebf1] [&>footer]:px-[18px] [&>footer]:py-3.5',
  closeBtn:
    'grid size-8 shrink-0 cursor-pointer place-items-center rounded-[7px] border border-[#e7e6ed] bg-white text-[#777589]',
  bulkContent:
    'grid gap-3 overflow-auto px-[18px] py-3.5 [&[hidden]]:hidden [&_fieldset]:m-0 [&_fieldset]:min-w-0 [&_fieldset]:rounded-lg [&_fieldset]:border [&_fieldset]:border-[#e9e7ef] [&_fieldset]:p-2.5 [&_legend]:px-[5px] [&_legend]:text-[10px] [&_legend]:font-[650] [&_legend]:text-[#555367]',
  bulkOptions:
    'mt-[7px] grid max-h-[130px] gap-1 overflow-auto [&>label]:flex [&>label]:items-center [&>label]:gap-[7px] [&>label]:p-1 [&>label]:text-[10px] [&>label]:text-[#555367] [&_input]:accent-[#6555bd] [&>p]:m-[5px] [&>p]:text-[10px] [&>p]:text-[#858397]',
  bulkStrategy:
    'flex flex-wrap gap-x-3 gap-y-1 [&>label]:flex [&>label]:items-center [&>label]:gap-[7px] [&>label]:p-1 [&>label]:text-[10px] [&>label]:text-[#555367] [&_input]:accent-[#6555bd]',
  bulkWarning:
    'm-4 overflow-auto rounded-lg bg-[#fff3e8] p-3 text-sm leading-normal text-[#8c3215] [&>div]:mt-2',
  drawerBackdrop: 'fixed inset-0 z-[1000] flex justify-end bg-[rgb(25_23_38/42%)]',
  drawer:
    'relative flex h-full w-[min(480px,100%)] flex-col overflow-hidden bg-white shadow-[-10px_0_35px_rgb(18_16_31/14%)]',
  drawerHeader:
    'flex min-h-[73px] items-center gap-[11px] border-b border-[#ecebf1] px-[18px] py-3',
  drawerContent: 'grid flex-1 content-start gap-5 overflow-auto p-[18px]',
  drawerSection: 'grid min-w-0 gap-[9px]',
  drawerSectionHeading:
    'flex items-center justify-between gap-2 [&>div]:grid [&>div]:gap-[3px] [&_h3]:m-0 [&_h3]:text-xs [&_h3]:text-[#403e52] [&_small]:text-[9px] [&_small]:text-[#858397] [&_button]:cursor-pointer [&_button]:border-0 [&_button]:bg-transparent [&_button]:py-1 [&_button]:text-[10px] [&_button]:font-[650] [&_button]:text-[#6251b5] [&_button:disabled]:cursor-not-allowed [&_button:disabled]:opacity-50',
  drawerSearch:
    'flex min-h-[34px] items-center gap-[7px] rounded-[7px] border border-[#e7e6ed] px-[9px] text-[#858397] [&_input]:w-full [&_input]:border-0 [&_input]:bg-transparent [&_input]:text-[10px] [&_input]:text-[#424054] [&_input]:outline-none',
  drawerChecklist: 'grid max-h-[280px] gap-1 overflow-y-auto p-0.5',
  drawerCategoryList: 'grid max-h-[200px] gap-1 overflow-y-auto p-0.5',
  drawerOption:
    'flex min-h-[34px] min-w-0 cursor-pointer items-center gap-2 rounded-[7px] border border-[#ecebf1] bg-white px-2 py-[5px] text-[10px] text-[#4e4c60] has-[input:checked]:border-[#d8d0f2] has-[input:checked]:bg-[#faf9ff] [&_input]:size-3.5 [&_input]:shrink-0 [&_input]:accent-[#6555bd]',
  drawerPerson:
    'flex min-h-[38px] min-w-0 cursor-pointer items-center gap-2 rounded-[7px] border border-[#ecebf1] bg-white px-2 py-[5px] text-[10px] text-[#4e4c60] has-[input:checked]:border-[#d8d0f2] has-[input:checked]:bg-[#faf9ff] [&_input]:size-3.5 [&_input]:shrink-0 [&_input]:accent-[#6555bd]',
  personAvatar:
    'inline-grid size-[25px] shrink-0 place-items-center rounded-[10px] bg-[#ece9fa] text-[9px] font-bold text-[#5e51a6]',
  drawerPersonName: 'min-w-0 flex-1 truncate',
  drawerLoad: 'text-[9px] whitespace-nowrap text-[#777589]',
  drawerNoResults: 'm-0 p-[11px] text-center text-[10px] text-[#858397]',
  drawerPending:
    'flex items-center justify-between rounded-[9px] border border-[#f1dfb8] bg-[#fff9ec] p-3 text-[11px] text-[#75500f] [&>strong]:text-lg',
  drawerFooter:
    'flex min-h-[68px] items-center justify-between gap-2.5 border-t border-[#ecebf1] bg-white px-[18px] py-3 max-[760px]:flex-col max-[760px]:items-start',
  drawerActions: 'flex gap-[7px] max-[760px]:w-full max-[760px]:justify-end',
  unsavedOverlay:
    'absolute inset-0 z-[2] grid place-items-center bg-[rgb(25_23_38/45%)] p-[18px] [&>div]:w-[min(360px,100%)] [&>div]:rounded-[11px] [&>div]:bg-white [&>div]:p-5 [&>div]:shadow-[0_12px_35px_rgb(18_16_31/16%)] [&_strong]:text-[13px] [&_strong]:text-[#3e3c50] [&_p]:text-[11px] [&_p]:text-[#777589] [&>div>div]:flex [&>div>div]:justify-end [&>div>div]:gap-[7px]',
} as const
