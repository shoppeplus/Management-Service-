export const marketSurfaceClass = 'rounded-[12px] border border-[#e6e8ef] bg-white'

export const marketCardClass = `${marketSurfaceClass} min-w-0 p-5 max-[680px]:p-[15px]`

export const marketHeadingClass = 'flex min-w-0 items-start gap-3'

export const marketIconClass =
  'grid h-[38px] w-[38px] shrink-0 place-items-center rounded-[10px] bg-[#f1effb] text-[#7160a7]'

export const marketHeadingTitleClass = 'm-0 text-[14px] font-bold text-[#3c4154]'

export const marketHeadingDescClass = 'mt-[5px] text-[11px] leading-[1.65] text-[#747b8e]'

export const marketAlertClass =
  'mb-[17px] flex items-start gap-[10px] rounded-[9px] border border-[#efd6b1] bg-[#fff9ee] px-[15px] py-3 text-[12px] leading-[1.65] text-[#845b26] [&_p]:m-0 [&_svg]:mt-[1px] [&_svg]:shrink-0'

export const marketFormClass =
  'flex flex-col gap-[14px] [&_label]:flex [&_label]:min-w-0 [&_label]:flex-col [&_label]:gap-[7px] [&_label]:text-[11px] [&_label]:font-[650] [&_label]:text-[#55596d] [&_input]:min-h-10 [&_input]:w-full [&_input]:rounded-[7px] [&_input]:border [&_input]:border-[#dfe1ea] [&_input]:bg-white [&_input]:px-[11px] [&_input]:py-[10px] [&_input]:text-[12px] [&_input]:font-normal [&_input]:text-[#3c4154] [&_input:focus]:border-[#8976bd] [&_input:focus]:outline-2 [&_input:focus]:outline-[#8976bd33] [&_textarea]:min-h-[108px] [&_textarea]:w-full [&_textarea]:resize-y [&_textarea]:rounded-[7px] [&_textarea]:border [&_textarea]:border-[#dfe1ea] [&_textarea]:bg-white [&_textarea]:px-[11px] [&_textarea]:py-[10px] [&_textarea]:text-[12px] [&_textarea]:leading-[1.65] [&_textarea]:font-normal [&_textarea]:text-[#3c4154] [&_textarea:focus]:border-[#8976bd] [&_textarea:focus]:outline-2 [&_textarea:focus]:outline-[#8976bd33]'

export const marketDotTone: Record<string, string> = {
  completed: 'bg-[#4a9a70]',
  failed: 'bg-[#d0786a]',
  running: 'bg-[#c5934a]',
}

export const marketStatusTone: Record<string, string> = {
  completed: 'bg-[#eaf6ef] text-[#337a55]',
  failed: 'bg-[#fff0ed] text-[#a54b3d]',
  running: 'bg-[#fff6e8] text-[#966b2e]',
}
