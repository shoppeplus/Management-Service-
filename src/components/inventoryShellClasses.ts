export const INV = {
  page: 'inventory-page text-[#37394e] [&_:focus-visible]:outline-2 [&_:focus-visible]:outline-offset-[3px] [&_:focus-visible]:outline-[#8a75c1] [&_[hidden]]:hidden!',
  actions:
    'inv-actions flex flex-wrap items-center gap-2 [&_.button]:inline-flex [&_.button]:items-center [&_.button]:gap-[5px]',
  formActions:
    'inv-actions flex flex-wrap items-center justify-end gap-2 border-t border-[#efeff5] pt-[15px] [&_.button]:inline-flex [&_.button]:items-center [&_.button]:gap-[5px]',
  error:
    'mb-4 flex items-start gap-[9px] rounded-lg border border-[#f3d1c9] bg-[#fff2ef] px-4 py-[13px] text-xs leading-[1.6] break-words text-[#9e382b] [&>svg]:mt-0.5 [&>svg]:shrink-0',
  formError:
    'm-0 flex items-start gap-[9px] rounded-lg border border-[#f3d1c9] bg-[#fff2ef] px-4 py-[13px] text-xs leading-[1.6] break-words text-[#9e382b] [&>svg]:mt-0.5 [&>svg]:shrink-0',
  success:
    'mb-4 flex items-start gap-[9px] rounded-lg border border-[#cae9d7] bg-[#edf9f2] px-4 py-[13px] text-xs leading-[1.6] break-words text-[#25704a] [&>svg]:mt-0.5 [&>svg]:shrink-0',
  note: 'my-2.5 mb-5 text-[11px] leading-[1.7] text-[#777d91]',
  formNote: 'm-0 text-[11px] leading-[1.7] text-[#777d91]',
  panelNote: 'mx-5 my-3.5 text-[11px] leading-[1.7] text-[#777d91]',
  panel:
    'mb-5 min-w-0 overflow-hidden rounded-[10px] border border-[#e4e6ef] bg-white [&>header]:flex [&>header]:items-center [&>header]:justify-between [&>header]:gap-3.5 [&>header]:border-b [&>header]:border-[#f0f0f5] [&>header]:px-5 [&>header]:py-[18px] max-[700px]:[&>header]:flex-col max-[700px]:[&>header]:items-start max-[700px]:[&>header]:p-[15px] [&_h2]:m-0 [&_h2]:text-[13px] [&_h2]:font-[650] [&_.button]:px-2.5 [&_.button]:py-2 [&_.button]:text-xs',
  sectionTitle: 'min-w-0 [&>p]:mt-1.5 [&>p]:mb-0',
  tableScroll: 'max-w-full overflow-x-auto',
  table:
    'inv-table w-full border-collapse text-left text-[13px] tabular-nums max-[700px]:min-w-[580px] [&_th]:bg-[#fbfbfe] [&_th]:px-[18px] [&_th]:py-[13px] [&_th]:text-[11px] [&_th]:font-semibold [&_th]:tracking-[0.4px] [&_th]:whitespace-nowrap [&_th]:text-(--secondary-text) max-[700px]:[&_th]:p-3 [&_td]:border-t [&_td]:border-[#f0f1f6] [&_td]:px-[18px] [&_td]:py-[15px] [&_td]:align-middle [&_td]:leading-[1.6] max-[700px]:[&_td]:p-3 [&_td_strong]:font-semibold [&_td_small]:mt-[3px] [&_td_small]:block [&_td_small]:text-xs [&_td_small]:text-(--secondary-text) [&_td_code]:text-[11px] [&_td_code]:break-words',
  empty: 'inv-empty px-5 py-9 text-center text-[#9297a9]',
  tagBase: 'inline-block rounded-[5px] px-2 py-1 text-[11px] whitespace-nowrap',
  warningText: 'text-[#b46a3d]',
  textButton: 'inv-text-button text-left font-semibold text-[#7c68b5] hover:underline',
  cellTextButton:
    'inv-text-button mt-[5px] block text-left font-semibold text-[#7c68b5] hover:underline',
  connect:
    'm-auto max-w-[560px] p-[30px] max-[700px]:p-[22px] [&>svg]:text-[#9581c7] [&>p]:mt-[15px] [&>p]:mb-[22px] [&>p]:text-xs [&>p]:leading-[1.8] [&>p]:text-[#81879a]',
  form: 'modal-body flex flex-col gap-[18px] [&_:focus-visible]:outline-2 [&_:focus-visible]:outline-offset-[3px] [&_:focus-visible]:outline-[#8a75c1] [&_fieldset]:m-0 [&_fieldset]:flex [&_fieldset]:min-w-0 [&_fieldset]:flex-col [&_fieldset]:gap-[17px] [&_fieldset]:border-0 [&_fieldset]:p-0 [&_label]:flex [&_label]:min-w-0 [&_label]:flex-col [&_label]:gap-[7px] [&_label]:text-[11px] [&_label]:font-[550] [&_input]:min-h-[38px] [&_input]:w-full [&_input]:rounded-md [&_input]:border [&_input]:border-[#dde0eb] [&_input]:bg-white [&_input]:px-2.5 [&_input]:py-[9px] [&_input]:font-inherit [&_input]:text-xs [&_input]:text-[#42455b] [&_select]:min-h-[38px] [&_select]:w-full [&_select]:rounded-md [&_select]:border [&_select]:border-[#dde0eb] [&_select]:bg-white [&_select]:px-2.5 [&_select]:py-[9px] [&_select]:font-inherit [&_select]:text-xs [&_select]:text-[#42455b] [&_textarea]:min-h-[38px] [&_textarea]:w-full [&_textarea]:rounded-md [&_textarea]:border [&_textarea]:border-[#dde0eb] [&_textarea]:bg-white [&_textarea]:px-2.5 [&_textarea]:py-[9px] [&_textarea]:font-inherit [&_textarea]:text-xs [&_textarea]:text-[#42455b]',
  formPlain:
    'flex flex-col gap-[18px] [&_:focus-visible]:outline-2 [&_:focus-visible]:outline-offset-[3px] [&_:focus-visible]:outline-[#8a75c1] [&_fieldset]:m-0 [&_fieldset]:flex [&_fieldset]:min-w-0 [&_fieldset]:flex-col [&_fieldset]:gap-[17px] [&_fieldset]:border-0 [&_fieldset]:p-0 [&_label]:flex [&_label]:min-w-0 [&_label]:flex-col [&_label]:gap-[7px] [&_label]:text-[11px] [&_label]:font-[550] [&_input]:min-h-[38px] [&_input]:w-full [&_input]:rounded-md [&_input]:border [&_input]:border-[#dde0eb] [&_input]:bg-white [&_input]:px-2.5 [&_input]:py-[9px] [&_input]:font-inherit [&_input]:text-xs [&_input]:text-[#42455b] [&_select]:min-h-[38px] [&_select]:w-full [&_select]:rounded-md [&_select]:border [&_select]:border-[#dde0eb] [&_select]:bg-white [&_select]:px-2.5 [&_select]:py-[9px] [&_select]:font-inherit [&_select]:text-xs [&_select]:text-[#42455b] [&_textarea]:min-h-[38px] [&_textarea]:w-full [&_textarea]:rounded-md [&_textarea]:border [&_textarea]:border-[#dde0eb] [&_textarea]:bg-white [&_textarea]:px-2.5 [&_textarea]:py-[9px] [&_textarea]:font-inherit [&_textarea]:text-xs [&_textarea]:text-[#42455b]',
  formGrid: 'grid! grid-cols-2 gap-[15px] max-[700px]:grid-cols-1',
  checkbox:
    'flex-row-reverse! items-center! justify-end! [&_input]:min-h-[15px]! [&_input]:w-[15px]!',
  documentLine:
    'rounded-lg border! border-[#e5e2ef]! p-4! [&_legend]:px-1.5 [&_legend]:text-[11px] [&_legend]:font-semibold [&_legend]:text-[#84759f]',
  spanAll: 'col-span-full',
  pagination: 'flex items-center justify-center gap-3 border-t border-[#f0f1f6] px-5 py-[15px]',
  modalPermissions:
    'flex! h-[min(calc(100dvh-40px),860px)] max-h-[90dvh] w-[min(820px,100%)] flex-col overflow-hidden max-[700px]:h-[calc(100dvh-40px)] [&_.modal-header]:flex-none',
  permissionForm:
    'modal-body flex min-h-0 flex-1 flex-col gap-0 overflow-hidden px-[22px] pt-[18px] pb-0 max-[700px]:px-3.5 max-[700px]:pt-3.5',
  permissionToolbar:
    'mb-3 flex flex-none items-center justify-between gap-3 rounded-lg border border-[#e8e5f0] bg-[#faf9fd] px-3 py-[9px] text-[11px] text-[#77758b] max-[700px]:flex-col max-[700px]:items-start [&_strong]:text-[#504767] [&_.button]:flex-none',
  permissionList:
    'm-0 grid min-h-0 flex-1 grid-cols-2 content-start gap-3 overflow-y-auto overscroll-contain border-0 pt-0 pr-[5px] pb-[5px] pl-0 [scrollbar-color:#b7a9ce_#f3f1f8] [scrollbar-width:thin] max-[700px]:grid-cols-1 [&>legend]:col-span-full [&>legend]:flex [&>legend]:flex-col [&>legend]:gap-0.5 [&>legend]:p-0 [&>legend]:text-xs [&>legend]:font-[650] [&>legend]:text-[#5c536f] [&>legend_small]:text-[10px] [&>legend_small]:font-normal [&>legend_small]:text-[#868297]',
  permissionGroup:
    'min-w-0 rounded-[9px] border border-[#e9e7f0] bg-white p-3 [&_h3]:mt-0 [&_h3]:mb-2 [&_h3]:text-[11px] [&_h3]:font-bold [&_h3]:text-[#65547e]',
  permissionOptions: 'flex flex-col gap-[3px]',
  permissionOption:
    'flex cursor-pointer flex-row items-start gap-[9px] rounded-md p-[7px] text-[11px] leading-[1.5] font-medium text-[#46465a] transition-colors duration-150 hover:bg-[#f5f2fb] [&_input[type=checkbox]]:mt-px [&_input[type=checkbox]]:h-[17px] [&_input[type=checkbox]]:min-h-[17px] [&_input[type=checkbox]]:w-[17px] [&_input[type=checkbox]]:flex-none [&_input[type=checkbox]]:p-0 [&_input[type=checkbox]]:accent-[#7562aa]',
  permissionActions: 'flex-none bg-white pt-3 pb-4',
  modalProduct: 'w-[860px] max-[700px]:[&_.modal-body]:p-4',
  productIntro: 'm-0 text-xs leading-[1.6] text-[#777d91]',
  productSection:
    'rounded-[10px] border border-[#e8e9f0] bg-white p-[18px] max-[700px]:p-3.5 [&>header]:mb-4 [&>header]:flex [&>header]:items-start [&>header]:gap-3 [&>header>span]:grid [&>header>span]:h-[34px] [&>header>span]:flex-[0_0_34px] [&>header>span]:place-items-center [&>header>span]:rounded-[9px] [&>header>span]:bg-[#f0edfa] [&>header>span]:text-[11px] [&>header>span]:font-bold [&>header>span]:text-[#7562aa] [&_h3]:m-0 [&_h3]:text-[13px] [&_h3]:font-[650] [&_h3]:text-[#37394e] [&>header_p]:mt-1 [&>header_p]:mb-0 [&>header_p]:text-[11px] [&>header_p]:leading-[1.5] [&>header_p]:text-[#858a9b]',
  productGrid:
    'grid grid-cols-2 gap-[15px] max-[700px]:grid-cols-1 [&_label]:text-[#55596d] [&_input]:text-[#35384d] [&_textarea]:min-h-[80px] [&_textarea]:resize-y [&_textarea]:text-[#35384d]',
  productWide: 'col-span-full max-[700px]:col-auto',
  productPrice:
    '[&_small]:text-[10px] [&_small]:leading-[1.4] [&_small]:font-normal [&_small]:text-[#878c9c]',
  productToggle:
    'min-h-[38px] flex-row! items-center! gap-[9px]! text-[#55596d] [&_input]:min-h-4! [&_input]:w-4! [&_input]:accent-[#7562aa]',
} as const

export const INV_WS = {
  header:
    'mb-[22px] flex flex-wrap items-center justify-between gap-4 max-[640px]:mb-4 max-[640px]:gap-3',
  heading:
    'min-w-0 [&_h1]:text-[clamp(22px,2vw,28px)] [&_h1]:leading-[1.2] [&_h1]:font-[650] [&_h1]:tracking-[-0.025em] [&_h1]:text-[#292b3d]',
  tenant: 'mt-1.5 flex items-center gap-2 text-[13px] break-words text-[#596174]',
  headerActions:
    'flex flex-wrap items-center gap-2 [&_.button]:inline-flex [&_.button]:min-h-[38px] [&_.button]:items-center [&_.button]:justify-center [&_.button]:gap-1.5 [&_.button]:text-[13px] max-[640px]:[&_.button]:min-h-11 [&_.button-secondary:not(:disabled)]:border-[#d5d0df] [&_.button-secondary:not(:disabled)]:text-[#514660]',
  reloadBtn: 'button button-secondary w-[38px] p-0! max-[640px]:w-11',
  subNav:
    'inv-workspace-nav mb-4 [&_label]:flex [&_label]:flex-row [&_label]:items-center [&_label]:gap-2 [&_label]:text-[13px] [&_label]:text-[#596174] [&_select]:min-h-11 [&_select]:min-w-0 [&_select]:rounded-[7px] [&_select]:border [&_select]:border-[#d9dce6] [&_select]:bg-white [&_select]:px-2.5 [&_select]:py-1.5 [&_select]:font-inherit [&_select]:text-[#292b3d] max-[640px]:[&_select]:flex-1',
  filtersBase:
    'm-0 mb-4 grid min-w-0 items-end gap-3 border-0 p-0 [&_label]:flex [&_label]:min-w-0 [&_label]:flex-col [&_label]:gap-[7px] [&_label]:text-[11px] [&_label]:font-[550] [&_input]:min-h-[38px] [&_input]:w-full [&_input]:rounded-md [&_input]:border [&_input]:border-[#dde0eb] [&_input]:bg-white [&_input]:px-2.5 [&_input]:py-[9px] [&_input]:font-inherit [&_input]:text-xs [&_input]:text-[#42455b] [&_select]:min-h-[38px] [&_select]:w-full [&_select]:rounded-md [&_select]:border [&_select]:border-[#dde0eb] [&_select]:bg-white [&_select]:px-2.5 [&_select]:py-[9px] [&_select]:font-inherit [&_select]:text-xs [&_select]:text-[#42455b]',
  filterSearch:
    'max-[1200px]:col-span-1 max-[700px]:col-span-full max-[640px]:col-span-full [&_svg]:pointer-events-none [&_svg]:absolute [&_svg]:top-1/2 [&_svg]:left-[11px] [&_svg]:-translate-y-1/2 [&_svg]:text-[#9a9fb3] [&_input]:pl-[35px]!',
  filtersStock:
    'grid-cols-[minmax(180px,2fr)_repeat(2,minmax(125px,1fr))] has-[>:only-child]:grid-cols-1 has-[>:nth-child(2):last-child]:grid-cols-[minmax(0,2fr)_minmax(125px,1fr)] max-[640px]:grid-cols-2 max-[640px]:[&>label:only-child]:col-span-full max-[640px]:[&>label:nth-child(2):last-child]:col-span-full',
  filtersDefault: 'grid-cols-[repeat(auto-fit,minmax(150px,1fr))] max-[640px]:grid-cols-2',
  filtersPurchasing: 'max-w-[260px] grid-cols-1 max-[600px]:max-w-none',
  filtersOverview:
    'm-0! max-w-full min-w-0 grid-cols-1 [&_label]:flex-row! [&_label]:items-center! [&_label]:gap-2! [&_label]:text-[13px]! [&_label]:text-[#596174] [&_label>span]:shrink-0 [&_select]:min-w-0 [&_select]:max-w-[210px]',
  overview: 'grid gap-[18px] [&_h2]:text-[17px] [&_h2]:font-[650] [&_h2]:text-[#292b3d]',
  overviewCard: 'min-w-0 rounded-xl border border-[#e1e3ed] bg-white',
  overviewHead:
    'flex flex-wrap items-center justify-between gap-4 border-b border-(--border) px-5 py-4 max-[640px]:p-3.5 [&>span]:text-[13px] [&>span]:text-[#596174]',
  stockMetrics:
    'm-0 grid grid-cols-4 py-5 max-[640px]:grid-cols-2 max-[640px]:p-0 [&>div]:px-5 max-[640px]:[&>div]:px-3.5 max-[640px]:[&>div]:py-3 [&>div+div]:border-s [&>div+div]:border-(--border) max-[640px]:[&>div:nth-child(odd)]:border-s-0 max-[640px]:[&>div:nth-child(n+3)]:border-t max-[640px]:[&>div:nth-child(n+3)]:border-(--border) [&_dt]:text-[13px] [&_dt]:text-[#596174] [&_dd]:mt-[5px] [&_dd]:mb-0 [&_dd]:text-[clamp(20px,2.3vw,30px)] [&_dd]:leading-[1.25] [&_dd]:font-[650] [&_dd]:break-words [&_dd]:tabular-nums [&_dd]:text-[#292b3d] [&_a]:inline-flex [&_a]:max-w-full [&_a]:items-center [&_a]:gap-2 [&_a:hover]:underline',
  lowStock: 'text-[#94540b]',
  attention:
    'min-w-0 rounded-xl border border-[#e1e3ed] bg-white [&_h2]:px-5 [&_h2]:py-4 max-[640px]:[&_h2]:p-3.5 [&_ul]:m-0 [&_ul]:list-none [&_ul]:p-0 [&_li]:flex [&_li]:flex-wrap [&_li]:items-center [&_li]:gap-x-2 [&_li]:border-t [&_li]:border-(--border) [&_li]:px-4 max-[640px]:[&_li]:px-2.5 [&_li>a]:flex [&_li>a]:min-w-0 [&_li>a]:flex-[1_1_230px] [&_li>a]:items-center [&_li>a]:gap-3 [&_li>a]:px-1 [&_li>a]:py-3 [&_li>a]:text-sm [&_li>a]:font-[550] [&_li>a]:text-[#37394e] [&_li>a:hover]:text-(--primary) [&_li>a>svg]:shrink-0 [&_li_strong]:tabular-nums',
  taskIcon:
    'grid h-8 flex-[0_0_32px] place-items-center rounded-lg bg-(--primary-light) text-[#6558a3]',
  taskName:
    'min-w-0 flex-1 break-words [&_small]:block [&_small]:text-xs [&_small]:font-normal [&_small]:text-[#9e382b]',
  taskStatus:
    'flex items-center gap-2 border-t border-(--border) px-5 py-4 text-[13px] text-[#50596c] [&_svg]:text-[#317053]',
  segmented:
    'mb-4 inline-flex max-w-full gap-[3px] overflow-x-auto rounded-[9px] border border-[#e7e5ef] bg-[#f6f5f9] p-1 max-[600px]:grid max-[600px]:grid-cols-2 [&>button]:min-h-10 [&>button]:flex-none [&>button]:rounded-md [&>button]:px-[11px] [&>button]:text-xs [&>button]:whitespace-nowrap [&>button]:text-(--secondary-text) max-[600px]:[&>button]:min-h-11 max-[600px]:[&>button]:whitespace-normal [&>button[aria-pressed=true]]:bg-white [&>button[aria-pressed=true]]:font-[650] [&>button[aria-pressed=true]]:text-[#5f51a1] [&>button[aria-pressed=true]]:shadow-[0_1px_3px_#2920381a]',
  purchaseSection: 'm-0 bg-[#f6f5fc] px-4 py-3 text-sm',
  receiptFilter:
    'm-0 flex flex-wrap items-center justify-between gap-2 bg-[#f6f5fc] px-4 py-3 text-sm break-words',
} as const

export function invTagClass(tone: string): string {
  switch (tone) {
    case 'warning':
    case 'in_transit':
      return `${INV.tagBase} bg-[#fff5e6] text-[#a57932]`
    case 'approved':
    case 'posted':
    case 'received':
      return `${INV.tagBase} bg-[#edf7f0] text-[#3e8d60]`
    case 'cancelled':
      return `${INV.tagBase} bg-[#fff0ed] text-[#b56c5e]`
    default:
      return `${INV.tagBase} bg-[#f1f3f8] text-[#767f97]`
  }
}
