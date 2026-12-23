export const EO_STAT_COLORS = [
  'text-[#4f46e5]',
  'text-[#d97706]',
  'text-[#2563eb]',
  'text-[#059669]',
  'text-[#7c3aed]',
  'text-[#dc2626] [&_strong]:text-[#b91c1c]!',
] as const

export const EO_STATUS_TONES: Record<string, string> = {
  completed: 'bg-[#ecfdf5] text-[#047857]',
  in_progress: 'bg-[#eff6ff] text-[#1d4ed8]',
  pending: 'bg-[#fff7ed] text-[#c2410c]',
  failed: 'bg-[#fef2f2] text-[#b91c1c]',
}

export const ADMIN_EO_STAT_TONES: Record<string, string> = {
  people: 'bg-[#f0efff] text-[#5b52ca]',
  jobs: 'bg-[#eff6ff] text-[#2563eb]',
  active: 'bg-[#fff7ed] text-[#c2410c]',
  complete: 'bg-[#ecfdf5] text-[#047857]',
  remaining: 'bg-[#fef2f2] text-[#b91c1c]',
}

export const EO = {
  page: 'mx-auto grid w-[min(100%,1840px)] px-8 pt-6 pb-8 max-[620px]:px-3.5 max-[620px]:pt-4 max-[620px]:pb-6',
  panel:
    'grid w-full min-w-0 gap-[18px] rounded-[13px] border border-[#e2e5ed] bg-white p-[22px] text-[#172554] shadow-[0_2px_6px_rgb(15_23_42/3%)] max-[620px]:gap-[15px] max-[620px]:rounded-2xl max-[620px]:p-3.5',
  panelCompact:
    'my-5 grid w-full min-w-0 gap-3.5 rounded-[13px] border border-[#e2e5ed] bg-white p-[18px] text-[#172554] shadow-[0_2px_6px_rgb(15_23_42/3%)] max-[620px]:my-4 max-[620px]:gap-[15px] max-[620px]:rounded-2xl max-[620px]:p-3.5',
  header:
    'flex flex-wrap items-center justify-between gap-4 max-[620px]:flex-col max-[620px]:items-start',
  headerLead: 'min-w-0 flex-[1_1_420px] max-[620px]:basis-auto',
  title: 'm-0 flex items-center gap-2.5 text-lg font-bold tracking-[-0.025em] text-[#1e293b]',
  titleIcon:
    'grid size-9 place-items-center rounded-[9px] border border-[#e1defa] bg-[#f2f0ff] text-[#6157d8]',
  subtitleRow:
    'mt-1.5 ml-[46px] flex flex-wrap items-center justify-between gap-3 max-[620px]:ml-0 max-[620px]:items-start',
  subtitle: 'm-0 min-w-0 text-[13px] leading-normal text-[#64748b] max-[620px]:basis-full',
  backLink:
    'inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[#e0e4ef] bg-white px-[11px] py-[7px] text-xs font-[650] whitespace-nowrap text-[#5145cd] no-underline transition-[background,border-color] duration-150 hover:border-[#c9c4f4] hover:bg-[#f8f7ff]',
  openLink:
    'inline-flex shrink-0 items-center gap-[7px] rounded-[10px] border border-[#dbeafe] bg-[#f8faff] px-[13px] py-[9px] text-[13px] font-[650] text-[#4338ca] no-underline transition-[background,border-color,transform] duration-150 hover:-translate-y-px hover:border-[#c7d2fe] hover:bg-[#eef2ff] max-[620px]:self-start',
  toolbar:
    'flex flex-wrap items-center justify-between gap-4 rounded-[9px] border border-[#e7e8ef] bg-[#fafafd] px-2.5 py-[9px] max-[620px]:items-start',
  toolbarControls: 'flex flex-wrap items-center gap-2 max-[620px]:w-full',
  toggleGroup: 'inline-flex gap-0.5 rounded-lg border border-[#e3e3ed] bg-white p-[3px]',
  viewBtn:
    'inline-grid min-h-9 min-w-[39px] cursor-pointer place-items-center rounded-lg border-0 bg-transparent px-3 text-xs font-[650] text-[#475569] transition-[background,color] duration-150 hover:bg-[#f1f5f9] hover:text-[#312e81] max-[620px]:px-[9px]',
  viewBtnActive:
    'inline-grid min-h-9 min-w-[39px] cursor-pointer place-items-center rounded-lg border-0 bg-[#6157d8] px-3 text-xs font-[650] text-white shadow-[0_1px_3px_rgb(79_70_229/18%)] transition-[background,color] duration-150 max-[620px]:px-[9px]',
  periodBtn:
    'inline-grid min-h-9 min-w-[39px] cursor-pointer place-items-center rounded-lg border-0 bg-transparent px-3.5 text-[13px] font-[650] text-[#475569] transition-[background,color] duration-150 hover:bg-[#f1f5f9] hover:text-[#312e81]',
  periodBtnActive:
    'inline-grid min-h-9 min-w-[39px] cursor-pointer place-items-center rounded-lg border-0 bg-[#6157d8] px-3.5 text-[13px] font-[650] text-white shadow-[0_1px_3px_rgb(79_70_229/18%)] transition-[background,color] duration-150',
  periodNav:
    'flex min-w-0 flex-wrap items-center gap-[5px] max-[620px]:w-full max-[620px]:justify-between [&_button]:inline-grid [&_button]:min-h-9 [&_button]:min-w-[39px] [&_button]:cursor-pointer [&_button]:place-items-center [&_button]:rounded-lg [&_button]:border [&_button]:border-[#e2e8f0] [&_button]:bg-white [&_button]:text-[#475569] [&_button]:transition-[background,color] [&_button]:duration-150 [&_button:hover]:bg-[#f1f5f9] [&_button:hover]:text-[#312e81]',
  periodLabel:
    'min-w-0 flex-[1_1_170px] px-2 text-center text-[13px] font-[650] text-[#334155] max-[620px]:flex-1 max-[620px]:text-xs',
  allTime:
    'inline-flex min-h-9 items-center gap-[7px] px-2.5 text-xs font-semibold text-[#596579] max-[620px]:min-h-7 max-[620px]:pl-0.5',
  errorBox:
    'm-0 flex items-center justify-between gap-3 rounded-xl border border-[#fecaca] bg-[#fff7f7] px-[15px] py-3 text-[13px] leading-normal text-[#991b1b] [&_button]:shrink-0 [&_button]:cursor-pointer [&_button]:rounded-lg [&_button]:border [&_button]:border-[#fca5a5] [&_button]:bg-white [&_button]:px-2.5 [&_button]:py-1.5 [&_button]:font-[650] [&_button]:text-[#991b1b] [&_button:hover]:bg-[#fef2f2]',
  successBox:
    'm-0 flex items-center justify-between gap-3 rounded-xl border border-[#bbf7d0] bg-[#f0fdf4] px-[15px] py-3 text-[13px] leading-normal text-[#166534]',
  metrics:
    'grid grid-cols-6 gap-[9px] max-[900px]:grid-cols-3 max-[620px]:grid-cols-2 max-[620px]:gap-2',
  stat: 'relative min-h-[76px] rounded-[11px] border border-[#e8edf5] bg-[#fbfcff] px-[13px] py-3 before:absolute before:inset-y-3 before:left-0 before:w-[3px] before:rounded-r-[3px] before:bg-current before:content-[""] max-[620px]:min-h-[78px] max-[620px]:p-3 [&_p]:m-0 [&_p]:mb-1.5 [&_p]:text-[11px] [&_p]:font-semibold [&_p]:text-[#64748b] [&_strong]:text-[22px] [&_strong]:leading-none [&_strong]:text-[#1e293b] [&_strong]:tabular-nums',
  overdueNote: '-mt-[9px] mb-0 text-[11px] text-[#7a8494]',
  planForm:
    'grid gap-[13px] rounded-[15px] border border-[#dbeafe] bg-gradient-to-br from-[#f8faff] to-[#f4f7ff] p-[18px]',
  sectionTitle: 'm-0 flex items-center gap-2 text-[15px] font-bold text-[#1e293b]',
  field:
    'min-h-10 w-full rounded-[9px] border border-[#d5deeb] bg-white px-[11px] py-[9px] text-[13px] text-[#1e293b] focus:border-[#818cf8] focus:outline-[3px] focus:outline-[rgb(99_102_241/13%)]',
  jobPicker: 'grid gap-[7px] text-[13px] font-semibold text-[#334155]',
  hint: 'm-0 text-xs text-[#64748b]',
  submitBtn:
    'cursor-pointer justify-self-start rounded-[9px] border-0 bg-[#4f46e5] px-4 py-2.5 text-[13px] font-[650] text-white shadow-[0_4px_10px_rgb(79_70_229/18%)] hover:bg-[#4338ca] disabled:cursor-wait disabled:opacity-65',
  tableWrap: 'max-w-full min-w-0 overflow-x-auto rounded-[9px] border border-[#e3e5ec] bg-white',
  table:
    'w-full min-w-[720px] border-separate border-spacing-0 text-left text-[13px] [&_thead_th]:border-b [&_thead_th]:border-[#e3e5ec] [&_thead_th]:bg-[#f7f8fb] [&_thead_th]:px-[13px] [&_thead_th]:py-2.5 [&_thead_th]:text-[10px] [&_thead_th]:font-[750] [&_thead_th]:tracking-[0.065em] [&_thead_th]:whitespace-nowrap [&_thead_th]:text-[#596579] [&_thead_th]:uppercase [&_thead_th:first-child]:rounded-tl-lg [&_thead_th:last-child]:rounded-tr-lg [&_tbody_td]:border-b [&_tbody_td]:border-[#f1f5f9] [&_tbody_td]:px-[13px] [&_tbody_td]:py-2.5 [&_tbody_td]:leading-[1.35] [&_tbody_td]:text-[#334155] [&_tbody_tr:last-child_td]:border-b-0',
  detailTable:
    'w-full min-w-[650px] border-separate border-spacing-0 text-left text-[13px] [&_thead_th]:border-b [&_thead_th]:border-[#e3e5ec] [&_thead_th]:bg-[#f7f8fb] [&_thead_th]:px-[13px] [&_thead_th]:py-2.5 [&_thead_th]:text-[10px] [&_thead_th]:font-[750] [&_thead_th]:tracking-[0.065em] [&_thead_th]:whitespace-nowrap [&_thead_th]:text-[#596579] [&_thead_th]:uppercase [&_tbody_td]:border-b [&_tbody_td]:border-[#f1f5f9] [&_tbody_td]:px-[13px] [&_tbody_td]:py-2.5 [&_tbody_td]:align-top [&_tbody_td]:leading-[1.35] [&_tbody_td]:text-[#334155] [&_tbody_tr:last-child_td]:border-b-0',
  row: 'hover:bg-[#f8faff]',
  rowSelected: 'bg-[#eef2ff] hover:bg-[#eef2ff]',
  empLink:
    'cursor-pointer border-0 bg-transparent p-0 text-left font-bold text-[#3730a3] hover:text-[#4f46e5] hover:underline',
  rolePill:
    'ml-[7px] inline-flex rounded-full bg-[#f1f5f9] px-[7px] py-[3px] text-[10px] font-[650] whitespace-nowrap text-[#64748b]',
  inactivePill:
    'ml-[7px] inline-flex rounded-full bg-[#fff7ed] px-[7px] py-[3px] text-[10px] font-[650] whitespace-nowrap text-[#c2410c]',
  numCell: 'text-right tabular-nums',
  progressPill:
    'inline-block min-w-[46px] rounded-[7px] bg-[#ecfdf5] px-[7px] py-1 text-center text-[11px] font-[750] text-[#047857]',
  groupRow:
    '[&_th]:border-b [&_th]:border-[#e8eaf0] [&_th]:bg-[#f8f8fb] [&_th]:px-[13px] [&_th]:py-2 [&_th]:text-left [&_th]:text-[10px] [&_th]:font-[750] [&_th]:tracking-[0.06em] [&_th]:text-[#4b5565] [&_th]:uppercase',
  emptyCell: 'h-[72px] text-center text-[#64748b]!',
  planList: 'm-0 grid list-none grid-cols-2 gap-[11px] p-0 max-[620px]:grid-cols-1',
  planCard: 'rounded-[13px] border border-[#e2e8f0] bg-white p-[15px]',
  detail:
    'grid gap-3.5 rounded-[15px] border border-[#c7d2fe] bg-gradient-to-br from-[#f8faff] to-white p-[18px] max-[620px]:p-[13px]',
  detailHeader:
    'flex items-center justify-between gap-4 max-[620px]:items-start [&_h3]:m-0 [&_h3]:text-base [&_h3]:text-[#1e293b] [&_p]:mt-[5px] [&_p]:mb-0 [&_p]:text-xs [&_p]:text-[#64748b]',
  closeBtn:
    'cursor-pointer rounded-lg border border-[#c7d2fe] bg-white px-2.5 py-[7px] text-xs font-[650] text-[#4338ca]',
  statusBadge: 'inline-flex rounded-full px-2 py-1 text-[10px] font-bold whitespace-nowrap',
} as const

export const ADMIN_EO = {
  root: 'my-5 grid min-w-0 gap-5 rounded-[18px] border border-[#e5e9f2] bg-gradient-to-b from-white to-[#fbfcff] p-6 text-[#172554] shadow-[0_8px_26px_rgb(15_23_42/5%)] max-[620px]:gap-[15px] max-[620px]:rounded-[15px] max-[620px]:p-[15px]',
  rootCompact:
    'my-5 grid min-w-0 gap-[17px] rounded-[18px] border border-[#e5e9f2] bg-gradient-to-b from-white to-[#fbfcff] p-5 text-[#172554] shadow-[0_8px_26px_rgb(15_23_42/5%)] max-[620px]:gap-[15px] max-[620px]:rounded-[15px] max-[620px]:p-[15px]',
  header:
    'flex items-center justify-between gap-[18px] max-[620px]:flex-col max-[620px]:items-start [&_h1]:mt-1.5 [&_h1]:mb-0 [&_h1]:text-[21px] [&_h1]:font-[750] [&_h1]:tracking-[-0.035em] [&_h1]:text-[#172554] [&_h2]:mt-1.5 [&_h2]:mb-0 [&_h2]:text-[21px] [&_h2]:font-[750] [&_h2]:tracking-[-0.035em] [&_h2]:text-[#172554] [&_p]:mt-[5px] [&_p]:mb-0 [&_p]:text-xs [&_p]:leading-normal [&_p]:text-[#68758a]',
  eyebrow:
    'inline-flex items-center gap-[7px] text-[10px] font-extrabold tracking-[0.1em] text-[#6258ce]',
  headerActions: 'flex shrink-0 items-center gap-2 max-[620px]:w-full',
  backLink:
    'inline-flex min-h-[38px] items-center justify-center gap-2 rounded-[10px] border border-[#deddf5] bg-white px-3 text-xs font-bold whitespace-nowrap text-[#5145bd] no-underline hover:bg-[#f7f6ff]',
  openLink:
    'inline-flex min-h-[38px] items-center justify-center gap-2 rounded-[10px] border border-[#5145bd] bg-[#5145bd] px-3 text-xs font-bold whitespace-nowrap text-white no-underline hover:bg-[#4338a8] max-[620px]:flex-1',
  stats:
    'grid grid-cols-5 gap-2.5 max-[900px]:grid-cols-3 max-[620px]:grid-cols-2 max-[620px]:gap-2',
  stat: 'flex min-h-[76px] min-w-0 items-center gap-[11px] rounded-[13px] border border-[#e9edf4] bg-white p-[13px] max-[620px]:min-h-[70px] max-[620px]:gap-2 max-[620px]:p-2.5 [&_p]:m-0 [&_p]:mb-[5px] [&_p]:truncate [&_p]:text-[10px] [&_p]:font-[650] [&_p]:text-[#69758a] [&_strong]:text-xl [&_strong]:leading-none [&_strong]:text-[#1e293b] [&_strong]:tabular-nums max-[620px]:[&_strong]:text-lg',
  statIcon: 'grid size-9 shrink-0 place-items-center rounded-[11px] max-[620px]:size-[31px]',
  tableHeading:
    'mt-0.5 flex items-end justify-between gap-[18px] max-[620px]:flex-col max-[620px]:items-start [&_h3]:m-0 [&_h3]:text-[15px] [&_h3]:font-[750] [&_h3]:text-[#1e293b] [&_p]:mt-[5px] [&_p]:mb-0 [&_p]:text-xs [&_p]:leading-normal [&_p]:text-[#68758a]',
  search:
    'flex min-h-[39px] w-[min(100%,290px)] items-center gap-2 rounded-[10px] border border-[#dfe5ef] bg-white px-[11px] text-[#7a8698] focus-within:border-[#8d86e2] focus-within:shadow-[0_0_0_3px_rgb(99_88_206/10%)] max-[620px]:w-full [&_input]:w-full [&_input]:min-w-0 [&_input]:border-0 [&_input]:bg-transparent [&_input]:text-xs [&_input]:text-[#1e293b] [&_input]:outline-none [&_input]:placeholder:text-[#94a0b1]',
  error:
    'flex items-center justify-between gap-3 rounded-[10px] border border-[#fecaca] bg-[#fff7f7] px-[13px] py-[11px] text-xs text-[#991b1b] [&_button]:shrink-0 [&_button]:cursor-pointer [&_button]:rounded-lg [&_button]:border [&_button]:border-[#fca5a5] [&_button]:bg-white [&_button]:px-2.5 [&_button]:py-1.5 [&_button]:font-bold [&_button]:text-[#991b1b]',
  tableWrap: 'min-w-0 overflow-x-auto rounded-xl border border-[#e3e8f0] bg-white',
  table:
    'w-full min-w-[870px] table-fixed border-separate border-spacing-0 text-left text-xs [&_th:nth-child(1)]:w-[25%] [&_td:nth-child(1)]:w-[25%] [&_th:nth-child(2)]:w-[19%] [&_td:nth-child(2)]:w-[19%] [&_th:nth-child(3)]:w-[9%] [&_td:nth-child(3)]:w-[9%] [&_th:nth-child(4)]:w-[10%] [&_td:nth-child(4)]:w-[10%] [&_th:nth-child(5)]:w-[10%] [&_td:nth-child(5)]:w-[10%] [&_th:nth-child(6)]:w-[14%] [&_td:nth-child(6)]:w-[14%] [&_th:nth-child(7)]:w-[13%] [&_td:nth-child(7)]:w-[13%] [&_thead_th]:border-b [&_thead_th]:border-[#e6eaf1] [&_thead_th]:bg-[#f6f7fb] [&_thead_th]:px-4 [&_thead_th]:py-[13px] [&_thead_th]:text-[10px] [&_thead_th]:font-extrabold [&_thead_th]:tracking-[0.06em] [&_thead_th]:whitespace-nowrap [&_thead_th]:text-[#657187] [&_thead_th]:uppercase [&_tbody_td]:border-b [&_tbody_td]:border-[#f0f2f6] [&_tbody_td]:px-4 [&_tbody_td]:py-[13px] [&_tbody_td]:align-middle [&_tbody_td]:leading-[1.45] [&_tbody_td]:text-[#3c485c] [&_tbody_tr]:transition-colors [&_tbody_tr]:duration-140 [&_tbody_tr:nth-child(even)]:bg-[#fcfdff] [&_tbody_tr:last-child_td]:border-b-0 [&_tbody_tr:hover]:bg-[#f5f6ff] [&_tbody_tr:focus-within]:bg-[#f5f6ff]',
  person: 'flex min-w-0 items-center gap-[11px]',
  avatar:
    'grid size-9 shrink-0 place-items-center rounded-xl border border-[#e0e7ff] bg-gradient-to-br from-[#f1f3ff] to-[#e9eaff] text-[11px] font-extrabold tracking-[0.02em] text-[#5145bd]',
  avatarLeader:
    'grid size-7 shrink-0 place-items-center rounded-full border border-[#e2e8f0] bg-[#f1f5f9] text-[9px] font-extrabold text-[#526179]',
  identity: 'grid min-w-0 flex-1 gap-1.5',
  empLink:
    'group flex w-full max-w-full flex-wrap items-center justify-between gap-x-2.5 gap-y-1.5 text-left text-[13px] font-[750] text-[#1e2b45] no-underline hover:text-[#5145bd] focus-visible:rounded-md focus-visible:outline-[3px] focus-visible:outline-offset-[3px] focus-visible:outline-[rgb(99_88_206/20%)]',
  profileLink:
    'inline-flex shrink-0 items-center gap-1 rounded-[7px] border border-[#e7e8f3] bg-[#fafaff] px-[7px] py-1 text-[10px] font-bold text-[#6a6b93] transition-[border-color,background-color,color] duration-140 group-hover:border-[#d7d2f7] group-hover:bg-[#f3f1ff] group-hover:text-[#5145bd]',
  rolePill:
    'inline-flex min-h-5 items-center rounded-full border border-[#e7ebf2] bg-[#f8fafc] px-2 py-[3px] text-[10px] font-bold whitespace-nowrap text-[#64748b]',
  inactivePill:
    'inline-flex min-h-5 items-center rounded-full bg-[#fff7ed] px-2 py-[3px] text-[10px] font-bold whitespace-nowrap text-[#c2410c]',
  leader:
    'inline-flex min-w-0 items-center gap-[9px] text-xs font-semibold text-[#3c485c] [&>span:last-child]:truncate',
  number: 'text-[13px] font-[650] text-[#334155] tabular-nums',
  progressWrap: 'admin-employee-overview-progress grid justify-items-end gap-1.5',
  progressTrack: 'block h-1.5 w-[min(100%,112px)] overflow-hidden rounded-full bg-[#e9eaf4]',
  emptyCell: 'h-[78px] text-center text-[#78859a]!',
  previewNote: '-mt-2.5 mb-0 text-right text-[11px] text-[#78859a]',
} as const
