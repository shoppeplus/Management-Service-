export const PC_BADGE_MODES: Record<string, string> = {
  bundle: 'bg-[#e8e6f5]! text-[#514587]!',
  preorder: 'bg-[#fff0d5]! text-[#865a13]!',
  gift: 'bg-[#fae7ed]! text-[#8a405d]!',
}

export const PC = {
  page: '@container p-[clamp(12px,2vw,28px)] text-[#252735] min-w-0 min-h-full bg-[#f7f8fa] [&_small]:text-[#60697d] [&_small]:text-xs [&_button:disabled]:opacity-55 [&_button:focus-visible]:outline-2 [&_button:focus-visible]:outline-[var(--primary)] [&_button:focus-visible]:-outline-offset-2 [&_select:focus-visible]:outline-2 [&_select:focus-visible]:outline-[var(--primary)] [&_select:focus-visible]:-outline-offset-2',
  heading:
    'flex items-center justify-between flex-wrap mb-[18px] gap-3.5 [&_h1]:text-[clamp(22px,2vw,28px)] [&_h1]:font-bold [&_h1]:tracking-[-0.035em]',
  headingActions:
    'flex flex-wrap gap-2 *:min-h-11 @min-[1090px]:*:min-h-10 @max-[620px]:w-full @max-[620px]:[&_button]:flex-1 @max-[620px]:[&_button]:px-[5px] @max-[620px]:[&_button]:gap-[5px] @max-[360px]:[&_button]:text-xs',
  secondary:
    'inline-flex items-center justify-center gap-2 py-[9px] px-3.5 border border-[var(--control-border)] rounded-lg bg-white text-[var(--text)] font-semibold hover:enabled:bg-[#f9faff] hover:enabled:border-[#b7bfd3]',
  primary:
    'flex items-center justify-center gap-2 bg-[var(--primary)] text-white py-[9px] px-3.5 rounded-lg font-semibold',
  notice:
    'bg-[#fff6f6] text-[#922c40] mb-4 [overflow-wrap:anywhere] rounded-[10px] p-5 [&_button]:underline [&_button]:underline-offset-[3px]',
  layout:
    'grid grid-cols-[minmax(216px,248px)_minmax(0,1fr)] gap-[18px] items-start @max-[1090px]:grid-cols-[minmax(0,1fr)]',
  side: "border border-[#e3e7ef] rounded-xl bg-white shadow-[0_2px_5px_#27345906] min-w-0 overflow-hidden p-3 @max-[1090px]:p-1 [&_header]:flex [&_header]:items-center [&_header]:gap-2 [&_header]:pt-1.5 [&_header]:px-[9px] [&_header]:pb-[15px] [&_header]:border-b [&_header]:border-[var(--border)] [&_header]:mb-3 [&_header_svg]:text-[var(--primary)] [&_h2]:text-base [&_h2]:font-[650] [&_ul]:p-0 [&_ul]:list-none [&_small]:bg-[#f2f4f8] [&_small]:rounded-md [&_small]:py-0.5 [&_small]:px-[7px] [&_small]:whitespace-nowrap [&_small]:tabular-nums [&_button[aria-current='true']]:bg-[var(--primary-light)] [&_button[aria-current='true']]:text-[var(--primary)] [&_button[aria-current='true']]:font-[650]",
  categoryToggle:
    "hidden @max-[1090px]:flex items-center gap-2 w-full min-h-11 px-2.5 text-sm font-semibold [&>svg]:shrink-0 [&_svg:last-child]:ml-auto aria-expanded:[&_svg:last-child]:rotate-90 @max-[1090px]:aria-[expanded='false']:[&+.pc-tree]:hidden",
  categoryTree:
    'pc-tree @max-[1090px]:[&_header]:hidden @max-[1090px]:[&>ul]:max-h-[190px] @max-[1090px]:[&>ul]:overflow-auto',
  all: 'flex items-center gap-2 w-full min-w-0 mt-[3px] p-2 text-left rounded-md text-[13px] min-h-10 hover:bg-[#f4f5fb] [&_small]:ml-auto [&[aria-current]_small]:text-[var(--primary)] [&[aria-current]_small]:bg-white',
  node: 'group/node flex items-center gap-0 w-full min-w-0 mt-[3px] rounded-lg hover:bg-[#f4f5fb] has-[[aria-current]]:bg-[var(--primary-light)] has-[[aria-current]]:text-[#5041bb] has-[[aria-current]]:[&_small]:text-[var(--primary)] has-[[aria-current]]:[&_small]:bg-white',
  child: 'pl-[25px]',
  branch:
    'flex items-center justify-between gap-2 w-full min-w-0 p-2 text-left rounded-md text-[13px] min-h-10 [overflow-wrap:anywhere]',
  icon: 'flex items-center justify-center gap-2 text-[#657088] w-8 h-[34px] shrink-0 rounded-[7px] hover:bg-[#f4f5fb] @max-[1090px]:min-w-9 @max-[1090px]:h-10',
  iconAction:
    '[@media(hover:hover)_and_(pointer:fine)]:opacity-0 [@media(hover:hover)_and_(pointer:fine)]:group-hover/node:opacity-100 [@media(hover:hover)_and_(pointer:fine)]:group-focus-within/node:opacity-100',
  expand: 'aria-expanded:[&_svg]:rotate-90',
  spacer: 'w-8 shrink-0',
  newCategory:
    'flex items-center justify-center gap-2 p-2 text-left rounded-md text-[13px] min-h-10 text-[var(--primary)] mt-3 border border-[#e3def9] font-semibold bg-[#faf9ff] w-full hover:bg-[var(--primary-light)]',
  work: '@container border border-[#e3e7ef] rounded-xl bg-white shadow-[0_2px_5px_#27345906] min-w-0 overflow-hidden [&_h2]:text-base [&_h2]:font-[650] [&>header]:flex [&>header]:items-center [&>header]:justify-between [&>header]:py-4 [&>header]:px-[18px] [&>header]:gap-3 [&>header]:flex-wrap @max-[1090px]:[&>header]:items-start @max-[820px]:[&>header]:items-stretch @max-[820px]:[&>header]:flex-col @max-[820px]:[&>header]:p-3.5',
  stockTabs:
    "grid grid-cols-[repeat(4,minmax(0,1fr))] border-b border-[var(--border)] @max-[620px]:grid-cols-[repeat(2,minmax(0,1fr))] [&_button]:py-[18px] [&_button]:px-5 [&_button]:gap-3.5 [&_button]:leading-[1.35] [&_button:not(:last-child)]:border-r [&_button:not(:last-child)]:border-[var(--border)] [&_button:hover]:bg-[#f4f5fb] [&_button[aria-pressed='true']]:bg-[#f7f6ff] [&_button[aria-pressed='true']]:shadow-[inset_0_-3px_var(--primary)] [&_button[aria-pressed='true']]:text-[var(--primary)] [&_button[aria-pressed='true']_strong]:text-inherit @max-[820px]:[&_button]:py-3.5 @max-[820px]:[&_button]:px-3 @max-[820px]:[&_button]:gap-2 @max-[620px]:[&_button:nth-child(-n+2)]:border-b @max-[620px]:[&_button:nth-child(-n+2)]:border-[var(--border)] @max-[620px]:[&_strong]:text-lg @max-[360px]:[&_button]:py-2.5 @max-[360px]:[&_button]:px-2 @max-[360px]:[&_button]:text-xs",
  search:
    'flex items-center gap-2 border border-[var(--control-border)] flex-[1_1_245px] max-w-[500px] min-h-10 rounded-lg py-[7px] px-2.5 text-[#696d7d] bg-[#fbfcfe] focus-within:border-[var(--primary)] focus-within:shadow-[0_0_0_3px_#574bc91c] @max-[820px]:w-full @max-[820px]:flex-auto @max-[820px]:max-w-none [&_input]:flex-1 [&_input]:border-0 [&_input]:min-w-0 [&_input]:bg-transparent [&_input::placeholder]:text-[#707b92] [&_input:focus-visible]:outline-none @max-[1090px]:[&_input]:w-full @max-[1090px]:[&_input]:text-base',
  tools:
    'flex items-center gap-2 @max-[820px]:grid @max-[820px]:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]',
  sort: "relative flex items-center gap-2 rounded-lg text-[#414e69] border border-[var(--control-border)] hover:bg-[#f9faff] hover:border-[#b7bfd3] has-[option:checked:not([value=''],[value='default'])]:bg-[#f7f5ff] has-[option:checked:not([value=''],[value='default'])]:text-[#5041bb] has-[option:checked:not([value=''],[value='default'])]:border-[#cfc7ff] [&_svg]:absolute [&_svg]:pointer-events-none [&_svg]:left-[11px] [&_svg:last-child]:left-auto [&_svg:last-child]:right-[9px] @max-[360px]:[&_svg:first-child]:hidden @max-[360px]:[&_svg:last-child]:right-1 [&_select:not([multiple])]:appearance-none [&_select:not([multiple])]:bg-transparent [&_select:not([multiple])]:border-0 [&_select:not([multiple])]:rounded-lg [&_select:not([multiple])]:min-h-[38px] [&_select:not([multiple])]:pr-[30px] [&_select:not([multiple])]:pl-[34px] [&_select:not([multiple])]:w-full [&_select:not([multiple])]:font-medium @max-[820px]:[&_select:not([multiple])]:min-w-0 @max-[820px]:[&_select:not([multiple])]:min-h-[42px] @max-[360px]:[&_select:not([multiple])]:pl-2 @max-[360px]:[&_select:not([multiple])]:text-xs @max-[360px]:[&_select:not([multiple])]:pr-5 supports-[appearance:base-select]:[&_select:not([multiple])::picker-icon]:hidden",
  tableScroll:
    'relative overflow-x-auto overscroll-x-contain focus-visible:outline-2 focus-visible:outline-[var(--primary)] focus-visible:-outline-offset-2',
  table:
    'border-collapse w-full text-[13px] text-left [&_thead]:text-[#566077] [&_thead]:bg-[#f6f8fb] [&_thead]:text-xs [&_th]:p-3.5 [&_th]:py-3 [&_th]:border-t [&_th]:border-[var(--border)] [&_th]:whitespace-nowrap [&_th]:font-[650] [&_th:first-child]:w-[32%] [&_th:first-child]:pl-[18px] [&_td]:p-3.5 [&_td]:border-t [&_td]:border-[var(--border)] [&_td]:whitespace-nowrap [&_td]:tabular-nums [&_td:first-child]:pl-[18px] [&_td:first-child]:whitespace-normal [&_td:first-child]:[overflow-wrap:anywhere] [&_tbody_tr:hover]:bg-[#f8f8fd] @min-[821px]:@max-[1050px]:has-[.pc-mkt]:[&_th]:px-1.5 @min-[821px]:@max-[1050px]:has-[.pc-mkt]:[&_td]:px-1.5 @min-[821px]:@max-[1050px]:has-[.pc-mkt]:[&_th]:whitespace-normal @min-[821px]:@max-[1050px]:has-[.pc-mkt]:[&_th:first-child]:w-[26%] @max-[820px]:block @max-[820px]:[&_tbody]:block @max-[820px]:[&_thead]:absolute @max-[820px]:[&_thead]:w-px @max-[820px]:[&_thead]:h-px @max-[820px]:[&_thead]:overflow-hidden @max-[820px]:[&_thead]:[clip-path:inset(50%)] @max-[820px]:[&_tr]:grid @max-[820px]:[&_tr]:relative @max-[820px]:[&_tr]:grid-cols-[repeat(2,minmax(0,1fr))] @min-[560px]:@max-[820px]:[&_tr]:grid-cols-[repeat(4,minmax(0,1fr))] @max-[820px]:[&_tr]:p-4 @max-[820px]:[&_tr]:gap-y-2.5 @max-[820px]:[&_tr]:gap-x-3.5 @max-[820px]:[&_tr]:border-t @max-[820px]:[&_tr]:border-[var(--border)] @max-[820px]:[&_tr_td]:p-0 @max-[820px]:[&_tr_td]:border-0 @max-[820px]:[&_tr_td]:min-w-0 @max-[820px]:[&_tr_td]:whitespace-normal @max-[820px]:[&_tr_td]:[overflow-wrap:anywhere] @max-[820px]:[&_tr_td]:text-left @max-[820px]:[&_td:first-child]:col-span-full @max-[820px]:[&_td:first-child]:pr-[42px] @max-[820px]:[&_td[data-label]]:before:content-[attr(data-label)] @max-[820px]:[&_td[data-label]]:before:block @max-[820px]:[&_td[data-label]]:before:text-[#60697d] @max-[820px]:[&_td[data-label]]:before:text-xs @max-[820px]:[&_td[data-label]]:before:font-normal @max-[820px]:[&_td[data-label]]:before:mb-[3px]',
  identity:
    'flex items-center gap-3 min-w-[156px] @max-[820px]:min-w-0 @max-[820px]:items-start [&>div]:min-w-0 [&_small]:block',
  photo:
    'pc-ph inline-grid place-items-center shrink-0 bg-[#f5f4fd] border border-[#e9e6fa] text-[var(--primary)] w-[42px] h-[42px] rounded-lg overflow-hidden [&_img]:w-full [&_img]:h-full [&_img]:object-cover',
  productName:
    'font-[650] text-left whitespace-normal text-sm text-[#22283b] [overflow-wrap:anywhere] hover:text-[var(--primary)]',
  variants: 'flex items-center gap-2 text-xs text-[var(--primary)]',
  modeCell:
    '@max-[820px]:col-span-full @max-[820px]:max-w-none @max-[820px]:pl-[54px] @max-[820px]:-mt-1.5',
  badge:
    'inline-block rounded-[5px] text-xs py-0.5 px-[7px] bg-[#edf3fc] text-[#375982] font-medium',
  numberCell: 'text-right @max-[820px]:text-left!',
  countCell:
    "text-right @max-[820px]:text-left! font-[650] text-[15px] [&_[data-level='ready']>span:first-child]:text-[#169568] [&_[data-level='low']]:text-[#99540a] [&_[data-level='out']]:text-[#bc3449]",
  marketCell:
    'pc-mkt max-w-[220px] @min-[821px]:@max-[1050px]:min-w-[86px] @max-[820px]:col-span-full @max-[820px]:max-w-none',
  shop: 'inline-block rounded-[5px] text-xs py-0.5 px-[7px] bg-[#edf1f5] text-[#344758] font-medium m-0.5 whitespace-normal [overflow-wrap:anywhere]',
  editCell:
    'w-[54px] @max-[820px]:absolute @max-[820px]:right-2.5 @max-[820px]:top-3 @max-[820px]:w-auto',
  editIcon:
    'flex items-center justify-center gap-2 text-[#657088] w-8 h-[34px] shrink-0 rounded-[7px] hover:bg-[#f4f5fb] hover:text-[var(--primary)] @max-[820px]:w-11 @max-[820px]:h-11',
  emptyState:
    'min-h-[260px] grid place-content-center justify-items-center gap-2 text-center text-[#696d7d] bg-white border-t border-[var(--border)] [&_strong]:text-[#252735] [&_strong]:text-[15px] [&_p]:max-w-[390px] [&_p]:m-0',
  emptyIcon:
    'grid w-12 h-12 place-items-center rounded-full text-[var(--primary)] bg-[var(--primary-light)] shadow-[0_0_0_8px_#f7f5fc] mb-1.5',
  productModal:
    'w-[min(760px,calc(100vw-32px))]! max-h-[min(840px,calc(100dvh-32px))]! overflow-auto border border-[#e4e0ef]! rounded-2xl! shadow-[0_24px_72px_#29203835]! max-[540px]:w-[calc(100vw-20px)]! max-[540px]:max-h-[calc(100dvh-20px)]! max-[540px]:rounded-xl! [&>.modal-header]:py-[18px] [&>.modal-header]:px-6 [&>.modal-header]:bg-[linear-gradient(110deg,#faf9ff,#fff_75%)] max-[540px]:[&>.modal-header]:py-[15px] max-[540px]:[&>.modal-header]:px-4 [&>.modal-header_h2]:text-[#39334e] [&>.modal-header_h2]:text-[17px]',
  categoryModal:
    'w-[min(520px,calc(100vw-32px))]! max-h-[min(720px,calc(100dvh-32px))]! border border-[#e4e0ef]! rounded-2xl! shadow-[0_24px_72px_#29203835]! max-[540px]:w-[calc(100vw-20px)]! max-[540px]:max-h-[calc(100dvh-20px)]! max-[540px]:rounded-xl! max-[540px]:[&>.modal-header]:py-[15px] max-[540px]:[&>.modal-header]:px-4',
  formBase:
    "grid gap-4 pt-5 px-6 pb-[18px] max-[540px]:p-4 min-w-0 [&_fieldset]:grid [&_fieldset]:gap-4 [&_fieldset]:min-w-0 [&_fieldset]:border-0 [&_fieldset]:p-0 [&_label]:grid [&_label]:gap-1.5 [&_label]:font-[550] [&_label]:text-[13px] [&_label]:leading-[1.4] [&_input]:min-h-[42px] [&_input]:py-[9px] [&_input]:px-[11px] [&_input]:border [&_input]:border-[#dfe1e9] [&_input]:rounded-lg [&_input]:w-full [&_input]:min-w-0 [&_input]:bg-white [&_input]:text-[#252735] [&_select]:min-h-[42px] [&_select]:py-[9px] [&_select]:px-[11px] [&_select]:border [&_select]:border-[#dfe1e9] [&_select]:rounded-lg [&_select]:w-full [&_select]:min-w-0 [&_select]:bg-white [&_select]:text-[#252735] [&_textarea]:min-h-[88px] [&_textarea]:resize-y [&_textarea]:py-[9px] [&_textarea]:px-[11px] [&_textarea]:border [&_textarea]:border-[#dfe1e9] [&_textarea]:rounded-lg [&_textarea]:w-full [&_textarea]:min-w-0 [&_textarea]:bg-white [&_textarea]:text-[#252735] [&_input[type='checkbox']]:w-4 [&_input[type='checkbox']]:h-4 [&_input[type='checkbox']]:min-h-0 [&_input[type='checkbox']]:accent-[var(--primary)] [&_button:disabled]:opacity-55 [&_[role='alert']]:text-[#993d26] [&_[role='alert']]:py-2.5 [&_[role='alert']]:px-3 [&_[role='alert']]:border [&_[role='alert']]:border-[#f1cdd2] [&_[role='alert']]:rounded-lg [&_[role='alert']]:bg-[#fff6f6] [&_footer]:flex [&_footer]:items-center [&_footer]:justify-end [&_footer]:flex-wrap [&_footer]:gap-2.5 [&_footer]:pt-[15px] [&_footer]:border-t [&_footer]:border-[#eceaf2] [&_footer>button]:min-h-10 [&_footer>button]:py-[9px] [&_footer>button]:px-4 [&_footer>button]:rounded-lg [&_footer>button:not(.pc-btn-p)]:text-[#5c586b] [&_footer>button:not(.pc-btn-p)]:no-underline [&_footer>button:not(.pc-btn-p):hover]:bg-[#f5f4fa]",
  productFormExtra:
    "[&_input:focus-visible]:border-[#8175df] [&_input:focus-visible]:outline-[3px] [&_input:focus-visible]:outline-[#8175df24] [&_input:focus-visible]:outline-offset-1 [&_select:focus-visible]:border-[#8175df] [&_select:focus-visible]:outline-[3px] [&_select:focus-visible]:outline-[#8175df24] [&_select:focus-visible]:outline-offset-1 [&_textarea:focus-visible]:border-[#8175df] [&_textarea:focus-visible]:outline-[3px] [&_textarea:focus-visible]:outline-[#8175df24] [&_textarea:focus-visible]:outline-offset-1 [&_details]:py-3 [&_details]:px-3.5 [&_details]:border [&_details]:border-[#e8e5f0] [&_details]:rounded-[10px] [&_details]:bg-[#faf9fd] [&_details[open]]:bg-white [&_summary]:flex [&_summary]:items-center [&_summary]:gap-[9px] [&_summary]:text-[#4a435f] [&_summary]:font-[650] [&_summary]:cursor-pointer [&_summary]:list-none [&_summary::-webkit-details-marker]:hidden [&_summary]:before:grid [&_summary]:before:w-[22px] [&_summary]:before:h-[22px] [&_summary]:before:place-items-center [&_summary]:before:rounded-md [&_summary]:before:bg-[#efedfa] [&_summary]:before:text-[var(--primary)] [&_summary]:before:content-['+'] [&_summary]:before:text-base [&_summary]:before:leading-none [&_details[open]>summary]:before:content-['−'] [&_details>label]:mt-[13px] [&_details>.pc-fgrid]:mt-[13px] [&_details>p]:mt-[13px] max-[540px]:[&_footer>button]:flex-1",
  checkLabel: 'flex! items-center! gap-2',
  fields:
    'pc-fgrid grid grid-cols-[repeat(2,minmax(0,1fr))] gap-y-4 gap-x-[18px] max-[540px]:grid-cols-1',
  recipe:
    'grid grid-cols-[minmax(0,1fr)_120px_auto] items-end gap-3 mt-3 max-[540px]:grid-cols-[minmax(0,1fr)]',
  drawer:
    'fixed! inset-[0_0_0_auto]! w-[min(600px,100vw)]! max-h-[100dvh]! rounded-l-[14px]! rounded-r-none! overflow-auto max-[540px]:rounded-none!',
  detail:
    "grid gap-3.5 min-w-0 [&_small]:text-[#60697d] [&_small]:text-xs [&_h3]:text-base [&_h3]:font-[650] [&_[role='alert']]:text-[#993d26] [&_nav]:flex [&_nav]:items-center [&_nav]:flex-wrap [&_nav]:border-b [&_nav]:border-[var(--border)] [&_nav]:gap-[3px] [&_nav_button]:p-[9px] [&_nav_button]:text-[13px] [&_nav_button]:flex [&_nav_button]:items-center [&_nav_button]:gap-1 [&_nav_button]:no-underline! [&_nav_button[aria-pressed='true']]:border-b-2 [&_nav_button[aria-pressed='true']]:border-[var(--primary)] [&_nav_button[aria-pressed='true']]:text-[var(--primary)] [&_section]:grid [&_section]:gap-3 [&_dl_div]:flex [&_dl_div]:justify-between [&_dl_div]:gap-3 [&_dl_div]:border-b [&_dl_div]:border-[var(--border)] [&_dl_div]:py-2 [&_dd]:font-semibold [&_button:not(.pc-btn-p)]:underline [&_button:not(.pc-btn-p)]:underline-offset-[3px]",
  detailHead:
    'flex items-center gap-2.5 flex-wrap [&_.pc-ph]:w-[70px] [&_.pc-ph]:h-[70px] [&_strong]:block',
  stock:
    '[&_label]:grid [&_label]:gap-1.5 [&_label]:font-[550] [&_label]:text-[13px] [&_label]:leading-[1.4] [&_input]:min-h-[42px] [&_input]:py-[9px] [&_input]:px-[11px] [&_input]:border [&_input]:border-[#dfe1e9] [&_input]:rounded-lg [&_input]:w-full [&_input]:min-w-0 [&_input]:bg-white [&_input]:text-[#252735] [&_form]:flex [&_form]:items-center [&_form]:gap-2.5 [&_form]:flex-wrap',
  link: 'flex items-center justify-between gap-3 flex-wrap border-b border-[var(--border)] py-2',
} as const
