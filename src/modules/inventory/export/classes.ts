export const exportScrollbarClass =
  '[&::-webkit-scrollbar]:h-[10px] [&::-webkit-scrollbar]:w-[10px] [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:border-[3px] [&::-webkit-scrollbar-thumb]:border-transparent [&::-webkit-scrollbar-thumb]:bg-[#babbd1] [&::-webkit-scrollbar-thumb]:bg-clip-padding hover:[&::-webkit-scrollbar-thumb]:border-[2px] hover:[&::-webkit-scrollbar-thumb]:bg-[#8c90ab]'

export const exportModalClass =
  '!w-[min(920px,100%)] [--export-top:max(0px,calc(50dvh-385px))] self-start mt-[var(--export-top)] max-h-[calc(100dvh-40px-var(--export-top))] flex flex-col overflow-hidden !rounded-[16px] text-ink-primary text-[13px] focus:outline-none [&>.modal-header]:flex-none [&>.modal-header]:px-6 [&>.modal-header]:py-4 [&>.modal-header]:border-b [&>.modal-header]:border-surface-border max-[560px]:[&>.modal-header]:px-[14px] max-[560px]:[&>.modal-header]:py-3 [&>.modal-header_h2]:text-[18px] [&>.modal-header_h2]:font-bold [&_button:focus-visible]:outline-2 [&_button:focus-visible]:outline-brand-primary [&_button:focus-visible]:outline-offset-2 [&_input:focus-visible]:outline-2 [&_input:focus-visible]:outline-brand-primary [&_input:focus-visible]:outline-offset-2 [&_select:focus-visible]:outline-2 [&_select:focus-visible]:outline-brand-primary [&_select:focus-visible]:outline-offset-2'

export const exportFieldClass =
  'flex flex-col gap-[7px] min-w-0 text-[13px] font-semibold text-[#45465c]'

export const exportControlInputClass =
  'border border-[var(--control-border)] rounded-[9px] h-[39px] px-[10px] w-full min-w-0 text-[13px] font-medium text-ink-primary bg-white text-ellipsis'

export const exportNativeSelectClass = `${exportControlInputClass} appearance-auto bg-none leading-normal`

export const exportSelectWrapClass =
  'relative flex items-center [&>svg:first-child]:absolute [&>svg:first-child]:left-3 [&>svg:first-child]:text-[#73778f] [&>svg:first-child]:pointer-events-none max-[740px]:[&>svg:first-child]:hidden [&>svg:last-child]:absolute [&>svg:last-child]:right-[11px] [&>svg:last-child]:text-[#73778f] [&>svg:last-child]:pointer-events-none max-[370px]:[&>svg:last-child]:right-[3px]'

export const exportIconSelectClass = `${exportControlInputClass} pl-[37px] pr-[31px] cursor-pointer appearance-none bg-none max-[740px]:pl-[10px] max-[370px]:pl-[6px] max-[370px]:pr-[18px] max-[370px]:text-[12px]`

export const exportActionButtonBase =
  'inline-flex items-center justify-center gap-[6px] rounded-[8px] min-h-[34px] px-[10px] py-[5px] text-[#50536a] text-[12.5px] font-semibold'

export const exportToolbarButtonClass = `${exportActionButtonBase} bg-white border border-surface-border hover:border-[#c8c3fb] hover:text-brand-primary hover:bg-brand-primary-light aria-[expanded=true]:border-[#c8c3fb] aria-[expanded=true]:text-brand-primary aria-[expanded=true]:bg-brand-primary-light max-[560px]:flex-[1_0_auto] max-[560px]:text-[12px] max-[560px]:p-1 max-[560px]:gap-1 max-[560px]:min-h-[38px] max-[560px]:[&_svg]:hidden`

export const exportCheckboxClass = 'w-4 h-4 m-0 shrink-0 accent-brand-primary'

export const exportColumnActionBtnClass =
  'h-7 px-[9px] border border-[#e2dfee] rounded-[7px] bg-[#faf9fd] text-[#4a455e] text-[11.5px] font-semibold cursor-pointer hover:not-disabled:border-[#bdb5ec] hover:not-disabled:bg-[#f3f0ff] hover:not-disabled:text-[#4137a8] disabled:opacity-45 disabled:cursor-not-allowed'

export const exportColumnRowClass =
  "relative flex items-center gap-[6px] min-h-[34px] py-[3px] pr-2 pl-1 border border-transparent rounded-[8px] bg-white cursor-grab select-none transition-[background,border-color,opacity] duration-120 ease-in-out active:cursor-grabbing hover:border-[#ebe7f8] hover:bg-[#f8f7fd] not-data-[checked=true]:opacity-80 not-data-[checked=true]:hover:opacity-92 data-[dragging=true]:opacity-45 data-[dragging=true]:border-[#b7aee9] data-[dragging=true]:bg-[#f2efff] data-[drop=before]:before:content-[''] data-[drop=before]:before:absolute data-[drop=before]:before:right-[6px] data-[drop=before]:before:left-[6px] data-[drop=before]:before:top-[-2px] data-[drop=before]:before:h-[2px] data-[drop=before]:before:rounded-full data-[drop=before]:before:bg-[#6357de] data-[drop=before]:before:shadow-[0_0_0_1px_rgba(99,87,222,0.2)] data-[drop=before]:before:pointer-events-none data-[drop=after]:after:content-[''] data-[drop=after]:after:absolute data-[drop=after]:after:right-[6px] data-[drop=after]:after:left-[6px] data-[drop=after]:after:bottom-[-2px] data-[drop=after]:after:h-[2px] data-[drop=after]:after:rounded-full data-[drop=after]:after:bg-[#6357de] data-[drop=after]:after:shadow-[0_0_0_1px_rgba(99,87,222,0.2)] data-[drop=after]:after:pointer-events-none group/colrow"

export const exportPreviewTabBtnClass =
  'whitespace-nowrap shrink-0 h-[30px] px-[11px] border border-transparent rounded-[7px] bg-transparent text-[#59546f] text-[12px] font-semibold cursor-pointer hover:bg-[#ece9f9] hover:text-[#352d6e] aria-[selected=true]:bg-brand-primary-light aria-[selected=true]:text-[#5246c9] max-[560px]:px-2'

export const exportEmptyClass =
  'flex items-center justify-center gap-2 px-4 py-6 min-h-[min(235px,34dvh)] text-[#6b6680] text-[12.5px] [&_p]:m-0'

export const exportTableScrollClass = `max-h-[min(290px,36dvh)] overscroll-x-contain overflow-auto ${exportScrollbarClass}`
