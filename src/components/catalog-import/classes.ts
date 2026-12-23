export const ciModalClass =
  'w-[min(48rem,calc(100vw-2rem))] max-h-[min(44rem,calc(100dvh-2rem))] overflow-auto rounded-[1rem] border border-[#e2def1] shadow-[0_24px_70px_#211a3833] [&>.modal-header]:border-b-[#ece9f4] [&>.modal-header]:bg-[linear-gradient(110deg,#faf9ff,#fff_72%)] [&>.modal-header]:px-[1.35rem] [&>.modal-header]:py-[1.1rem] max-[640px]:[&>.modal-header]:px-[0.9rem] max-[640px]:[&>.modal-header]:py-4 [&>.modal-header_h2]:text-[1.05rem] [&>.modal-header_h2]:text-[#342d4c]'

export const ciBodyClass =
  'grid gap-4 px-[1.35rem] pt-[1.1rem] pb-5 text-[#29263a] max-[640px]:gap-[0.85rem] max-[640px]:p-[0.9rem] [&_.button]:min-h-[2.65rem] [&_.button]:rounded-[0.65rem] [&_.button]:font-[650] [&_.button-secondary]:border [&_.button-secondary]:border-[#dedbea] [&_.button-secondary]:bg-white [&_.button-secondary]:text-[#4b4560] [&_.button-secondary:hover:not(:disabled)]:border-[#bcb4e8] [&_.button-secondary:hover:not(:disabled)]:bg-[#f8f7ff]'

export const ciStepClass =
  'grid gap-[0.9rem] [&_label]:grid [&_label]:gap-[0.45rem] [&_label]:text-[0.88rem] [&_label]:font-[650] [&_label]:text-[#39364a] [&_input]:min-h-11 [&_input]:rounded-[0.65rem] [&_input]:border [&_input]:border-[#dcd9e7] [&_input]:bg-white [&_input]:px-3 [&_input]:py-[0.55rem] [&_input]:text-inherit [&_input:focus-visible]:border-[#8276e4] [&_input:focus-visible]:outline-3 [&_input:focus-visible]:outline-offset-[1px] [&_input:focus-visible]:outline-[#8276e426] [&_select]:min-h-11 [&_select]:rounded-[0.65rem] [&_select]:border [&_select]:border-[#dcd9e7] [&_select]:bg-white [&_select]:px-3 [&_select]:py-[0.55rem] [&_select]:text-inherit [&_select:focus-visible]:border-[#8276e4] [&_select:focus-visible]:outline-3 [&_select:focus-visible]:outline-offset-[1px] [&_select:focus-visible]:outline-[#8276e426]'

export const ciNoteClass =
  'm-0 flex items-start gap-2 rounded-[0.7rem] border border-[#eeebf6] bg-[#f8f7fc] px-[0.9rem] py-[0.8rem] leading-[1.55] text-[#555267]'

export const ciWarningClass =
  'm-0 flex items-start gap-2 rounded-[0.7rem] border border-[#f2dfad] bg-[#fff9e9] px-[0.9rem] py-[0.8rem] leading-[1.55] text-[#704c00]'

export const ciErrorClass =
  'm-0 flex items-start gap-2 rounded-[0.7rem] border border-[#f3c9ce] bg-[#fff5f5] px-[0.9rem] py-[0.8rem] leading-[1.55] text-[#a12634]'

export const ciTableWrapClass =
  'max-h-80 overflow-auto rounded-[0.6rem] border border-surface-border'

export const ciTableClass =
  'w-full border-collapse text-[0.82rem] max-[640px]:min-w-[38rem] [&_th]:sticky [&_th]:top-0 [&_th]:border-b [&_th]:border-surface-border [&_th]:bg-[#f7f6fb] [&_th]:p-[0.55rem] [&_th]:text-left [&_th]:align-top [&_th]:font-bold [&_th]:text-[#403b53] [&_td]:border-b [&_td]:border-surface-border [&_td]:p-[0.55rem] [&_td]:text-left [&_td]:align-top'

export const ciRowSeverityClass: Record<string, string> = {
  warning: '[&_td]:bg-[#fffaf0]',
  error: '[&_td]:bg-[#fff4f3]',
}

export const ciBatchStatusTone: Record<string, string> = {
  pending_review: 'text-[#825a00]',
  approved: 'text-[#16794b]',
  rejected: 'text-[#a4262c]',
}
