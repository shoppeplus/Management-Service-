export const CONN = {
  intro: 'mt-0 mb-[15px] text-[#655b71]',
  mode: 'flex gap-2.5 rounded-[9px] bg-[#f5f1fc] p-3 leading-[1.6] text-[#64517f] [&>svg]:mt-0.5 [&>svg]:shrink-0',
  group:
    'mt-[25px] [&>h3]:mb-2.5 [&>h3]:flex [&>h3]:items-center [&>h3]:gap-2 [&>h3]:text-sm [&>h3]:text-[#5a4a70]',
  platform: 'mb-[9px] rounded-[10px] border border-[#e9e2f1] p-[13px]',
  platformTitle: 'flex items-center gap-2 text-[13px] text-[#4b3e5d]',
  account:
    'mt-2.5 flex items-center justify-between gap-3 max-[640px]:flex-col max-[640px]:items-start max-[640px]:gap-2 [&>div:first-child]:min-w-0 [&>div>strong]:block [&>div>strong]:text-xs [&>div>strong]:break-words [&>div>strong]:text-[#655970] [&_small]:block [&_small]:text-[11px] [&_small]:leading-[1.6] [&_small]:text-[#80748c]',
  stateBase: 'mt-[3px] mb-1 inline-flex rounded-[5px] px-[7px] py-px text-[10px]',
  actions: 'shrink-0 max-[640px]:self-end [&_.button]:text-[11px]',
  error:
    'mt-4 rounded-[7px] border border-[#f3dfc4] bg-[#fff5e9] p-2.5 text-[11px] leading-[1.6] text-[#9d542c] [&_p]:mt-0 [&_p]:mb-2',
  empty: 'my-2 text-[11px]',
} as const

export function connectionStateClass(status: string): string {
  if (status === 'connected') return `${CONN.stateBase} bg-[#edf7f0] text-[#367b54]`
  if (status === 'error' || status === 'expired')
    return `${CONN.stateBase} bg-[#fff2e9] text-[#b56236]`
  return `${CONN.stateBase} bg-[#f2eef8] text-[#7c639c]`
}

export const SALES = {
  dialog: 'modal-body text-[13px] text-[#665574]',
  heading:
    'mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-[#eee6f5] pb-[18px] [&_.button]:min-h-[34px] [&_.button]:text-xs',
  customerContext:
    'flex min-w-0 items-center gap-3 [&>svg]:shrink-0 [&>svg]:text-[#8063b0] [&_p]:mt-0.5 [&_p]:mb-0 [&_p]:text-xs [&_p]:text-[#83718f]',
  body: '[&_.button]:min-h-[34px] [&_.button]:text-xs',
  analysisControls:
    'mb-3 flex flex-wrap items-center justify-between gap-2.5 [&_.button]:min-h-[34px] [&_.button]:text-xs',
  mode: 'text-[11px] text-[#826b99]',
  muted: 'my-2.5 text-xs leading-[1.7] text-[#83718f] [&>svg]:mr-1.5 [&>svg]:align-middle',
  warning:
    'rounded-[7px] border border-[#f3dfc4] bg-[#fff5e9] p-2.5 text-[11px] leading-[1.6] text-[#9d542c] [&_p]:mt-0 [&_p]:mb-2',
  created:
    'mb-3.5 flex items-center gap-2 rounded-[7px] bg-[#f0f9f3] px-3 py-2.5 text-xs text-[#437650] [&_a]:underline',
  intentBase: 'block py-2 text-[#826d96]',
  intentPurchase: 'block py-2 text-[#34764f]',
  product:
    'flex gap-2.5 border-t border-[#eee6f5] py-3 [&>svg]:mt-1 [&>svg]:shrink-0 [&>svg]:text-[#967caf] [&>div]:min-w-0 [&_strong]:block [&_strong]:text-[#62506f] [&_small]:mt-1 [&_small]:block [&_small]:text-xs [&_small]:text-[#83718f] [&_span]:mt-1 [&_span]:block [&_span]:text-xs [&_span]:text-[#83718f] [&_blockquote]:mt-2 [&_blockquote]:mb-0 [&_blockquote]:border-l-2 [&_blockquote]:border-[#d7c4e8] [&_blockquote]:bg-[#f8f5fb] [&_blockquote]:px-2.5 [&_blockquote]:py-2 [&_blockquote]:text-xs [&_blockquote]:leading-[1.7] [&_blockquote]:break-words [&_blockquote]:text-[#766282]',
  linkedOrders:
    'mt-5 border-t border-[#e9e1f1] pt-4 [&>strong]:flex [&>strong]:items-center [&>strong]:gap-[7px] [&>strong>span]:rounded [&>strong>span]:bg-[#efe7f9] [&>strong>span]:px-1.5 [&>strong>span]:py-px [&>strong>span]:text-[11px] [&>strong>span]:text-[#806494] [&>a]:my-2 [&>a]:flex [&>a]:justify-between [&>a]:gap-2.5 [&>a]:rounded-md [&>a]:bg-[#f6f1fa] [&>a]:p-2.5 [&>a]:text-xs [&>a]:text-[#745583]',
  orderModal: 'w-[min(780px,calc(100vw-40px))]',
  orderForm:
    'flex flex-col gap-[18px] text-[#665574] max-[640px]:gap-3.5 max-[640px]:p-4 [&_fieldset]:m-0 [&_fieldset]:flex [&_fieldset]:min-w-0 [&_fieldset]:flex-col [&_fieldset]:gap-[18px] [&_fieldset]:border-0 [&_fieldset]:p-0 [&_input]:min-h-10 [&_input]:w-full [&_input]:min-w-0 [&_input]:rounded-md [&_input]:border [&_input]:border-[#dde0eb] [&_input]:bg-white [&_input]:px-2.5 [&_input]:py-[9px] [&_input]:font-inherit [&_input]:text-[13px] [&_input]:text-[#42455b] [&_select]:min-h-10 [&_select]:w-full [&_select]:min-w-0 [&_select]:rounded-md [&_select]:border [&_select]:border-[#dde0eb] [&_select]:bg-white [&_select]:px-2.5 [&_select]:py-[9px] [&_select]:font-inherit [&_select]:text-[13px] [&_select]:text-[#42455b] [&_textarea]:min-h-[72px] [&_textarea]:w-full [&_textarea]:min-w-0 [&_textarea]:resize-y [&_textarea]:rounded-md [&_textarea]:border [&_textarea]:border-[#dde0eb] [&_textarea]:bg-white [&_textarea]:px-2.5 [&_textarea]:py-[9px] [&_textarea]:font-inherit [&_textarea]:text-[13px] [&_textarea]:text-[#42455b]',
  orderMeta:
    'grid grid-cols-[minmax(0,1.1fr)_repeat(2,minmax(0,1.4fr))] gap-3.5 max-[760px]:grid-cols-2 max-[640px]:grid-cols-1 [&>label]:flex [&>label]:min-w-0 [&>label]:flex-col [&>label]:gap-[7px] [&>label]:text-xs [&>label]:font-semibold [&>label]:text-[#5f526f] max-[760px]:[&>label:last-child]:col-span-full max-[640px]:[&>label:last-child]:col-span-1',
  orderLines: 'flex flex-col gap-3',
  orderLinesHeading:
    'flex items-center justify-between gap-3.5 border-b border-[#efedf4] pb-3 max-[640px]:flex-col max-[640px]:items-start [&_h3]:text-sm [&_h3]:text-[#514561] [&_p]:mt-[3px] [&_p]:text-[11px] [&_p]:text-[#888297] [&_.button]:min-h-9 [&_.button]:flex-none [&_.button]:px-[11px] [&_.button]:py-2',
  orderLineList: 'flex flex-col gap-2.5',
  orderDocLine:
    'grid grid-cols-[minmax(0,2fr)_minmax(0,1.4fr)_minmax(80px,0.7fr)] items-start gap-3 rounded-lg border border-[#e5e2ef] bg-[#fcfbfe] p-3.5 max-[640px]:grid-cols-1 [&>label]:flex [&>label]:min-w-0 [&>label]:flex-col [&>label]:gap-[7px] [&>label]:text-xs [&>label]:font-semibold [&>label]:text-[#5f526f] [&>.button]:col-span-full [&>.button]:min-h-8 [&>.button]:justify-self-end [&>.button]:px-2.5 [&>.button]:py-1.5 max-[640px]:[&>.button]:col-span-1',
  orderDocNote: 'col-span-full m-0 text-[11px] leading-[1.6] text-[#777d91] max-[640px]:col-span-1',
  orderNote: 'flex flex-col gap-[7px] text-xs font-semibold text-[#5f526f]',
  orderActions: 'flex justify-end gap-[9px] border-t border-[#efeff5] pt-[15px]',
} as const
