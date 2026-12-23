export const QUO = {
  modal:
    'w-[min(1120px,96vw)]! max-w-[1120px]! max-h-[94dvh]! flex! flex-col! overflow-hidden! [&>.modal-header]:shrink-0 max-[560px]:w-full! max-[560px]:max-h-[100dvh]! max-[560px]:h-[100dvh]! max-[560px]:rounded-none!',
  builder: 'flex flex-col flex-1 min-h-0 overflow-hidden',
  intro:
    'shrink-0 flex gap-3 items-center py-[17px] px-6 bg-[linear-gradient(110deg,#f5f2fe,#faf9ff)] border-b border-[#ece8f7] max-[560px]:py-[13px] max-[560px]:px-4 [&_strong]:text-sm max-[560px]:[&_strong]:text-xs [&_p]:text-[#8b879b] [&_p]:text-xs [&_p]:leading-[1.5] [&_p]:mt-1 max-[560px]:[&_p]:text-[10px]',
  headingIcon:
    'grid place-items-center w-11 h-11 rounded-[13px] bg-[#e9e2fc] text-[#7460c6] flex-none max-[560px]:w-[34px] max-[560px]:h-[38px] max-[560px]:rounded-[9px]',
  inventorySource:
    'shrink-0 flex items-center justify-between gap-3.5 py-3 px-6 border-b border-[#e4ede7] bg-[#f6faf7] text-[#335947] text-xs max-[620px]:py-[9px] max-[620px]:px-3 max-[620px]:items-start max-[620px]:flex-col max-[620px]:gap-2 [&_p]:text-[11px] [&_p]:text-[#688070] [&_p]:mt-1 [&_label]:grid [&_label]:gap-1 [&_label]:min-w-[170px] max-[620px]:[&_label]:w-full max-[620px]:[&_label]:max-w-none [&_select]:max-w-[250px] [&_select]:p-[7px] [&_select]:border [&_select]:border-[#cfddd3] [&_select]:rounded-[7px] [&_select]:bg-white max-[620px]:[&_select]:w-full max-[620px]:[&_select]:max-w-none',
  steps:
    "shrink-0 flex border-b border-[#eeebf5] px-6 gap-7 max-[850px]:gap-4 max-[560px]:px-3 max-[560px]:gap-3 max-[560px]:justify-between [&_button]:py-[15px] [&_button]:flex [&_button]:items-center [&_button]:gap-2 [&_button]:text-xs [&_button]:text-[#9793a5] [&_button]:border-b-2 [&_button]:border-transparent max-[560px]:[&_button]:text-[9px] max-[560px]:[&_button]:gap-[5px] max-[560px]:[&_button]:py-3 [&_button_span]:w-[22px] [&_button_span]:h-[22px] [&_button_span]:grid [&_button_span]:place-items-center [&_button_span]:rounded-full [&_button_span]:bg-[#f2f0f6] [&_button_span]:text-[11px] max-[560px]:[&_button_span]:w-[17px] max-[560px]:[&_button_span]:h-[17px] max-[560px]:[&_button_span]:text-[9px] max-[560px]:[&_button_span]:shrink-0 [&_button[aria-current='step']]:text-[#7660c4] [&_button[aria-current='step']]:border-b-[#8b73d7] [&_button[aria-current='step']]:font-[650] [&_button[aria-current='step']_span]:bg-[#eee7fc]",
  error:
    'shrink-0 mt-3 mx-6 mb-0 border border-[#f0c8ce] bg-[#fff3f4] py-[11px] px-3.5 rounded-lg text-[#a63f50] text-xs max-[560px]:mt-2.5 max-[560px]:mx-3',
  selection:
    'grid grid-cols-[minmax(0,1fr)_305px] min-h-0 h-[min(560px,58dvh)] max-[850px]:grid-cols-[minmax(0,1fr)_245px] max-[560px]:flex max-[560px]:flex-col max-[560px]:overflow-y-auto max-[560px]:h-auto max-[560px]:flex-1',
  catalog:
    'py-5 px-[22px] flex min-h-0 flex-col border-r border-[#eeebf5] max-[850px]:p-4 max-[560px]:min-h-[390px] max-[560px]:border-r-0 max-[560px]:border-b max-[560px]:border-[#eee8f4] max-[560px]:shrink-0',
  sectionHeading:
    'flex items-center justify-between gap-2.5 mb-[15px] [&_h3]:flex [&_h3]:items-center [&_h3]:gap-[7px] [&_h3]:text-[13px] [&_h3_svg]:text-[#a19ab4] [&>span]:text-[#a19ab0] [&>span]:text-[11px] [&>span]:whitespace-nowrap',
  filters:
    'flex gap-2.5 mb-[15px] shrink-0 max-[850px]:flex-wrap max-[560px]:flex-nowrap [&_select]:border [&_select]:border-[#e9e6f0] [&_select]:rounded-lg [&_select]:px-2 [&_select]:w-[150px] [&_select]:bg-white [&_select]:text-[#777083] [&_select]:text-[11px] max-[850px]:[&_select]:h-8 max-[850px]:[&_select]:w-full max-[560px]:[&_select]:w-[110px] max-[560px]:[&_select]:h-auto',
  search:
    'border border-[#e9e6f0] rounded-lg flex items-center px-2.5 gap-2 min-w-0 flex-1 text-[#aaa4b8] bg-[#fcfbfe] [&_input]:w-full [&_input]:min-w-0 [&_input]:h-9 [&_input]:border-0 [&_input]:bg-transparent [&_input]:text-xs [&_input]:text-[#393444]',
  productGrid:
    'grid grid-cols-[repeat(3,minmax(0,1fr))] gap-3 overflow-y-auto content-start pt-0.5 pr-[5px] pb-1.5 pl-0.5 min-h-0 max-[850px]:grid-cols-[repeat(2,minmax(0,1fr))] max-[560px]:max-h-[310px] max-[560px]:grid-cols-[repeat(2,minmax(0,1fr))]',
  productCard:
    'relative text-left border border-[#eae7ef] rounded-[10px] p-[7px] bg-white min-w-0 hover:border-[#baa9e6] hover:shadow-[0_2px_8px_#49347a0a]',
  productCardSelected: 'border-[#a08bd4]! shadow-[0_0_0_1px_#a08bd4]! bg-[#fdfbff]!',
  productImage:
    'aspect-[1.35] w-full bg-[#f5f3f7] rounded-[7px] overflow-hidden grid place-items-center flex-none [&_img]:w-full [&_img]:h-full [&_img]:object-contain',
  noImage: 'flex flex-col gap-[5px] items-center text-[#b0aaba] py-2 px-0.5 [&_small]:text-[9px]',
  productCheck:
    'absolute top-3.5 right-3.5 w-5 h-5 bg-white border border-[#d7d0e3] rounded-full grid place-items-center',
  productCheckSelected: 'bg-[#8a73cf]! text-white! border-[#8a73cf]!',
  productInfo:
    'flex flex-col pt-[9px] px-[3px] pb-[3px] gap-1 [&_small]:text-[9px] [&_small]:text-[#aaa3b4] [&_small]:tracking-[0.02em] [&_strong]:text-[11px] [&_strong]:leading-[1.5] [&_strong]:min-h-[33px] [&_strong]:[overflow-wrap:anywhere] [&_strong]:line-clamp-2 max-[560px]:[&_strong]:text-[11px] [&_b]:text-xs [&_b]:text-[#7961bd] [&_b]:font-[650] [&>span]:text-[9px] [&>span]:text-[#9e97aa]',
  cardDescription: 'line-clamp-2 leading-[1.45]',
  pagination:
    'flex items-center justify-between pt-3 text-[#9d96a9] text-[10px] shrink-0 [&>div]:flex [&>div]:gap-2 [&>div]:items-center [&_.icon-button]:w-[27px] [&_.icon-button]:h-[27px] [&_.icon-button]:border [&_.icon-button]:border-[#ebe7f2] [&_.icon-button]:rounded-md',
  empty:
    'flex flex-1 min-h-[180px] items-center justify-center flex-col gap-3 text-center text-[#a39bad] text-xs p-6 [&_strong]:text-[#6b617b] [&_strong]:text-[13px]',
  basket:
    'flex flex-col min-h-0 bg-[#fdfcfe] pt-5 px-[18px] pb-3.5 max-[560px]:min-h-[180px] max-[560px]:shrink-0 max-[560px]:p-4',
  count: 'bg-[#f0ebfa] text-[#8d75bf]! rounded-[20px] py-1 px-[9px]',
  selectedList: 'flex-1 overflow-y-auto pr-1 min-h-0 max-[560px]:max-h-[235px]',
  selectedItem:
    'flex gap-2.5 border-b border-[#f0edf5] py-3 first:pt-0 [&>.q-img]:w-[54px] [&>.q-img]:h-[60px] [&>.q-img]:aspect-auto [&_.q-no-img_small]:text-[7px]',
  selectedInfo:
    'min-w-0 flex-1 [&>strong]:block [&>strong]:text-[11px] [&>strong]:leading-[1.5] [&>strong]:[overflow-wrap:anywhere] [&>small]:block [&>small]:text-[9px] [&>small]:text-[#a29aaf] [&>small]:mt-[3px]',
  linePrice:
    'grid gap-[5px] my-[9px] text-[10px] text-[#686174] [&_input]:w-full [&_input]:min-w-0 [&_input]:border [&_input]:border-[#ddd5eb] [&_input]:rounded-[5px] [&_input]:p-1.5 [&_input]:bg-white [&_input]:text-[#393444] [&_input]:text-xs',
  quantity:
    'flex items-center justify-between mt-2 [&_label]:flex [&_label]:items-center [&_label]:gap-2 [&_label]:text-[10px] [&_label]:text-[#9990a7] [&_input]:w-[58px] [&_input]:border [&_input]:border-[#e5dfef] [&_input]:rounded-[5px] [&_input]:h-[27px] [&_input]:px-1.5 [&_input]:text-[#625573] [&_input]:bg-white [&_button]:text-[#b5acbf] [&_button]:w-[25px] [&_button]:h-[25px] [&_button:hover]:text-[#bd5264] [&_button:hover]:bg-[#fff0f3]',
  basketEmpty:
    'flex-1 flex flex-col items-center justify-center gap-[13px] text-center text-[#beb4cf] py-5 px-2.5 max-[560px]:p-2 max-[560px]:gap-2 max-[560px]:[&_svg]:hidden [&_strong]:text-xs [&_strong]:text-[#8d819f] [&_strong]:leading-[1.5] [&_p]:text-[11px] [&_p]:text-[#aaa0b7] [&_p]:leading-[1.8]',
  basketTotal:
    'flex items-center justify-between pt-[15px] border-t border-[#eae5f2] text-xs mt-3.5 shrink-0 [&>span]:text-[#9a8fa9] [&_strong]:text-[#7962ba] [&_strong]:text-[15px]',
  footnote: 'text-[10px] text-[#a99eb6] leading-[1.8] mt-2.5 shrink-0',
  actions:
    'border-t border-[#ede8f5] flex justify-between items-center gap-3 py-[15px] px-6 bg-white shrink-0 max-[560px]:p-3 max-[560px]:gap-2 [&>div]:flex [&>div]:items-center [&>div]:gap-5 max-[560px]:[&>div]:gap-[9px] [&_.button]:flex [&_.button]:items-center [&_.button]:justify-center [&_.button]:gap-2 [&_.button]:text-xs [&_.button]:min-h-[37px] [&_.button]:whitespace-nowrap max-[560px]:[&_.button]:text-[10px] max-[560px]:[&_.button]:py-[9px] max-[560px]:[&_.button]:px-[11px] max-[560px]:[&_.button]:gap-[5px]',
  actionCount:
    'text-[11px] text-[#a69ab5] max-[560px]:text-[9px] max-[560px]:max-w-[95px] max-[560px]:leading-[1.6]',
  footerTotal:
    'flex flex-col gap-0.5 text-[#a89cb6] text-[9px] text-right [&_strong]:text-[#736080] [&_strong]:text-[15px] [&_strong]:font-[650] max-[560px]:[&_strong]:text-xs',
  details: 'overflow-y-auto border-0 py-5 px-6 m-0 min-h-0 flex flex-col gap-4 max-[560px]:p-4',
  detailColumns: 'grid grid-cols-2 gap-4 max-[850px]:grid-cols-1',
  detailCard:
    'p-[18px] border border-[#eae5f2] rounded-[10px] flex flex-col gap-[13px] max-[560px]:p-3.5 [&_h3]:text-xs [&_h3]:text-[#716281]',
  muted: 'text-[#a197ae] text-[10px] leading-[1.5]',
  field:
    'flex flex-col gap-[7px] min-w-0 [&>span]:text-[10px] [&>span]:text-[#92879f] [&_b]:text-[#a087c7] [&_b]:font-normal [&_input]:border [&_input]:border-[#e6e0ed] [&_input]:rounded-md [&_input]:w-full [&_input]:min-w-0 [&_input]:py-[9px] [&_input]:px-2.5 [&_input]:bg-[#fefcfe] [&_input]:text-[#655a71] [&_input]:text-[11px] [&_textarea]:border [&_textarea]:border-[#e6e0ed] [&_textarea]:rounded-md [&_textarea]:w-full [&_textarea]:min-w-0 [&_textarea]:py-[9px] [&_textarea]:px-2.5 [&_textarea]:bg-[#fefcfe] [&_textarea]:text-[#655a71] [&_textarea]:text-[11px] [&_textarea]:resize-y [&_textarea]:min-h-14 [&_textarea]:leading-[1.6]',
  fieldGrid: 'grid grid-cols-2 gap-3.5 max-[560px]:gap-2.5',
  fieldGridThree: 'grid-cols-[1.2fr_1fr_1fr]! max-[560px]:grid-cols-1!',
  review: 'overflow-y-auto p-6 min-h-0 max-[560px]:p-4',
  reviewHeading:
    'flex justify-between pb-[22px] border-b-2 border-[#b29bd6] text-[#a18cb9] [&_span]:text-[8px] [&_span]:tracking-[0.13em] [&_h3]:text-[#816399] [&_h3]:text-[22px] [&_h3]:tracking-[0.02em] [&_h3]:mt-1.5 max-[560px]:[&_h3]:text-[17px] [&_p]:text-[10px] [&_p]:text-[#a99ab5] [&_p]:mt-2 max-[560px]:[&>svg]:w-7',
  reviewParties:
    'grid grid-cols-2 gap-6 py-[22px] max-[560px]:gap-4 [&_section]:min-w-0 [&_span]:text-[8px] [&_span]:tracking-[0.1em] [&_span]:text-[#b0a0bf] [&_h4]:text-[#766181] [&_h4]:my-2 [&_h4]:text-[13px] [&_p]:text-[11px] [&_p]:text-[#a18faa] [&_p]:leading-[1.9] [&_p]:[overflow-wrap:anywhere]',
  imageWarning:
    'flex items-center gap-2 py-[11px] px-[13px] bg-[#fff8e9] text-[#ab854d] border border-[#f3e9d4] rounded-[7px] text-[11px] mb-[15px]',
  reviewTableWrap: 'overflow-x-auto',
  reviewTable:
    'w-full border-collapse text-left [&_th]:font-medium [&_th]:text-[#a18bad] [&_th]:bg-[#f6f1fa] [&_th]:py-[11px] [&_th]:px-3 [&_th]:text-[10px] max-[560px]:[&_th]:py-2.5 max-[560px]:[&_th]:px-2 [&_td]:text-[#8f789e] [&_td]:border-b [&_td]:border-[#f1eaf6] [&_td]:py-3.5 [&_td]:px-3 [&_td]:text-[11px] max-[560px]:[&_td]:py-2.5 max-[560px]:[&_td]:px-2 [&_th:not(:first-child)]:text-right [&_th:not(:first-child)]:whitespace-nowrap [&_td:not(:first-child)]:text-right [&_td:not(:first-child)]:whitespace-nowrap [&_th:first-child]:w-[60%]',
  reviewProduct:
    'flex items-center gap-3.5 min-w-[180px] max-[560px]:min-w-[170px] max-[560px]:gap-[9px] [&>.q-img]:w-16 [&>.q-img]:h-16 [&>.q-img]:aspect-auto max-[560px]:[&>.q-img]:w-11 max-[560px]:[&>.q-img]:h-[50px] [&_strong]:text-[11px] [&_strong]:text-[#7c658b] [&_small]:block [&_small]:text-[9px] [&_small]:mt-1 [&_small]:text-[#b29dbe] [&_p]:mt-[5px] [&_p]:text-[10px] [&_p]:text-[#ad9ab7] [&_p]:leading-[1.6] [&_p]:max-w-[420px]',
  specifications:
    'mt-[9px] grid gap-1 text-[11px] [&>div]:flex [&>div]:gap-2 [&_dt]:min-w-[70px] [&_dt]:text-[#82788e] [&_dd]:m-0 [&_dd]:text-[#463d50]',
  reviewBottom:
    'flex gap-9 justify-between pt-5 pb-[5px] max-[560px]:flex-col-reverse max-[560px]:gap-5',
  reviewTerms:
    'flex-1 text-[#aa98b6] min-w-0 [&_section+section]:mt-3 [&_strong]:text-[#9176a2] [&_strong]:text-[10px] [&_strong]:font-[550] [&_p]:text-[10px] [&_p]:leading-[1.8] [&_p]:mt-1 [&_p]:whitespace-pre-wrap [&_p]:[overflow-wrap:anywhere]',
  totals:
    'min-w-[260px] m-0 flex flex-col gap-[13px] text-[#a48eb1] text-[11px] max-[560px]:min-w-0 [&>div]:flex [&>div]:justify-between [&>div]:gap-5 [&_dd]:m-0 [&_dd]:whitespace-nowrap',
  grandTotal: 'border-t border-[#e8deef] pt-3.5 mt-[3px] text-[#896a9e] font-[650] text-sm',
} as const
