export const ciModalClass =
  'flex! max-h-[min(88dvh,46rem)]! w-[min(46rem,calc(100vw-2rem))]! flex-col! overflow-hidden! rounded-2xl! border border-[#e2e8f0] bg-white shadow-[0_24px_64px_rgba(15,23,42,0.18)] outline-none! focus:outline-none! [&>.modal-header]:shrink-0 [&>.modal-header]:border-b [&>.modal-header]:border-[#eef0f6] [&>.modal-header]:bg-white [&>.modal-header]:px-6 [&>.modal-header]:py-4 max-[640px]:[&>.modal-header]:px-4 [&>.modal-header_h2]:text-[16px] [&>.modal-header_h2]:font-bold [&>.modal-header_h2]:tracking-[-0.01em] [&>.modal-header_h2]:text-[#0f172a]'

export const ciBodyClass = 'flex min-h-0 flex-1 flex-col overflow-hidden text-[#1e293b]'

export const ciScrollClass =
  'flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-6 py-5 max-[640px]:px-4 max-[640px]:py-4'

export const ciFooterClass =
  'flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-[#eef0f6] bg-[#fafbfe] px-6 py-3.5 max-[640px]:px-4'

export const ciFieldClass =
  'flex min-w-0 flex-col gap-1.5 text-[12.5px] font-semibold text-[#334155] [&_select]:h-10 [&_select]:w-full [&_select]:min-w-0 [&_select]:items-center [&_select]:rounded-lg [&_select]:border [&_select]:border-[#dce1eb] [&_select]:bg-white [&_select]:px-3 [&_select]:text-[13px] [&_select]:font-medium [&_select]:text-[#0f172a] [&_select]:transition-colors [&_select:hover]:border-[#b9c2d4] [&_select:focus-visible]:border-[#574bc9] [&_select:focus-visible]:shadow-[0_0_0_3px_rgba(87,75,201,0.12)] [&_select:focus-visible]:outline-none'

export const ciDropzoneClass = (dragging: boolean, hasFile: boolean) =>
  `relative flex flex-col items-center justify-center gap-2 rounded-xl border-[1.5px] border-dashed px-5 py-6 text-center transition-colors ${
    dragging
      ? 'border-[#574bc9] bg-[#f5f3ff]'
      : hasFile
        ? 'border-[#c7d2fe] bg-[#fafaff]'
        : 'border-[#cbd5e1] bg-[#f8fafc] hover:border-[#94a3b8] hover:bg-[#f4f6fb]'
  }`

export const ciNoteClass =
  'm-0 flex items-start gap-2 rounded-xl border border-[#e2e8f0] bg-[#f8fafc] px-3.5 py-2.5 text-[12.5px] leading-relaxed text-[#475569]'

export const ciErrorClass =
  'm-0 flex items-start gap-2 rounded-xl border border-[#fecdd3] bg-[#fff1f2] px-3.5 py-2.5 text-[12.5px] leading-relaxed text-[#be123c]'

export const ciTableWrapClass = 'max-h-60 overflow-auto rounded-xl border border-[#e2e8f0] bg-white'

export const ciTableClass =
  'w-full border-collapse text-left text-[12.5px] max-[640px]:min-w-[34rem] [&_th]:sticky [&_th]:top-0 [&_th]:z-[1] [&_th]:border-b [&_th]:border-[#e2e8f0] [&_th]:bg-[#f8fafc] [&_th]:px-3 [&_th]:py-2 [&_th]:text-[11.5px] [&_th]:font-semibold [&_th]:text-[#475569] [&_td]:border-b [&_td]:border-[#f1f5f9] [&_td]:px-3 [&_td]:py-2 [&_td]:align-top [&_td]:text-[#334155] [&_tr:last-child_td]:border-b-0'

export const ciRowSeverityClass: Record<string, string> = {
  warning: '[&_td]:bg-[#fffbeb]',
  error: '[&_td]:bg-[#fff1f2]',
}

export const ciBatchStatusTone: Record<string, string> = {
  pending_review: 'text-[#825a00]',
  approved: 'text-[#16794b]',
  rejected: 'text-[#a4262c]',
}
