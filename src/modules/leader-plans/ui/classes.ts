export type PlanKpiTone = 'neutral' | 'success' | 'active' | 'warning'
export type PlanStateTone = 'active' | 'complete' | 'attention' | 'empty' | 'pending'
export type TaskLaneKey = 'pending' | 'in_progress' | 'completed' | 'failed'
export type TaskPriorityKey = 'low' | 'normal' | 'high' | 'urgent'

export const PLAN_KPI_TONES: Record<PlanKpiTone, string> = {
  neutral: 'border-[#e9ecf2] bg-[#f8f9fc] text-[#697589]',
  success: 'border-[#d8eee4] bg-[#f0f8f4] text-[#29805b]',
  active: 'border-[#dfe5fb] bg-[#f3f5fd] text-[#5266c7]',
  warning: 'border-[#f1e4d4] bg-[#fbf6ef] text-[#a76b23]',
}

export const PLAN_STATE_TONES: Record<PlanStateTone, string> = {
  active: 'border-[#dfe5fb] bg-[#f2f5fd] text-[#5366c1]',
  complete: 'border-[#d8eee4] bg-[#f0f8f4] text-[#287c58]',
  attention: 'border-[#f0dfd6] bg-[#fbf4f0] text-[#a75b3e]',
  empty: 'border-[#e7eaf0] bg-[#f8f9fb] text-[#6b7587]',
  pending: 'border-[#e7eaf0] bg-[#f8f9fb] text-[#6b7587]',
}

export const LANE_DOT_TONES: Record<TaskLaneKey, string> = {
  pending: 'bg-[#a9b1bf]',
  in_progress: 'bg-[#7080d4]',
  completed: 'bg-[#5d9c7d]',
  failed: 'bg-[#bd7658]',
}

export const PRIORITY_TONES: Record<string, string> = {
  low: 'border-[#e7eaf0] bg-[#f8f9fb] text-[#697589]',
  normal: 'border-[#e7eaf0] bg-[#f8f9fb] text-[#697589]',
  high: 'border-[#eee2d5] bg-[#fbf7f1] text-[#9c6a2c]',
  urgent: 'border-[#f0ddd7] bg-[#fbf3f0] text-[#a85e47]',
}

export const STATUS_TONES: Record<string, string> = {
  pending: 'border-[#e7eaf0] bg-[#f8f9fb] text-[#697589]',
  in_progress: 'border-[#e0e5f7] bg-[#f3f5fc] text-[#5266bd]',
  completed: 'border-[#d8eee4] bg-[#f0f8f4] text-[#287c58]',
  failed: 'border-[#f0dfd6] bg-[#fbf4f0] text-[#a75b3e]',
}

export const LP = {
  page: 'mx-auto grid w-[min(100%,1560px)] gap-5 p-[clamp(1rem,2.4vw,2rem)] text-[#172033] max-[540px]:gap-4 max-[540px]:p-3 [&_:focus-visible]:outline-[3px] [&_:focus-visible]:outline-offset-2 [&_:focus-visible]:outline-[rgb(82_102_216/25%)]',
  header:
    'flex items-end justify-between gap-6 max-[760px]:flex-col max-[760px]:items-start [&_h1]:mt-[0.45rem] [&_h1]:mb-0 [&_h1]:text-[clamp(1.7rem,3vw,2.3rem)] [&_h1]:font-[720] [&_h1]:tracking-[-0.045em] [&_h1]:text-[#172033] [&_p]:mt-[0.55rem] [&_p]:mb-0 [&_p]:max-w-[42rem] [&_p]:text-[0.9rem] [&_p]:leading-[1.55] [&_p]:text-[#687386]',
  eyebrow: 'text-[0.65rem] font-[750] tracking-[0.12em] text-[#788397]',
  headerActions:
    'flex flex-wrap justify-end gap-[0.55rem] max-[760px]:w-full max-[760px]:justify-start max-[540px]:gap-[0.45rem] max-[540px]:[&>*]:flex-1',
  btnPrimary:
    'inline-flex min-h-[2.65rem] cursor-pointer items-center justify-center gap-2 rounded-[0.65rem] border border-[#485bc8] bg-[#5266d8] px-[0.95rem] py-[0.6rem] text-[0.8rem] font-[650] text-white no-underline shadow-[0_2px_4px_rgb(52_67_160/14%)] transition-[background-color,border-color,box-shadow,transform] duration-160 ease-in-out hover:not-disabled:-translate-y-px hover:not-disabled:bg-[#4559c5] hover:not-disabled:shadow-[0_5px_12px_rgb(52_67_160/18%)] disabled:cursor-wait disabled:opacity-65',
  btnSecondary:
    'inline-flex min-h-[2.65rem] cursor-pointer items-center justify-center gap-2 rounded-[0.65rem] border border-[#dce1e9] bg-white px-[0.95rem] py-[0.6rem] text-[0.8rem] font-[650] text-[#364153] no-underline transition-[background-color,border-color,box-shadow,transform] duration-160 ease-in-out hover:border-[#c8cfdb] hover:bg-[#f8f9fc]',
  textBtn:
    'cursor-pointer border-0 bg-transparent text-[0.8rem] font-[650] text-[#5266c8] hover:text-[#3e50ad] hover:underline',
  toolbar:
    'flex flex-wrap items-center justify-between gap-4 rounded-[0.8rem] border border-[#e6e9ef] bg-white px-[0.8rem] py-[0.65rem] shadow-[0_1px_2px_rgb(16_24_40/3%)] max-[540px]:items-stretch',
  toolbarStart: 'flex items-center gap-[0.65rem] max-[540px]:justify-between',
  toolbarLabel: 'text-[0.74rem] font-semibold text-[#788397]',
  periodToggle:
    'inline-flex gap-1 rounded-[0.65rem] border border-[#e8ebf1] bg-[#f7f8fa] p-[0.22rem]',
  periodBtn:
    'inline-flex min-h-8 cursor-pointer items-center justify-center rounded-[0.5rem] border-0 bg-transparent px-[0.78rem] py-[0.35rem] text-[0.8rem] font-[650] text-[#475569]',
  periodBtnActive:
    'inline-flex min-h-8 cursor-pointer items-center justify-center rounded-[0.5rem] border-0 bg-white px-[0.78rem] py-[0.35rem] text-[0.8rem] font-[650] text-[#3549b0] shadow-[0_1px_3px_rgb(16_24_40/12%)]',
  periodNav:
    'flex items-center gap-[0.45rem] max-[760px]:ml-auto max-[540px]:ml-0 max-[540px]:w-full max-[540px]:justify-between [&_button]:inline-flex [&_button]:size-[2.15rem] [&_button]:cursor-pointer [&_button]:items-center [&_button]:justify-center [&_button]:rounded-[0.5rem] [&_button]:border [&_button]:border-[#e2e8f0] [&_button]:bg-white [&_button]:text-[#667085] [&_button]:transition-[color,background-color,border-color] [&_button]:duration-140 [&_button:hover]:border-[#cdd4e0] [&_button:hover]:bg-[#f8f9fc] [&_button:hover]:text-[#3549b0] [&>span]:inline-flex [&>span]:min-w-40 [&>span]:items-center [&>span]:justify-center [&>span]:gap-[0.45rem] [&>span]:text-[0.82rem] [&>span]:font-[650] [&>span]:text-[#334155]',
  datePicker:
    'relative inline-flex min-h-[2.2rem] items-center gap-[0.55rem] text-[#48556b] max-[540px]:flex-1 max-[540px]:justify-center [&_input]:absolute [&_input]:inset-y-0 [&_input]:left-0 [&_input]:size-8 [&_input]:cursor-pointer [&_input]:border-0 [&_input]:bg-transparent [&_input]:text-[0px] [&_input]:text-transparent [&_input]:opacity-0 [&_span]:text-[0.82rem] [&_span]:font-[650] [&_span]:whitespace-nowrap [&_span]:text-[#344054]',
  alert:
    'm-0 rounded-[0.7rem] border border-[#fecaca] bg-[#fef2f2] px-[0.9rem] py-3 text-[0.84rem] text-[#b91c1c] shadow-[0_1px_2px_rgb(16_24_40/3%)] [&_button]:ml-3 [&_button]:cursor-pointer [&_button]:border-0 [&_button]:bg-transparent [&_button]:font-bold [&_button]:text-inherit [&_button]:underline',
  notice:
    'm-0 rounded-[0.7rem] border border-[#bbf7d0] bg-[#f0fdf4] px-[0.9rem] py-3 text-[0.84rem] text-[#166534] shadow-[0_1px_2px_rgb(16_24_40/3%)]',
  sectionHeading:
    'mb-[0.85rem] flex items-end justify-between gap-3 max-[540px]:items-start [&_h2]:mt-[0.28rem] [&_h2]:mb-0 [&_h2]:text-[1.05rem] [&_h2]:font-[680] [&_h2]:tracking-[-0.02em] [&_h2]:text-[#202a3b] [&_p]:mt-[0.3rem] [&_p]:mb-0 [&_p]:text-[0.78rem] [&_p]:leading-[1.55] [&_p]:text-[#687386]',
  taskHeading:
    'mb-[0.85rem] flex items-end justify-between gap-3 max-[540px]:flex-col max-[540px]:items-start [&_h2]:mt-[0.28rem] [&_h2]:mb-0 [&_h2]:text-[1.05rem] [&_h2]:font-[680] [&_h2]:tracking-[-0.02em] [&_h2]:text-[#202a3b] [&_p]:mt-[0.3rem] [&_p]:mb-0 [&_p]:text-[0.78rem] [&_p]:leading-[1.55] [&_p]:text-[#687386]',
  periodCaption: 'text-[0.74rem] font-semibold text-[#687386]',
  kpis: 'grid grid-cols-4 gap-[0.8rem] max-[760px]:grid-cols-2 max-[540px]:gap-[0.55rem]',
  kpi: 'min-h-[8.6rem] min-w-0 rounded-[0.8rem] border border-[#e6e9ef] bg-white px-[1.05rem] py-4 shadow-[0_1px_2px_rgb(16_24_40/3%)] transition-[border-color,box-shadow,transform] duration-160 ease-in-out hover:-translate-y-px hover:border-[#d6dbe5] hover:shadow-[0_5px_14px_rgb(16_24_40/5%)] max-[540px]:min-h-[7.7rem] max-[540px]:p-[0.8rem] [&>span]:block [&>span]:text-xs [&>span]:font-semibold [&>span]:text-[#687386] [&>strong]:mt-[0.48rem] [&>strong]:block [&>strong]:text-[1.85rem] [&>strong]:leading-[1.1] [&>strong]:font-bold [&>strong]:tracking-[-0.04em] [&>strong]:text-[#0f172a] [&>strong]:tabular-nums max-[540px]:[&>strong]:text-[1.55rem] [&>small]:mt-[0.3rem] [&>small]:block [&>small]:min-h-4 [&>small]:text-[0.68rem] [&>small]:text-[#8490a2]',
  kpiTop:
    'flex items-center justify-between gap-2 [&>span:first-child]:text-[0.74rem] [&>span:first-child]:font-semibold [&>span:first-child]:text-[#697589]',
  kpiIcon: 'grid size-8 shrink-0 place-items-center rounded-[0.6rem] border',
  dashboardGrid:
    'grid min-w-0 grid-cols-[minmax(0,1.55fr)_minmax(18rem,0.85fr)] items-start gap-4 max-[1080px]:grid-cols-[minmax(0,1.25fr)_minmax(16rem,0.9fr)] max-[760px]:grid-cols-1',
  surface:
    'm-0 min-w-0 rounded-[0.85rem] border border-[#e6e9ef] bg-white p-[1.05rem] shadow-[0_1px_2px_rgb(16_24_40/3%)] max-[540px]:p-[0.8rem]',
  countBadge:
    'shrink-0 rounded-full border border-[#e8ebf1] bg-[#f8f9fb] px-[0.58rem] py-[0.3rem] text-[0.68rem] font-[650] text-[#667085]',
  cards: 'grid gap-[0.7rem]',
  card: 'min-w-0 rounded-[0.75rem] border border-[#e7eaf0] bg-white p-[0.95rem] transition-[border-color,box-shadow,transform] duration-160 ease-in-out hover:-translate-y-px hover:border-[#d4d9e3] hover:shadow-[0_5px_14px_rgb(16_24_40/5%)] max-[460px]:p-3 [&>header]:flex [&>header]:items-start [&>header]:justify-between [&>header]:gap-3 [&_h3]:mt-[0.55rem] [&_h3]:mb-[0.15rem] [&_h3]:text-[0.96rem] [&_h3]:font-[680] [&_h3]:tracking-[-0.015em] [&_h3]:text-[#202a3b] [&>header_p]:mt-[0.2rem] [&>header_p]:mb-0 [&>header_p]:text-[0.78rem] [&>header_p]:leading-normal [&>header_p]:text-[#687386] [&>footer]:mt-[0.8rem] [&>footer]:flex [&>footer]:items-center [&>footer]:justify-between [&>footer]:gap-4 [&>footer]:border-t [&>footer]:border-[#eef0f4] [&>footer]:pt-[0.7rem] [&>footer]:text-[0.71rem] [&>footer]:text-[#687386]',
  cardBadges: 'flex flex-wrap items-center gap-[0.4rem]',
  periodTag:
    'inline-flex min-h-[1.35rem] items-center rounded-full border border-[#e0e5f7] bg-[#f4f6fd] px-[0.48rem] py-[0.16rem] text-[0.61rem] font-bold tracking-[0.06em] text-[#5264bd]',
  statePill:
    'inline-flex min-h-[1.35rem] items-center rounded-full border px-[0.48rem] py-[0.16rem] text-[0.64rem] font-[620]',
  cardNote: 'mt-[0.3rem] mb-0 line-clamp-2 text-[0.74rem] leading-normal text-[#737e90]',
  planNote: 'mt-3 mb-0 text-[0.78rem] leading-normal whitespace-pre-wrap text-[#687386]',
  cardActions:
    'flex shrink-0 gap-[0.35rem] [&_button]:inline-grid [&_button]:size-[1.9rem] [&_button]:cursor-pointer [&_button]:place-items-center [&_button]:rounded-[0.5rem] [&_button]:border [&_button]:border-[#e7eaf0] [&_button]:bg-white [&_button]:text-[#737e90] [&_button]:transition-[background-color,border-color,color] [&_button]:duration-140 [&_button:hover]:border-[#d7dded] [&_button:hover]:bg-[#f5f7fc] [&_button:hover]:text-[#4c5fbe] [&_button:last-child:hover]:border-[#fecaca] [&_button:last-child:hover]:bg-[#fef2f2] [&_button:last-child:hover]:text-[#b91c1c]',
  cardMeta:
    'mt-[0.8rem] flex flex-wrap gap-x-[0.9rem] gap-y-[0.45rem] text-[0.68rem] text-[#788397] [&_span]:inline-flex [&_span]:items-center [&_span]:gap-[0.35rem] [&_svg]:text-[#8b95a5]',
  progress:
    'mt-[0.85rem] [&>div:first-child]:flex [&>div:first-child]:items-center [&>div:first-child]:justify-between [&>div:first-child]:gap-3 [&>div:first-child]:text-[0.7rem] [&>div:first-child]:text-[#687386] [&>div:first-child_strong]:inline-flex [&>div:first-child_strong]:items-baseline [&>div:first-child_strong]:gap-[0.45rem] [&>div:first-child_strong]:text-[0.74rem] [&>div:first-child_strong]:font-[650] [&>div:first-child_strong]:text-[#0f172a] [&>div:first-child_strong]:tabular-nums [&>div:first-child_strong>span]:text-[0.8rem] [&>div:first-child_strong>span]:font-[720] [&>div:first-child_strong>span]:text-[#5266c8] [&>small]:mt-[0.4rem] [&>small]:block [&>small]:text-[0.7rem] [&>small]:text-[#687386]',
  progressTrack:
    'mt-[0.48rem] h-[0.34rem] overflow-hidden rounded-full bg-[#eceff4] [&>span]:block [&>span]:h-full [&>span]:rounded-full [&>span]:bg-[#6173d5]',
  progressStats:
    'mt-[0.55rem] flex flex-wrap gap-x-[0.9rem] gap-y-[0.35rem] text-[0.66rem] text-[#7a8596] [&_span]:inline-flex [&_span]:items-center [&_span]:gap-[0.35rem] [&_i]:size-[0.42rem] [&_i]:rounded-full',
  owner:
    'inline-flex items-center gap-2 [&>span:last-child]:inline-flex [&>span:last-child]:flex-col [&>span:last-child]:items-start [&>span:last-child]:gap-[0.1rem] [&_small]:text-[0.55rem] [&_small]:font-bold [&_small]:tracking-[0.08em] [&_small]:text-[#98a1af] [&_strong]:text-[0.69rem] [&_strong]:font-[650] [&_strong]:text-[#495467]',
  avatar:
    'inline-grid size-[1.65rem] shrink-0 place-items-center rounded-full border border-[#dfe4f4] bg-[#f1f3fb] text-[0.57rem] font-[750] text-[#5263b9]',
  avatarSm:
    'inline-grid size-[1.45rem] shrink-0 place-items-center rounded-full border border-[#dfe4f4] bg-[#f1f3fb] text-[0.57rem] font-[750] text-[#5263b9]',
  leaderName:
    'rounded-full bg-[#f1f5f9] px-[0.55rem] py-[0.3rem] text-[0.72rem] font-[650] text-[#334155]',
  empty:
    'grid min-h-36 place-content-center justify-items-center gap-[0.4rem] rounded-[0.75rem] border border-dashed border-[#e3e7ed] bg-[#fbfcfd] p-5 text-center text-[#687386] [&>strong]:text-[0.86rem] [&>strong]:text-[#334155] [&>span]:text-[0.76rem]',
  workloadEmpty:
    'grid min-h-48 place-content-center justify-items-center gap-[0.4rem] rounded-[0.75rem] border border-dashed border-[#e5e8ee] bg-[#fbfcfd] p-4 text-center text-[#687386] max-[760px]:min-h-32 [&>strong]:text-[0.86rem] [&>strong]:text-[#334155] [&>span]:text-[0.76rem]',
  workloadIcon:
    'grid size-8 shrink-0 place-items-center rounded-[0.6rem] border border-[#e9ecf2] bg-[#f8f9fc] text-[#596bbf]',
  workloadList: 'm-0 grid list-none gap-[0.9rem] p-0 pt-[0.15rem] [&_li]:min-w-0',
  memberRow:
    'flex items-center gap-2 [&>strong]:text-[0.72rem] [&>strong]:text-[#536075] [&>strong]:tabular-nums',
  memberName: 'flex-1 truncate text-[0.73rem] font-[620] text-[#354052]',
  workloadTrack:
    'mt-[0.48rem] ml-[2.15rem] h-[0.34rem] overflow-hidden rounded-full bg-[#eef0f4] [&>span]:block [&>span]:h-full [&>span]:rounded-full [&>span]:bg-[#7484d9]',
  workloadMeta:
    'mt-[0.35rem] ml-[2.15rem] flex justify-between gap-[0.4rem] text-[0.63rem] text-[#8a94a3]',
  history:
    'm-0 min-w-0 rounded-[0.85rem] border border-[#e6e9ef] bg-white p-[1.05rem] shadow-[0_1px_2px_rgb(16_24_40/3%)] [&_ul]:m-0 [&_ul]:grid [&_ul]:list-none [&_ul]:p-0 [&_li]:grid [&_li]:grid-cols-[minmax(7rem,0.8fr)_minmax(10rem,1fr)_minmax(9rem,auto)] [&_li]:gap-[0.8rem] [&_li]:border-b [&_li]:border-[#edf0f4] [&_li]:py-[0.7rem] [&_li]:text-[0.75rem] [&_li]:text-[#475569] max-[760px]:[&_li]:grid-cols-1 max-[760px]:[&_li]:gap-[0.2rem] [&_li_strong]:text-[#374256] [&_time]:text-right [&_time]:text-[#687386] max-[760px]:[&_time]:text-left',
  editor:
    'm-0 min-w-0 rounded-[0.85rem] border border-[#e6e9ef] bg-white p-[1.2rem] shadow-[0_1px_2px_rgb(16_24_40/3%)]',
  editorHeading:
    'mb-4 flex items-center justify-between gap-4 [&_h2]:mt-1 [&_h2]:mb-0 [&_h2]:text-base [&_h2]:font-bold [&_h2]:text-[#202a3b]',
  editorGrid:
    'grid grid-cols-2 gap-[0.85rem] max-[760px]:grid-cols-1 [&_label]:grid [&_label]:gap-[0.35rem] [&_label]:text-xs [&_label]:font-[650] [&_label]:text-[#505d71] [&_input]:min-h-[2.45rem] [&_input]:w-full [&_input]:rounded-[0.6rem] [&_input]:border [&_input]:border-[#dce1e9] [&_input]:bg-white [&_input]:px-[0.7rem] [&_input]:py-[0.55rem] [&_input]:text-[0.83rem] [&_input]:text-[#0f172a] [&_input:focus]:border-[#7f8fdd] [&_input:focus]:outline-[3px] [&_input:focus]:outline-[rgb(82_102_216/13%)] [&_select]:min-h-[2.45rem] [&_select]:w-full [&_select]:rounded-[0.6rem] [&_select]:border [&_select]:border-[#dce1e9] [&_select]:bg-white [&_select]:px-[0.7rem] [&_select]:py-[0.55rem] [&_select]:text-[0.83rem] [&_select]:text-[#0f172a] [&_select:focus]:border-[#7f8fdd] [&_select:focus]:outline-[3px] [&_select:focus]:outline-[rgb(82_102_216/13%)] [&_textarea]:min-h-[2.45rem] [&_textarea]:w-full [&_textarea]:resize-y [&_textarea]:rounded-[0.6rem] [&_textarea]:border [&_textarea]:border-[#dce1e9] [&_textarea]:bg-white [&_textarea]:px-[0.7rem] [&_textarea]:py-[0.55rem] [&_textarea]:text-[0.83rem] [&_textarea]:text-[#0f172a] [&_textarea:focus]:border-[#7f8fdd] [&_textarea:focus]:outline-[3px] [&_textarea:focus]:outline-[rgb(82_102_216/13%)]',
  editorNotes: 'col-span-full max-[760px]:col-auto',
  jobPicker:
    'mt-4 mb-0 rounded-[0.7rem] border border-[#e2e8f0] p-[0.85rem] [&_legend]:px-[0.3rem] [&_legend]:text-[0.78rem] [&_legend]:font-bold [&_legend]:text-[#334155]',
  jobList: 'grid max-h-72 gap-[0.45rem] overflow-auto',
  jobOption:
    'grid grid-cols-[minmax(0,1fr)_10rem] items-center gap-[0.8rem] border-b border-[#f1f5f9] py-[0.55rem] max-[760px]:grid-cols-1 max-[760px]:gap-2',
  jobChoice:
    'flex min-w-0 cursor-pointer items-start gap-[0.65rem] [&_input]:mt-[0.2rem] [&_input]:accent-[#5266d8] [&>span]:grid [&>span]:min-w-0 [&>span]:gap-[0.2rem] [&_strong]:truncate [&_strong]:text-[0.82rem] [&_strong]:text-[#1e293b] [&_small]:text-[0.73rem] [&_small]:text-[#687386]',
  dueDate:
    'grid gap-[0.35rem] text-xs font-[650] text-[#505d71] max-[760px]:ml-[1.55rem] [&_input]:min-h-[2.45rem] [&_input]:w-full [&_input]:rounded-[0.6rem] [&_input]:border [&_input]:border-[#dce1e9] [&_input]:bg-white [&_input]:px-[0.7rem] [&_input]:py-[0.55rem] [&_input]:text-[0.83rem] [&_input]:text-[#0f172a] [&_input:focus]:border-[#7f8fdd] [&_input:focus]:outline-[3px] [&_input:focus]:outline-[rgb(82_102_216/13%)]',
  emptyHint: 'text-[0.73rem] text-[#687386]',
  editorActions: 'mt-4 flex justify-end gap-[0.55rem]',
  viewToggle:
    'inline-flex shrink-0 gap-[0.2rem] rounded-[0.65rem] border border-[#e8ebf1] bg-[#f8f9fb] p-[0.2rem] max-[540px]:w-full',
  viewBtn:
    'inline-flex min-h-8 cursor-pointer items-center justify-center gap-[0.4rem] rounded-[0.45rem] border-0 bg-transparent px-[0.65rem] py-[0.35rem] text-[0.7rem] font-[620] text-[#737e90] max-[540px]:flex-1',
  viewBtnActive:
    'inline-flex min-h-8 cursor-pointer items-center justify-center gap-[0.4rem] rounded-[0.45rem] border-0 bg-white px-[0.65rem] py-[0.35rem] text-[0.7rem] font-[620] text-[#4357b7] shadow-[0_1px_3px_rgb(16_24_40/11%)] max-[540px]:flex-1',
  kanban:
    'grid grid-cols-4 items-start gap-[0.7rem] max-[1080px]:grid-cols-2 max-[540px]:grid-cols-1',
  lane: 'min-w-0 rounded-[0.7rem] border border-[#eceef3] bg-[#f8f9fb] p-[0.55rem] [&>header]:flex [&>header]:items-center [&>header]:gap-[0.45rem] [&>header]:px-[0.2rem] [&>header]:pt-1 [&>header]:pb-[0.55rem] [&>header_h3]:m-0 [&>header_h3]:flex-1 [&>header_h3]:truncate [&>header_h3]:text-[0.7rem] [&>header_h3]:font-[680] [&>header_h3]:text-[#4b5669] [&>header>span:last-child]:text-[0.65rem] [&>header>span:last-child]:text-[#8791a0] [&>header>span:last-child]:tabular-nums',
  laneDot: 'size-[0.48rem] rounded-full',
  laneContent:
    'grid min-h-20 content-start gap-[0.48rem] [&>p]:m-0 [&>p]:px-[0.45rem] [&>p]:py-[0.7rem] [&>p]:text-center [&>p]:text-[0.66rem] [&>p]:text-[#98a1af]',
  taskCard:
    'min-w-0 rounded-[0.6rem] border border-[#e8ebf1] bg-white p-[0.7rem] transition-[border-color,box-shadow,transform] duration-140 ease-in-out hover:-translate-y-px hover:border-[#d6dce7] hover:shadow-[0_3px_8px_rgb(16_24_40/5%)] [&_h4]:mt-[0.55rem] [&_h4]:mb-0 [&_h4]:text-[0.72rem] [&_h4]:leading-[1.45] [&_h4]:font-[650] [&_h4]:text-[#293447] [&_h4]:wrap-anywhere [&>footer]:mt-[0.7rem] [&>footer]:flex [&>footer]:items-center [&>footer]:justify-between [&>footer]:gap-[0.4rem] [&>footer]:border-t [&>footer]:border-[#f0f1f4] [&>footer]:pt-[0.55rem] [&>footer]:text-[0.61rem] [&>footer]:text-[#7c8798] [&>footer>span]:inline-flex [&>footer>span]:items-center [&>footer>span]:gap-[0.35rem] [&>footer>span:last-child]:shrink-0',
  taskCardOverdue: 'border-l-2 border-l-[#bb7459]',
  taskCardTop: 'flex min-h-[1.2rem] flex-wrap gap-[0.3rem]',
  taskPlan: 'mt-[0.3rem] mb-0 text-[0.62rem] leading-[1.45] text-[#8791a0]',
  taskNote: 'mt-[0.3rem] mb-0 text-[0.62rem] leading-[1.45] text-[#687386] wrap-anywhere',
  taskAssignee: 'min-w-0 truncate',
  overdueTag:
    'rounded-full bg-[#fbf2ee] px-[0.4rem] py-[0.16rem] text-[0.58rem] font-[650] text-[#a75e47]',
  tableWrap: 'overflow-x-auto rounded-[0.65rem] border border-[#e9ecf1]',
  table:
    'w-full min-w-[700px] border-collapse text-left [&_th]:bg-[#f8f9fb] [&_th]:px-[0.8rem] [&_th]:py-[0.68rem] [&_th]:text-[0.64rem] [&_th]:font-[650] [&_th]:whitespace-nowrap [&_th]:text-[#788397] [&_td]:border-t [&_td]:border-[#edf0f4] [&_td]:px-[0.8rem] [&_td]:py-[0.65rem] [&_td]:align-middle [&_td]:text-[0.69rem] [&_td]:text-[#596579] [&_tbody_tr]:transition-colors [&_tbody_tr]:duration-130 [&_tbody_tr:hover]:bg-[#fafbfc] [&_td:first-child_strong]:block [&_td:first-child_strong]:max-w-[22rem] [&_td:first-child_strong]:text-[0.71rem] [&_td:first-child_strong]:font-[650] [&_td:first-child_strong]:text-[#303b4e] [&_td:first-child_small]:mt-[0.2rem] [&_td:first-child_small]:block [&_td:first-child_small]:max-w-[22rem] [&_td:first-child_small]:truncate [&_td:first-child_small]:text-[#8993a2]',
  tableInline: 'inline-flex items-center gap-[0.35rem] whitespace-nowrap',
  priorityPill: 'rounded-full border px-2 py-[0.2rem] text-[0.59rem] font-[650] whitespace-nowrap',
  statusPill: 'rounded-full border px-2 py-[0.2rem] text-[0.6rem] font-[650] whitespace-nowrap',
  reportTaskList: 'mt-[0.7rem] grid gap-[0.1rem]',
  reportTask:
    'flex items-center justify-between gap-4 border-b border-[#f1f5f9] py-[0.65rem] last:border-b-0 max-[460px]:flex-col max-[460px]:items-start max-[460px]:gap-[0.45rem] [&>div:first-child]:grid [&>div:first-child]:min-w-0 [&>div:first-child]:gap-[0.2rem] [&_strong]:text-[0.8rem] [&_strong]:text-[#1e293b] [&_strong]:wrap-anywhere [&>div:first-child_span]:text-[0.72rem] [&>div:first-child_span]:text-[#687386] [&_p]:mt-[0.2rem] [&_p]:mb-0 [&_p]:text-[0.72rem] [&_p]:whitespace-pre-wrap [&_p]:text-[#687386]',
  reportTaskMeta:
    'flex shrink-0 flex-col items-end gap-[0.3rem] max-[460px]:flex-row max-[460px]:flex-wrap max-[460px]:items-start [&>span:last-child]:inline-flex [&>span:last-child]:items-center [&>span:last-child]:gap-1 [&>span:last-child]:text-[0.72rem] [&>span:last-child]:text-[#687386]',
  emptyTasks: 'mt-3 mb-0 rounded-[0.6rem] bg-[#f8fafc] p-[0.7rem] text-[0.76rem] text-[#687386]',
} as const
