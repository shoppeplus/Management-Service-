export const tjlPriorityTone: Record<string, string> = {
  urgent: 'bg-[#fff1f2] text-[#be123c]',
  high: 'bg-[#fffbeb] text-[#b45309]',
  low: 'bg-[#f1f5f9] text-[#475569]',
}

export const tjlStatusBorderTone: Record<string, string> = {
  pending: 'border-l-[#d97706]',
  in_progress: 'border-l-[#2563eb]',
  completed: 'border-l-[#059669]',
  failed: 'border-l-[#dc2626]',
}

export const tjlStatusBadgeTone: Record<string, string> = {
  pending: 'border-[#fde68a] bg-[#fffbeb] text-[#b45309]',
  in_progress: 'border-[#bfdbfe] bg-[#eff6ff] text-[#1d4ed8]',
  completed: 'border-[#a7f3d0] bg-[#ecfdf5] text-[#047857]',
  failed: 'border-[#fecdd3] bg-[#fff1f2] text-[#be123c]',
}

export const teamAssignmentTableClass =
  'w-full min-w-[620px] table-fixed border-separate border-spacing-0 text-left [&_th]:border-b [&_th]:border-[#e4e6ed] [&_th]:bg-[#f7f8fb] [&_th]:px-[14px] [&_th]:py-[10px] [&_th]:text-[12px] [&_th]:font-semibold [&_th]:text-ink-secondary [&_th:first-child]:w-[40%] [&_th:nth-child(2)]:w-[22%] [&_th:last-child]:w-[38%] [&_td]:border-b [&_td]:border-[#edf0f4] [&_td]:px-[14px] [&_td]:py-3 [&_td]:text-[13px] [&_td]:text-[#3f4654] [&_tbody_tr:last-child_td]:border-b-0 [&_tbody_tr:hover]:bg-[#fafaff] max-[640px]:[&_th]:p-[10px] max-[640px]:[&_td]:p-[10px]'

const actionBase =
  'inline-flex min-h-9 cursor-pointer items-center justify-center gap-[7px] whitespace-nowrap rounded-lg px-[13px] py-[7px] text-[13px] leading-[1.2] font-[550] no-underline transition-[background-color,border-color,color,box-shadow] duration-160 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#574bc9]'

export const TJ = {
  page: 'mx-auto box-border w-full max-w-[1480px] space-y-5 px-7 pt-6 pb-9 text-[#0f172a] max-[767px]:px-4 max-[767px]:pt-4 max-[767px]:pb-7 max-[420px]:px-3 max-[420px]:pt-3 max-[420px]:pb-6 motion-reduce:[&_*]:transition-none!',
  header:
    'flex flex-wrap items-end justify-between gap-4 pb-1 max-[767px]:flex-col max-[767px]:items-start',
  headingCopy: 'min-w-[240px] flex-[1_1_320px] max-[767px]:basis-auto',
  titleRow: 'flex flex-wrap items-center gap-2.5',
  title:
    'm-0 text-[clamp(22px,1.9vw,26px)] leading-[1.2] font-bold tracking-[-0.03em] text-[#0f172a] max-[420px]:text-[21px]',
  tier: 'inline-flex items-center gap-[5px] rounded-full border border-[#e0e7ff] bg-[#eef2ff] px-[9px] py-[3px] text-[11px] font-semibold tracking-[0.04em] text-[#4f46e5] uppercase',
  description: 'mt-[5px] mb-0 max-w-[680px] text-[13px] leading-normal text-[#475569]',
  actions:
    'flex max-w-full flex-wrap items-center justify-end gap-2 max-[767px]:justify-start max-[420px]:w-full',
  btnPrimary: `${actionBase} max-[420px]:flex-1 border border-transparent bg-[#574bc9] text-white shadow-[0_1px_3px_rgba(87,75,201,0.25)] hover:not-disabled:bg-[#483db8] hover:not-disabled:shadow-[0_4px_10px_rgba(87,75,201,0.28)] disabled:cursor-not-allowed disabled:border-[#e2e8f0] disabled:bg-[#f1f5f9] disabled:text-[#64748b] disabled:opacity-100 disabled:shadow-none`,
  btnSecondary: `${actionBase} max-[420px]:flex-1 border border-[#e2e8f0] bg-white text-[#334155] shadow-[0_1px_2px_rgba(15,23,42,0.04)] hover:not-disabled:border-[#cbd5e1] hover:not-disabled:bg-[#f8fafc] hover:not-disabled:text-[#0f172a]`,
  btnIcon: `${actionBase} w-9 shrink-0 px-0! border border-[#e2e8f0] bg-white text-[#334155] shadow-[0_1px_2px_rgba(15,23,42,0.04)] hover:not-disabled:border-[#cbd5e1] hover:not-disabled:bg-[#f8fafc] hover:not-disabled:text-[#0f172a] disabled:cursor-wait disabled:opacity-60`,
  btnGhost: `${actionBase} max-[420px]:flex-1 max-[420px]:border-[#e2e8f0] max-[420px]:bg-white border border-transparent bg-transparent text-[#64748b] hover:bg-[#fff1f2] hover:text-[#be123c]`,
  summaryBar:
    'grid grid-cols-[repeat(4,minmax(0,1fr))_minmax(210px,1.25fr)] overflow-hidden rounded-xl border border-[#e2e8f0] bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] max-[960px]:grid-cols-2',
  statCell:
    'relative flex min-w-0 cursor-pointer flex-col items-start justify-between gap-2 border-0 border-r border-[#f1f5f9] bg-transparent px-[18px] py-[15px] text-left transition-colors duration-150 hover:bg-[#f8fafc] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#574bc9] max-[960px]:border-b max-[960px]:border-b-[#f1f5f9]',
  statCellActive:
    'relative flex min-w-0 cursor-pointer flex-col items-start justify-between gap-2 border-0 border-r border-[#f1f5f9] bg-[#f5f3ff] px-[18px] py-[15px] text-left transition-colors duration-150 after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-[#574bc9] after:content-[""] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#574bc9] max-[960px]:border-b max-[960px]:border-b-[#f1f5f9]',
  statRate:
    'relative flex min-w-0 flex-col items-start justify-between gap-2 px-[18px] py-[15px] text-left max-[960px]:col-span-full',
  statLabel: 'inline-flex items-center gap-[7px] text-[12.5px] font-[550] text-[#475569]',
  statDot: 'size-[7px] shrink-0 rounded-full',
  statValue: 'text-2xl leading-[1.1] font-bold tracking-[-0.03em] text-[#0f172a] tabular-nums',
  statRateTop: 'flex w-full items-center justify-between gap-2',
  statRatio: 'text-xs font-semibold text-[#64748b] tabular-nums',
  statRateBody: 'flex w-full items-center gap-3',
  progressTrack:
    'block h-1.5 flex-1 overflow-hidden rounded-full bg-[#e2e8f0] [&>span]:block [&>span]:h-full [&>span]:rounded-full [&>span]:bg-[#574bc9] [&>span]:transition-[width] [&>span]:duration-250',
  tabs: 'flex items-center gap-1 overflow-x-auto border-b border-[#e2e8f0]',
  tab: 'relative inline-flex cursor-pointer items-center gap-[7px] border-0 bg-transparent px-3.5 pt-2.5 pb-[11px] text-[13.5px] font-[550] whitespace-nowrap text-[#475569] transition-colors duration-150 hover:text-[#0f172a] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#574bc9]',
  tabActive:
    'relative inline-flex cursor-pointer items-center gap-[7px] border-0 bg-transparent px-3.5 pt-2.5 pb-[11px] text-[13.5px] font-[650] whitespace-nowrap text-[#574bc9] after:absolute after:inset-x-0 after:-bottom-px after:h-0.5 after:rounded-t-xs after:bg-[#574bc9] after:content-[""] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#574bc9]',
  tabCount:
    'rounded-full bg-[#f1f5f9] px-[7px] py-px text-[11.5px] font-semibold text-[#475569] tabular-nums',
  tabCountActive:
    'rounded-full bg-[#eef2ff] px-[7px] py-px text-[11.5px] font-semibold text-[#574bc9] tabular-nums',
  modalForm: 'modal-body flex flex-col gap-[18px]',
  modalGrid: 'grid grid-cols-2 gap-3.5 max-[767px]:grid-cols-1',
  field:
    'flex min-w-0 flex-col gap-1.5 text-[12.5px] font-semibold text-[#334155] [&_em]:text-[#dc2626] [&_em]:not-italic [&_input]:min-h-10 [&_input]:w-full [&_input]:rounded-lg [&_input]:border [&_input]:border-[#e2e8f0] [&_input]:bg-white [&_input]:px-3 [&_input]:py-2 [&_input]:text-[13px] [&_input]:font-[450] [&_input]:text-[#0f172a] [&_input:focus]:border-[#574bc9] [&_input:focus]:shadow-[0_0_0_3px_rgba(87,75,201,0.14)] [&_input:focus]:outline-none [&_select]:min-h-10 [&_select]:w-full [&_select]:rounded-lg [&_select]:border [&_select]:border-[#e2e8f0] [&_select]:bg-white [&_select]:px-3 [&_select]:py-2 [&_select]:text-[13px] [&_select]:font-[450] [&_select]:text-[#0f172a] [&_select:focus]:border-[#574bc9] [&_select:focus]:shadow-[0_0_0_3px_rgba(87,75,201,0.14)] [&_select:focus]:outline-none [&_textarea]:min-h-[88px] [&_textarea]:w-full [&_textarea]:resize-y [&_textarea]:rounded-lg [&_textarea]:border [&_textarea]:border-[#e2e8f0] [&_textarea]:bg-white [&_textarea]:px-3 [&_textarea]:py-2 [&_textarea]:text-[13px] [&_textarea]:font-[450] [&_textarea]:text-[#0f172a] [&_textarea:focus]:border-[#574bc9] [&_textarea:focus]:shadow-[0_0_0_3px_rgba(87,75,201,0.14)] [&_textarea:focus]:outline-none',
  modalActions: 'flex justify-end gap-2 border-t border-[#f1f5f9] pt-3',
} as const
