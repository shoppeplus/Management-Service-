export const PROFILE_METRIC_TONES: Record<string, string> = {
  jobs: 'bg-[#f2f0ff] text-[#6558cb]',
  active: 'bg-[#eff6ff] text-[#2563eb]',
  complete: 'bg-[#ecfdf5] text-[#059669]',
  pending: 'bg-[#fff7ed] text-[#ea580c]',
}

export const WORK_MARKER_TONES: Record<string, string> = {
  completed: 'bg-[#ecfdf5] text-[#059669]',
  in_progress: 'bg-[#eff6ff] text-[#2563eb]',
  failed: 'bg-[#fef2f2] text-[#dc2626]',
  pending: 'bg-[#f4f3ff] text-[#6558cb]',
}

const btnBase =
  'inline-flex min-h-9 cursor-pointer items-center justify-center gap-[7px] rounded-[9px] border px-3 py-2 text-[11px] font-bold transition-[background,border-color,color] duration-150 disabled:cursor-not-allowed disabled:opacity-58'

export const PROF = {
  root: 'grid min-w-0 gap-4 text-[#172554] max-[620px]:gap-3',
  back: 'inline-flex w-fit items-center gap-[7px] text-xs font-bold text-[#5145bd] no-underline hover:text-[#3730a3]',
  loading:
    'flex min-h-[220px] items-center justify-center gap-[11px] rounded-[14px] border border-[#e3e7ef] bg-white p-6 text-[13px] text-[#5c6880]',
  state:
    'flex min-h-[220px] flex-col items-center justify-center gap-[11px] rounded-[14px] border border-[#e3e7ef] bg-white p-6 text-center text-[13px] text-[#5c6880] [&>p]:m-0 [&>p]:text-[#a12c2c]',
  hero: 'flex min-w-0 items-center justify-between gap-[22px] rounded-[15px] border border-[#e3e7ef] bg-[radial-gradient(ellipse_at_92%_10%,rgb(231_229_255/62%),transparent_36%),#fff] px-[25px] py-[23px] shadow-[0_2px_6px_rgb(15_23_42/3%)] max-[900px]:flex-col max-[900px]:items-start max-[620px]:rounded-xl max-[620px]:p-[15px]',
  identity: 'flex min-w-0 items-center gap-[17px] max-[620px]:items-start max-[620px]:gap-3',
  avatar:
    'grid size-[62px] shrink-0 place-items-center rounded-[18px] border border-[#dcd9ff] bg-gradient-to-br from-[#f3f1ff] to-[#e8eaff] text-[19px] font-extrabold tracking-[0.02em] text-[#5145bd] max-[620px]:size-12 max-[620px]:rounded-[14px] max-[620px]:text-[15px]',
  heading:
    'min-w-0 [&_h1]:mt-1 [&_h1]:mb-[9px] [&_h1]:truncate [&_h1]:text-[clamp(21px,2.2vw,27px)] [&_h1]:font-[760] [&_h1]:tracking-[-0.035em] [&_h1]:text-[#1e293b] max-[620px]:[&_h1]:mb-[7px] max-[620px]:[&_h1]:text-xl',
  eyebrow: 'text-[9px] font-extrabold tracking-[0.11em] text-[#7772bb]',
  badges: 'flex flex-wrap gap-1.5',
  badge:
    'inline-flex min-h-6 items-center rounded-full border px-[9px] py-1 text-[10px] leading-[1.2] font-bold whitespace-nowrap',
  badgeActive: 'border-[#b7efd1] bg-[#ecfdf5] text-[#047857]',
  badgeInactive: 'border-[#fed7aa] bg-[#fff7ed] text-[#c2410c]',
  badgeRole: 'border-[#dddaf9] bg-[#f5f4ff] text-[#5145bd]',
  badgeOnline: 'border-[#bfdbfe] bg-[#eff6ff] text-[#1d4ed8]',
  heroActions:
    'flex shrink-0 flex-wrap justify-end gap-2 max-[900px]:justify-start max-[620px]:w-full max-[620px]:[&>button]:flex-[1_1_140px]',
  btnSecondary: `${btnBase} border-[#dce1ea] bg-white text-[#334155] hover:not-disabled:border-[#c6c2f4] hover:not-disabled:bg-[#faf9ff]`,
  btnPrimary: `${btnBase} border-[#5145bd] bg-[#5145bd] text-white hover:not-disabled:border-[#41369f] hover:not-disabled:bg-[#41369f]`,
  btnDanger: `${btnBase} border-[#fecaca] bg-[#fffafa] text-[#b42318] hover:not-disabled:border-[#fca5a5] hover:not-disabled:bg-[#fff1f1]`,
  alertError:
    'flex items-center gap-[9px] rounded-[9px] border border-[#fecaca] bg-[#fff7f7] px-3 py-2.5 text-xs text-[#991b1b] [&>span]:flex-1 [&>button]:cursor-pointer [&>button]:border-0 [&>button]:bg-transparent [&>button]:text-lg [&>button]:leading-none [&>button]:text-inherit',
  alertSuccess:
    'flex items-center gap-[9px] rounded-[9px] border border-[#bbf7d0] bg-[#f0fdf4] px-3 py-2.5 text-xs text-[#166534] [&>span]:flex-1 [&>button]:cursor-pointer [&>button]:border-0 [&>button]:bg-transparent [&>button]:text-lg [&>button]:leading-none [&>button]:text-inherit',
  tabs: 'flex gap-1 overflow-x-auto rounded-xl border border-[#e5e8ef] bg-[#f7f8fb] p-[5px]',
  tab: 'inline-flex min-h-[37px] shrink-0 cursor-pointer items-center justify-center gap-2 rounded-lg border-0 bg-transparent px-[13px] py-2 text-[11px] font-bold whitespace-nowrap text-[#64748b] hover:bg-white hover:text-[#3730a3] max-[620px]:min-h-[35px] max-[620px]:px-2.5 max-[620px]:py-[7px] max-[620px]:[&_svg]:hidden',
  tabActive:
    'inline-flex min-h-[37px] shrink-0 cursor-pointer items-center justify-center gap-2 rounded-lg border-0 bg-white px-[13px] py-2 text-[11px] font-bold whitespace-nowrap text-[#4338a8] shadow-[0_1px_3px_rgb(15_23_42/10%)] max-[620px]:min-h-[35px] max-[620px]:px-2.5 max-[620px]:py-[7px] max-[620px]:[&_svg]:hidden',
  content: 'grid min-w-0 gap-[15px]',
  metrics: 'grid grid-cols-4 gap-2.5 max-[900px]:grid-cols-2 max-[620px]:gap-2',
  metric:
    'flex min-h-[78px] min-w-0 items-center gap-[11px] rounded-[11px] border border-[#e5e8ef] bg-white p-[13px] max-[620px]:min-h-[68px] max-[620px]:gap-2 max-[620px]:p-2.5 [&_p]:m-0 [&_p]:mb-1 [&_p]:text-[10px] [&_p]:font-semibold [&_p]:text-[#718096] max-[620px]:[&_p]:text-[9px] [&_strong]:text-[19px] [&_strong]:leading-[1.1] [&_strong]:text-[#1e293b] [&_strong]:tabular-nums max-[620px]:[&_strong]:text-[17px]',
  metricIcon: 'grid size-[35px] shrink-0 place-items-center rounded-[10px] max-[620px]:size-[30px]',
  columns: 'grid grid-cols-2 items-start gap-3.5 max-[620px]:grid-cols-1',
  card: 'min-w-0 rounded-[13px] border border-[#e3e7ef] bg-white p-[18px] shadow-[0_2px_5px_rgb(15_23_42/2%)] max-[620px]:rounded-xl max-[620px]:p-[15px]',
  editCard:
    'min-w-0 rounded-[13px] border border-[#dcd9ff] bg-[#fdfdff] p-[18px] shadow-[0_2px_5px_rgb(15_23_42/2%)] max-[620px]:rounded-xl max-[620px]:p-[15px]',
  sectionHeading:
    'mb-[15px] flex items-start justify-between gap-3 [&>div]:flex [&>div]:min-w-0 [&>div]:items-center [&>div]:gap-[9px] [&_h2]:m-0 [&_h2]:text-sm [&_h2]:font-[750] [&_h2]:tracking-[-0.01em] [&_h2]:text-[#263248] [&>p]:mt-[3px] [&>p]:mb-0 [&>p]:text-[11px] [&>p]:leading-normal [&>p]:text-[#64748b] [&>a]:shrink-0 [&>a]:text-[10px] [&>a]:font-bold [&>a]:text-[#5145bd] [&>a]:no-underline [&>a:hover]:text-[#3730a3] [&>a:hover]:underline',
  sectionIcon:
    'grid size-[31px] shrink-0 place-items-center rounded-[9px] border border-[#e2defb] bg-[#f5f4ff] text-[#6258c9]',
  textBtn:
    'shrink-0 cursor-pointer border-0 bg-transparent p-0 text-[10px] font-bold text-[#5145bd] hover:text-[#3730a3] hover:underline',
  details:
    'm-0 grid gap-0 [&>div]:grid [&>div]:grid-cols-[minmax(120px,0.8fr)_minmax(0,1.2fr)] [&>div]:gap-3 [&>div]:border-b [&>div]:border-[#f0f2f6] [&>div]:py-[11px] [&>div:last-child]:border-b-0 max-[620px]:[&>div]:grid-cols-[minmax(105px,0.8fr)_minmax(0,1.2fr)] max-[620px]:[&>div]:gap-2 [&_dt]:text-[11px] [&_dt]:text-[#778398] [&_dd]:m-0 [&_dd]:flex [&_dd]:min-w-0 [&_dd]:items-center [&_dd]:gap-1.5 [&_dd]:text-[11px] [&_dd]:font-[650] [&_dd]:text-[#344054] [&_dd]:wrap-anywhere [&_dd>svg]:shrink-0 [&_dd>svg]:text-[#8178ce] [&_dd_a]:text-[#5145bd] [&_dd_a]:no-underline [&_dd_a:hover]:underline',
  memberList:
    'mt-1.5 mb-3.5 grid gap-0.5 border-t border-[#f0f2f6] pt-[9px] [&_a]:flex [&_a]:min-w-0 [&_a]:items-center [&_a]:gap-[9px] [&_a]:px-0.5 [&_a]:py-1.5 [&_a]:text-[11px] [&_a]:font-[650] [&_a]:text-[#334155] [&_a]:no-underline [&_a:hover]:text-[#5145bd] [&_small]:mt-0.5 [&_small]:block [&_small]:text-[9px] [&_small]:font-medium [&_small]:text-[#8994a6]',
  memberAvatar:
    'grid size-7 shrink-0 place-items-center rounded-[9px] bg-[#f1f5f9] text-[9px] font-extrabold text-[#64748b]',
  scopeList:
    'grid gap-2 border-t border-[#f0f2f6] pt-3 [&>span]:text-[10px] [&>span]:font-[650] [&>span]:text-[#778398] [&>div]:flex [&>div]:flex-wrap [&>div]:gap-1.5 [&>p]:m-0 [&>p]:text-[10px] [&>p]:leading-[1.55] [&>p]:text-[#78859a]',
  category:
    'rounded-[7px] border border-[#e6e3fb] bg-[#f8f7ff] px-2 py-[5px] text-[10px] font-[650] text-[#5145bd]',
  hint: 'm-0 text-[10px] leading-[1.55] text-[#78859a]',
  form: 'grid grid-cols-2 gap-3 max-[620px]:grid-cols-1 [&_label]:grid [&_label]:min-w-0 [&_label]:gap-1.5 [&_label>span]:text-[10px] [&_label>span]:font-bold [&_label>span]:text-[#556176] [&_input]:min-h-[37px] [&_input]:w-full [&_input]:rounded-lg [&_input]:border [&_input]:border-[#dbe1ea] [&_input]:bg-white [&_input]:px-2.5 [&_input]:py-2 [&_input]:text-[11px] [&_input]:text-[#263248] [&_input]:outline-none [&_input:focus]:border-[#8980e0] [&_input:focus]:shadow-[0_0_0_3px_rgb(101_88_210/11%)]',
  count: 'shrink-0 rounded-[7px] bg-[#f4f5f8] px-2 py-[5px] text-[9px] font-bold text-[#667085]',
  workList: 'grid',
  workItem:
    'grid grid-cols-[31px_minmax(0,1fr)_auto_auto] items-start gap-3 border-b border-[#edf0f5] py-[15px] last:border-b-0 max-[620px]:grid-cols-[28px_minmax(0,1fr)] max-[620px]:gap-[9px] [&>time]:text-[9px] [&>time]:whitespace-nowrap [&>time]:text-[#8994a6] max-[620px]:[&>time]:col-start-2 max-[620px]:[&>time]:justify-self-start',
  workMarker: 'grid size-[31px] place-items-center rounded-[9px] max-[620px]:size-7',
  workMain:
    'min-w-0 [&_h3]:mt-px [&_h3]:mb-1 [&_h3]:text-xs [&_h3]:font-[750] [&_h3]:text-[#263248] [&>p]:m-0 [&>p]:text-[10px] [&>p]:leading-normal [&>p]:text-[#718096] [&_blockquote]:mt-2 [&_blockquote]:mb-0 [&_blockquote]:border-l-2 [&_blockquote]:border-[#c9c4f4] [&_blockquote]:bg-[#fafaff] [&_blockquote]:px-[9px] [&_blockquote]:py-[7px] [&_blockquote]:text-[10px] [&_blockquote]:leading-normal [&_blockquote]:text-[#596579]',
  workMeta:
    'mt-2 flex flex-wrap gap-1.5 [&>span]:rounded-md [&>span]:bg-[#f5f6f9] [&>span]:px-[7px] [&>span]:py-1 [&>span]:text-[9px] [&>span]:text-[#69758a]',
  empty:
    'grid justify-items-center gap-[7px] px-4 py-[38px] text-center text-[#8792a4] [&>svg]:mb-1 [&>svg]:text-[#a19bdc] [&>strong]:text-xs [&>strong]:text-[#48556b] [&>span]:text-[10px]',
  roleCurrent:
    'flex items-center justify-between gap-[15px] rounded-[10px] border border-[#eceef4] bg-[#fafbfc] p-[13px] [&>div]:grid [&>div]:gap-[5px] [&>div>span]:text-[10px] [&>div>span]:text-[#7a8699] [&>div>strong]:text-[13px] [&>div>strong]:text-[#2f3b50]',
  roleEditor:
    'mt-[13px] grid grid-cols-[minmax(0,1fr)_auto] items-end gap-2.5 max-[620px]:grid-cols-1 max-[620px]:[&>button]:justify-self-start [&_label]:grid [&_label]:min-w-0 [&_label]:gap-1.5 [&_label>span]:text-[10px] [&_label>span]:font-bold [&_label>span]:text-[#556176] [&_select]:min-h-[37px] [&_select]:w-full [&_select]:rounded-lg [&_select]:border [&_select]:border-[#dbe1ea] [&_select]:bg-white [&_select]:px-2.5 [&_select]:py-2 [&_select]:text-[11px] [&_select]:text-[#263248] [&_select]:outline-none [&_select:focus]:border-[#8980e0] [&_select:focus]:shadow-[0_0_0_3px_rgb(101_88_210/11%)]',
  permToolbar:
    'my-3 flex items-center justify-between gap-2.5 border-y border-[#eff1f5] py-2.5 max-[620px]:flex-col max-[620px]:items-start',
  permGroups:
    'mt-3.5 grid grid-cols-2 gap-2.5 max-[620px]:grid-cols-1 [&_fieldset]:m-0 [&_fieldset]:min-w-0 [&_fieldset]:rounded-[9px] [&_fieldset]:border [&_fieldset]:border-[#e8ebf1] [&_fieldset]:p-[11px] [&_fieldset:disabled]:opacity-78 [&_legend]:px-[5px] [&_legend]:text-[10px] [&_legend]:font-[750] [&_legend]:text-[#48556b]',
  permList:
    'grid gap-[7px] [&_label]:flex [&_label]:min-w-0 [&_label]:items-center [&_label]:gap-[7px] [&_label]:text-[10px] [&_label]:leading-[1.35] [&_label]:text-[#596579] [&_input]:m-0 [&_input]:size-3.5 [&_input]:shrink-0 [&_input]:accent-[#5145bd] [&_label_span]:wrap-anywhere',
  password:
    'mt-[17px] border-t border-[#eff1f5] pt-3.5 [&_summary]:inline-flex [&_summary]:cursor-pointer [&_summary]:list-none [&_summary]:items-center [&_summary]:gap-[7px] [&_summary]:text-[11px] [&_summary]:font-bold [&_summary]:text-[#5145bd] [&_summary::-webkit-details-marker]:hidden',
  passwordForm:
    'mt-3 grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3 max-[620px]:grid-cols-1 [&_label]:grid [&_label]:min-w-0 [&_label]:gap-1.5 [&_label>span]:text-[10px] [&_label>span]:font-bold [&_label>span]:text-[#556176] [&_input]:min-h-[37px] [&_input]:w-full [&_input]:rounded-lg [&_input]:border [&_input]:border-[#dbe1ea] [&_input]:bg-white [&_input]:px-2.5 [&_input]:py-2 [&_input]:text-[11px] [&_input]:text-[#263248] [&_input]:outline-none [&_input:focus]:border-[#8980e0] [&_input:focus]:shadow-[0_0_0_3px_rgb(101_88_210/11%)]',
  readonly:
    'mt-3.5 mb-0 rounded-lg border border-[#e7eaf0] bg-[#f8fafc] px-[11px] py-2.5 text-[10px] leading-normal text-[#69758a]',
  timeline:
    'mt-4 mb-0 grid list-none gap-0 p-0 [&_li]:relative [&_li]:grid [&_li]:grid-cols-[18px_minmax(0,1fr)] [&_li]:gap-[11px] [&_li]:pb-[19px] [&_li:not(:last-child)]:before:absolute [&_li:not(:last-child)]:before:top-[11px] [&_li:not(:last-child)]:before:-bottom-px [&_li:not(:last-child)]:before:left-[7px] [&_li:not(:last-child)]:before:w-px [&_li:not(:last-child)]:before:bg-[#e6e9f0] [&_li:not(:last-child)]:before:content-[""]',
  timelineDot: 'z-[1] mt-px size-[15px] rounded-full border-4 border-[#eeecff] bg-[#7065d0]',
  timelineDotFailed: 'z-[1] mt-px size-[15px] rounded-full border-4 border-[#fee2e2] bg-[#dc2626]',
  timelineBody:
    'min-w-0 [&>p]:my-[5px] [&>p]:flex [&>p]:flex-wrap [&>p]:gap-x-2.5 [&>p]:gap-y-[5px] [&>p]:text-[10px] [&>p]:leading-normal [&>p]:text-[#718096] [&_time]:text-[9px] [&_time]:text-[#8a94a5]',
  timelineHeading:
    'flex flex-wrap items-center gap-2 [&>strong]:text-[11px] [&>strong]:text-[#344054]',
  eventResult: 'rounded-full px-1.5 py-[3px] text-[9px] font-bold',
} as const
