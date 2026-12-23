export const TS = {
  manager: 'text-[#0f172a]',
  header:
    'flex items-center justify-between gap-2 pt-1 pb-0.5 max-[767px]:flex-col max-[767px]:items-start [&_h2]:m-0 [&_h2]:text-base [&_h2]:leading-[1.35] [&_h2]:font-bold [&_h2]:tracking-[-0.02em] [&_h2]:text-[#0f172a] [&_p]:mt-[3px] [&_p]:mb-0 [&_p]:max-w-[780px] [&_p]:text-[13px] [&_p]:leading-normal [&_p]:text-[#475569]',
  reload:
    'inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-[9px] border border-[#e2e8f0] bg-white px-3 text-[12.5px] font-[550] text-[#334155] shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-[color,border-color,background-color] duration-160 hover:not-disabled:border-[#cbd5e1] hover:not-disabled:bg-[#f8fafc] hover:not-disabled:text-[#0f172a] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#574bc9]',
  kpis: 'grid grid-cols-[repeat(3,minmax(0,1fr))_minmax(230px,1.25fr)] overflow-hidden rounded-xl border border-[#e2e8f0] bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] max-[960px]:grid-cols-3 max-[520px]:grid-cols-1',
  kpiCell:
    'flex min-w-0 flex-col justify-between gap-2 border-r border-[#f1f5f9] px-[18px] py-[15px] max-[960px]:border-b max-[960px]:border-b-[#f1f5f9]',
  kpiRate:
    'flex min-w-0 flex-col justify-between gap-2 px-[18px] py-[15px] max-[960px]:col-span-full',
  kpiLabel: 'inline-flex items-center gap-[7px] text-[12.5px] font-[550] text-[#475569]',
  kpiDot: 'size-[7px] shrink-0 rounded-full',
  kpiRow: 'flex flex-wrap items-baseline gap-2',
  kpiValue: 'text-2xl leading-[1.1] font-bold tracking-[-0.03em] text-[#0f172a] tabular-nums',
  kpiDenom: 'text-base font-semibold text-[#94a3b8]',
  kpiSub: 'text-xs text-[#64748b]',
  kpiRateHead: 'flex items-center justify-between gap-2',
  kpiRatio: 'text-xs font-semibold text-[#64748b] tabular-nums',
  kpiRateBody: 'flex items-center gap-3',
  progressTrack:
    'block h-1.5 flex-1 overflow-hidden rounded-full bg-[#e2e8f0] [&>span]:block [&>span]:h-full [&>span]:rounded-full [&>span]:bg-[#574bc9] [&>span]:transition-[width] [&>span]:duration-250 motion-reduce:[&>span]:transition-none',
  grid: 'grid grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)] items-start gap-4 max-[767px]:grid-cols-1 max-[767px]:gap-3',
  panel:
    'flex min-w-0 flex-col gap-3.5 rounded-xl border border-[#e2e8f0] bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] max-[767px]:p-4',
  panelHead: 'flex items-center justify-between gap-2.5 border-b border-[#f1f5f9] pb-3',
  panelHeading: 'flex min-w-0 items-start gap-[11px]',
  panelIcon:
    'grid size-[34px] shrink-0 place-items-center rounded-[9px] border border-[#e0e7ff] bg-[#eef2ff] text-[#4f46e5]',
  panelIconCategories:
    'grid size-[34px] shrink-0 place-items-center rounded-[9px] border border-[#d1fae5] bg-[#ecfdf5] text-[#047857]',
  panelTitle:
    'm-0 flex min-w-0 items-center gap-2.5 text-sm leading-[1.35] font-[650] text-[#0f172a]',
  panelDesc: 'mt-[3px] mb-0 text-xs leading-[1.45] text-[#64748b]',
  panelBadge:
    'shrink-0 rounded-full border border-[#e2e8f0] bg-[#f8fafc] px-[9px] py-[3px] text-[11.5px] font-semibold whitespace-nowrap text-[#475569] tabular-nums',
  composer: 'flex flex-col gap-3 rounded-[10px] border border-[#e2e8f0] bg-[#f8fafc] p-3.5',
  composerGrid: 'grid grid-cols-2 gap-3 max-[1120px]:grid-cols-1',
  selectRow: 'flex items-end gap-2.5 max-[640px]:flex-col max-[640px]:items-stretch',
  field: 'flex min-w-0 flex-col gap-1.5 text-[12.5px] font-semibold text-[#334155]',
  fieldGrow: 'flex min-w-0 flex-1 flex-col gap-1.5 text-[12.5px] font-semibold text-[#334155]',
  select:
    'h-10 min-h-10 w-full min-w-0 cursor-pointer rounded-[9px] border border-[#e2e8f0] bg-white px-3 text-[13px] font-[450] text-[#0f172a] transition-[border-color,box-shadow] duration-160 hover:border-[#cbd5e1] focus-visible:border-[#574bc9] focus-visible:shadow-[0_0_0_3px_rgba(87,75,201,0.14)] focus-visible:outline-none',
  toggleAll:
    'min-h-10 cursor-pointer rounded-[9px] border border-[#e2e8f0] bg-white px-3 text-[12.5px] font-semibold whitespace-nowrap text-[#4f46e5] hover:border-[#c7d2fe] hover:bg-[#eef2ff]',
  composerFoot: 'flex flex-wrap items-center justify-between gap-2.5 pt-0.5',
  composerNote: 'text-xs leading-[1.4] text-[#64748b]',
  saveBtn:
    'inline-flex min-h-[38px] cursor-pointer items-center gap-[7px] self-start rounded-[9px] border border-transparent bg-[#574bc9] px-4 text-[13px] font-semibold text-white shadow-[0_2px_6px_rgba(87,75,201,0.24)] transition-[background-color,box-shadow] duration-160 hover:not-disabled:bg-[#483db8] hover:not-disabled:shadow-[0_4px_12px_rgba(87,75,201,0.3)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#574bc9] disabled:cursor-not-allowed disabled:border-[#e2e8f0] disabled:bg-[#f1f5f9] disabled:text-[#64748b] disabled:opacity-100 disabled:shadow-none',
  listBlock: 'flex flex-col gap-2 border-t border-[#f1f5f9] pt-3.5',
  subheadRow: 'flex items-center justify-between gap-2',
  subhead: 'text-[11.5px] font-semibold tracking-[0.02em] text-[#64748b] uppercase',
  pendingPill:
    'rounded-full border border-[#fde68a] bg-[#fffbeb] px-2 py-0.5 text-[11px] font-semibold text-[#b45309]',
  list: 'flex flex-col gap-1.5',
  assignmentRow:
    'flex items-center justify-between gap-2.5 rounded-[9px] border border-[#e2e8f0] bg-[#f8fafc] px-3 py-[9px] text-[12.5px]',
  assignmentPath:
    'inline-flex min-w-0 items-center gap-[7px] [&>strong]:truncate [&>strong]:font-semibold [&>strong]:text-[#0f172a]',
  chain: 'flex min-w-0 flex-wrap items-center gap-1.5',
  chainItem: 'inline-flex min-w-0 items-center gap-[5px]',
  avatar:
    'grid size-[26px] shrink-0 place-items-center rounded-full bg-[#eef2ff] text-[10.5px] font-bold text-[#4f46e5]',
  avatarLeader:
    'grid size-[26px] shrink-0 place-items-center rounded-full bg-[#e0f2fe] text-[10.5px] font-bold text-[#0369a1]',
  rolePill:
    'shrink-0 rounded-md bg-[#eef2ff] px-[7px] py-0.5 text-[10.5px] font-bold text-[#4f46e5]',
  rolePillLeader:
    'shrink-0 rounded-md bg-[#f0f9ff] px-[7px] py-0.5 text-[10.5px] font-bold text-[#0369a1]',
  leaderName: 'font-medium text-[#334155]',
  removeBtn:
    'inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-[7px] px-2 py-[5px] text-xs font-[550] text-[#be123c] hover:bg-[#fff1f2]',
  empty:
    'flex min-h-[52px] items-center gap-2.5 rounded-[10px] border border-dashed border-[#cbd5e1] bg-[#f8fafc] px-3.5 py-3 text-[12.5px] text-[#64748b] [&_svg]:shrink-0 [&_svg]:text-[#6366f1]',
  categoryGrid:
    'grid grid-cols-[repeat(auto-fit,minmax(min(100%,210px),1fr))] gap-2.5 max-[767px]:grid-cols-1 max-[767px]:gap-3',
  categoryCard:
    'flex min-h-16 min-w-0 cursor-pointer items-start gap-2.5 rounded-[9px] border border-[#e2e8f0] bg-white px-3 py-[11px] text-xs leading-[1.45] text-[#475569] transition-[border-color,background-color,box-shadow] duration-160 hover:border-[#c7d2fe] hover:shadow-[0_2px_6px_rgba(15,23,42,0.05)] has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-[#574bc9]',
  categoryCardChecked:
    'flex min-h-16 min-w-0 cursor-pointer items-start gap-2.5 rounded-[9px] border border-[#6366f1] bg-gradient-to-b from-[#fafaff] to-[#f3f0ff] px-3 py-[11px] text-xs leading-[1.45] text-[#475569] shadow-[0_1px_4px_rgba(87,75,201,0.12)] transition-[border-color,background-color,box-shadow] duration-160 has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-[#574bc9]',
  categoryCardDisabled:
    'flex min-h-16 min-w-0 cursor-not-allowed items-start gap-2.5 rounded-[9px] border border-[#e2e8f0] bg-[#f8fafc] px-3 py-[11px] text-xs leading-[1.45] text-[#64748b]',
  checkBox:
    'mt-px grid size-[18px] shrink-0 place-items-center rounded-[5px] border-[1.5px] border-[#cbd5e1] bg-white text-white transition-[background-color,border-color] duration-140',
  checkBoxChecked:
    'mt-px grid size-[18px] shrink-0 place-items-center rounded-[5px] border-[1.5px] border-[#574bc9] bg-[#574bc9] text-white transition-[background-color,border-color] duration-140',
  categoryCopy:
    'min-w-0 [&>strong]:mb-0.5 [&>strong]:block [&>strong]:text-[13px] [&>strong]:font-semibold [&>strong]:text-[#0f172a] [&>span]:block [&>span]:text-[11.5px] [&>span]:leading-[1.45] [&>span]:text-[#64748b]',
  summaryRow:
    'group flex w-full min-w-0 cursor-pointer flex-wrap items-center justify-between gap-x-3 gap-y-2 rounded-[9px] border border-[#f1f5f9] bg-white px-2.5 py-[9px] text-left text-[12.5px] transition-[border-color,background-color] duration-150 hover:border-[#cbd5e1] hover:bg-[#f8fafc] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#574bc9] max-[767px]:flex-col max-[767px]:items-start',
  summaryRowSelected:
    'group flex w-full min-w-0 cursor-pointer flex-wrap items-center justify-between gap-x-3 gap-y-2 rounded-[9px] border border-[#6366f1] bg-[#f5f3ff] px-2.5 py-[9px] text-left text-[12.5px] transition-[border-color,background-color] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#574bc9] max-[767px]:flex-col max-[767px]:items-start',
  userMeta:
    'inline-flex min-w-0 items-center gap-[7px] [&>strong]:truncate [&>strong]:font-semibold [&>strong]:text-[#0f172a]',
  summaryRight: 'ml-auto inline-flex items-center gap-2',
  summaryCategories: 'flex flex-wrap justify-end gap-[5px] max-[767px]:justify-start',
  categoryPill:
    'rounded-md border border-[#e0e7ff] bg-[#eef2ff] px-2 py-0.5 text-[11px] font-[550] text-[#4338ca]',
  unassignedPill:
    'rounded-md border border-dashed border-[#cbd5e1] px-2 py-0.5 text-[11px] font-medium text-[#94a3b8]',
  chevron:
    'shrink-0 text-[#94a3b8] transition-[transform,color] duration-150 group-hover:translate-x-0.5 group-hover:text-[#574bc9]',
  chevronActive: 'shrink-0 translate-x-0.5 text-[#574bc9]',
} as const

export const SHOP_ASSIGN = {
  panel:
    'mx-auto mt-6 w-[min(100%,1440px)] space-y-4 overflow-hidden rounded-[14px] border border-[#e4e7ef] bg-gradient-to-b from-white to-[#fdfdff] p-4 shadow-[0_3px_12px_#28213c08]',
  header:
    'flex items-start justify-between gap-4 border-b border-[#eceef3] pb-3.5 max-[767px]:flex-col max-[767px]:items-stretch',
  heading:
    'flex min-w-0 items-start gap-[11px] [&_h2]:m-0 [&_h2]:text-[15px] [&_h2]:leading-[1.35] [&_h2]:font-bold [&_h2]:tracking-[-0.01em] [&_h2]:text-[#34394d] [&_p]:mt-1 [&_p]:mb-0 [&_p]:max-w-[760px] [&_p]:text-xs [&_p]:leading-[1.55] [&_p]:text-[#7b8192] max-[420px]:[&_p]:text-[11px]',
  headingIcon:
    'grid size-[34px] shrink-0 place-items-center rounded-[9px] border border-[#e5e1f7] bg-[#f5f3fc] text-[#6257d8]',
  refresh:
    'inline-flex min-h-9 shrink-0 cursor-pointer items-center justify-center gap-[7px] rounded-[9px] border border-[#dde1eb] bg-white px-[11px] py-2 text-xs font-[650] text-[#596174] transition-[border-color,color,background-color] duration-160 hover:not-disabled:border-[#cbc5e8] hover:not-disabled:bg-[#fafaff] hover:not-disabled:text-[#6257d0] disabled:cursor-wait disabled:opacity-58 max-[767px]:self-start',
  error:
    'm-0 flex items-start gap-2 rounded-[9px] border border-[#f1c6cc] bg-[#fff7f8] px-3 py-2.5 text-xs leading-normal text-[#a84a55]',
  success:
    'm-0 flex items-start gap-2 rounded-[9px] border border-[#bfdfd4] bg-[#f4fbf8] px-3 py-2.5 text-xs leading-normal text-[#397962]',
  empty:
    'm-0 rounded-[10px] border border-dashed border-[#dde1eb] bg-[#fafbfe] p-[18px] text-center text-xs text-[#858b9b]',
  list: 'flex flex-col gap-2.5',
  shop: 'm-0 min-w-0 rounded-[10px] border border-[#e7e9f1] bg-white p-3 transition-[border-color,box-shadow] duration-160 hover:border-[#d8d4ed] hover:shadow-[0_3px_10px_#28213c08]',
  shopName:
    'inline-flex max-w-full items-center gap-2 px-1.5 text-[13px] font-bold text-[#34394d] max-[420px]:flex-col max-[420px]:items-start [&_code]:max-w-[180px] [&_code]:truncate [&_code]:text-[10px] [&_code]:font-semibold [&_code]:text-[#8a90a0]',
  categories: 'mt-1 mb-2.5 text-[11px] text-[#858b9b]',
  members: 'grid grid-cols-3 gap-2 max-[1100px]:grid-cols-2 max-[420px]:grid-cols-1',
  member:
    'flex min-h-[38px] min-w-0 cursor-pointer items-center gap-2 rounded-lg border border-[#eceef3] bg-[#fafbfe] px-[9px] py-2 text-xs text-[#505667] transition-[border-color,background-color] duration-160 hover:border-[#d7d2ed] hover:bg-[#f8f7fd] [&_input]:size-[15px] [&_input]:shrink-0 [&_input]:accent-[#6257d8] [&>span]:min-w-0 [&>span]:truncate',
} as const
