export const OPS = {
  shell:
    "app-shell ops-shell bg-[#f7f8fb] max-[640px]:flex max-[640px]:[&>.main-area]:w-full has-[>.main-sidebar[data-pinned='true']]:[&_.ops-brand>a]:hidden has-[>.main-sidebar[data-pinned='true']]:[&_.ops-brand>.ops-top-divider]:hidden",
  topbar:
    'ops-topbar flex h-16 min-h-16 items-center justify-between gap-5 border-b border-[#e2e8f0] bg-white px-7 max-[1200px]:px-[22px] max-[1000px]:h-[70px] max-[1000px]:min-h-[70px] max-[900px]:min-[641px]:gap-2.5 max-[900px]:min-[641px]:px-3.5 max-[640px]:h-[66px] max-[640px]:min-h-[66px] max-[640px]:gap-2.5 max-[640px]:px-4',
  brand:
    'ops-brand flex min-w-0 items-center gap-[9px] text-(--primary) max-[640px]:gap-1.5 [&>.ommi-logo-frame]:hidden [&>.ommi-logo-frame]:h-[27px] [&>.ommi-logo-frame]:w-[27px] max-[640px]:[&>.ommi-logo-frame]:inline-flex max-[365px]:[&>.ommi-logo-frame]:hidden [&>a]:whitespace-nowrap [&>a]:text-[21px] [&>a]:font-[750] [&>a]:tracking-[-0.8px] [&>a]:text-[#313449] max-[640px]:[&>a]:text-[20px]',
  topDivider: 'ops-top-divider mx-2.5 h-5 w-px bg-[#e9eaf1] max-[1120px]:hidden',
  topContext:
    'whitespace-nowrap text-[11px] font-medium text-[#667085] max-[1200px]:text-[10px] max-[1120px]:hidden',
  topModuleLinks:
    "ml-[7px] flex h-9 shrink-0 items-center gap-[18px] border-l border-[#e2e8f0] pl-[18px] max-[900px]:min-[641px]:ml-0 max-[900px]:min-[641px]:gap-2.5 max-[900px]:min-[641px]:pl-2.5 max-[640px]:hidden [&>a]:relative [&>a]:inline-flex [&>a]:min-h-[38px] [&>a]:items-center [&>a]:justify-center [&>a]:gap-1.5 [&>a]:px-0.5 [&>a]:text-[13px] [&>a]:font-[550] [&>a]:whitespace-nowrap [&>a]:text-(--secondary-text) [&>a]:transition-colors [&>a]:duration-150 [&>a:hover]:text-(--primary) [&>a.active]:text-(--primary) [&>a.active]:after:absolute [&>a.active]:after:inset-x-0 [&>a.active]:after:-bottom-px [&>a.active]:after:h-0.5 [&>a.active]:after:rounded-[2px] [&>a.active]:after:bg-(--primary) [&>a.active]:after:content-['']",
  topActions: 'flex shrink-0 items-center gap-3 max-[640px]:gap-1.5 [&_.language-switch]:order-1',
  demoModeBase:
    'ops-demo-mode flex items-center gap-[7px] rounded-full border px-[11px] py-[5px] text-xs font-[550] max-[640px]:px-1.5 max-[640px]:py-1 max-[640px]:text-[10px]',
  demoModeDemo: 'border-[#fde68a] bg-[#fffbeb] text-[#80602d]',
  demoModeLive: 'is-live border-[#a7f3d0] bg-[#ecfdf5] text-[#065f46]',
  demoDotDemo: 'h-1.5 w-1.5 rounded-full bg-[#d97706]',
  demoDotLive: 'h-1.5 w-1.5 rounded-full bg-[#10b981]',
  modeFull: 'max-[1120px]:hidden',
  modeShort: 'hidden max-[1120px]:inline',
  openInbox:
    'inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#e2e8f0] bg-white px-[11px] py-1.5 text-[13px] font-[550] text-(--secondary-text) transition-colors duration-150 hover:border-[#cbd5e1] hover:bg-[#f8fafc] hover:text-(--primary) max-[1000px]:text-[9px] max-[900px]:hidden',
  mobileToggle:
    'icon-button hidden! max-[640px]:inline-flex! max-[640px]:h-10 max-[640px]:w-10 max-[640px]:shrink-0',
  mobileBackdrop:
    'hidden max-[640px]:fixed max-[640px]:inset-x-0 max-[640px]:top-[66px] max-[640px]:bottom-0 max-[640px]:z-[54] max-[640px]:block max-[640px]:w-full max-[640px]:border-0 max-[640px]:bg-[#22283a38] max-[640px]:p-0 max-[640px]:backdrop-blur-[2px]',
  mobileNav:
    'hidden max-[640px]:fixed max-[640px]:top-[74px] max-[640px]:left-3 max-[640px]:z-[55] max-[640px]:block max-[640px]:max-h-[calc(100dvh-86px)] max-[640px]:w-[min(360px,calc(100vw-24px))] max-[640px]:overflow-y-auto max-[640px]:overscroll-contain max-[640px]:rounded-2xl max-[640px]:border max-[640px]:border-[#e7e8ef] max-[640px]:bg-white max-[640px]:p-3.5 max-[640px]:shadow-[0_22px_60px_#20263a2b]',
  mobileNavHeader:
    'flex items-center justify-between gap-4 border-b border-[#ececf2] px-0.5 pt-0.5 pb-[13px] [&_h2]:m-0 [&_h2]:text-[17px] [&_h2]:font-bold [&_h2]:tracking-[-0.3px] [&_h2]:text-[#30364a]',
  mobileClose:
    'icon-button h-10 w-10 shrink-0 rounded-[10px] border-0 bg-[#f5f6fa] text-[#6d7487] hover:bg-[#eeebf7] hover:text-(--primary)',
  moduleLinks:
    'mt-2.5 flex flex-col items-stretch gap-[3px] [&>a]:flex [&>a]:min-h-11 [&>a]:items-center [&>a]:gap-[11px] [&>a]:rounded-[10px] [&>a]:px-[11px] [&>a]:text-left [&>a]:text-sm [&>a]:font-[550] [&>a]:text-[#596174] [&>a]:transition [&>a]:duration-150 [&>a>svg]:shrink-0 [&>a>svg]:text-[#7d8498] [&>a:hover]:bg-[#f4effb] [&>a:hover]:text-(--primary) [&>a:hover>svg]:text-(--primary) [&>a.active]:bg-[#f4effb] [&>a.active]:font-[650] [&>a.active]:text-(--primary) [&>a.active]:shadow-[inset_3px_0_0_var(--primary)] [&>a.active>svg]:text-(--primary) [&>a:active]:scale-[0.99]',
  mobileNavFooter: 'mt-2.5 grid gap-[3px] border-t border-[#ececf2] pt-[9px]',
  mobileAction:
    'flex min-h-10 items-center gap-[11px] rounded-[10px] border-0 bg-transparent px-[11px] text-left text-xs font-[550] text-[#687084] transition-colors duration-150 hover:bg-[#f5f6fa] hover:text-(--primary) [&>svg]:text-[#7d8498] hover:[&>svg]:text-(--primary)',
  content: 'relative min-h-0 flex-1 overflow-auto',
  page: 'mx-auto max-w-[1900px] px-[30px] pt-[30px] pb-6 min-[1700px]:px-10 min-[1700px]:py-9 max-[1200px]:px-[22px] max-[1200px]:py-[25px] max-[640px]:px-[15px] max-[640px]:py-[23px]',
  pageHeading:
    'ops-page-heading mb-[25px] flex items-center justify-between gap-5 max-[640px]:mb-5 max-[640px]:flex-wrap max-[640px]:items-start max-[640px]:gap-3 [&_.button]:shrink-0 [&_.button]:rounded-[7px] [&_.button]:px-3.5 [&_.button]:py-[11px] [&_.button]:text-[11px] [&_.button]:whitespace-nowrap [&_.button]:shadow-[0_3px_6px_#6354d019] max-[640px]:[&_.button]:min-h-11 max-[640px]:[&_.button]:px-3.5 max-[640px]:[&_.button]:py-2.5 max-[640px]:[&_.button]:text-[13px] [&_h1]:text-[26px] [&_h1]:font-[650] [&_h1]:tracking-[-0.9px] [&_h1]:text-[#37394e] max-[1000px]:[&_h1]:text-[23px] [&_p]:mt-2 [&_p]:max-w-[650px] [&_p]:text-[13px] [&_p]:leading-[1.7] [&_p]:text-[#667085] max-[640px]:[&_p]:max-w-full',
  eyebrow:
    'mb-[7px] block text-[10px] font-[650] tracking-[1.4px] text-[#686074] uppercase max-[640px]:text-[7px] max-[640px]:tracking-[1px]',
  metrics:
    'mb-6 grid grid-cols-4 gap-[15px] max-[1200px]:gap-3 max-[1000px]:grid-cols-2 max-[640px]:mb-5 max-[640px]:gap-2.5',
  metric:
    'flex min-h-[105px] items-start gap-3.5 overflow-hidden rounded-[10px] border border-[#e9ebf2] bg-white px-5 py-[19px] shadow-[0_3px_5px_#30344302] max-[1200px]:gap-2.5 max-[1200px]:px-[15px] max-[1200px]:py-4 max-[640px]:min-h-[95px] max-[640px]:gap-[9px] max-[640px]:px-3 max-[640px]:py-3.5 [&>div]:min-w-0 [&>div>span]:text-xs [&>div>span]:text-[#667085] [&_strong]:block [&_strong]:text-[25px] [&_strong]:leading-[1.4] [&_strong]:font-semibold [&_strong]:tracking-[-0.8px] [&_strong]:break-words [&_strong]:text-[#454558] min-[1700px]:[&_strong]:text-[28px] max-[1200px]:[&_strong]:text-[22px] max-[640px]:[&_strong]:text-[21px] [&_small]:mt-1 [&_small]:block [&_small]:text-xs [&_small]:leading-[1.6] [&_small]:text-[#667085]',
  metricIconBase:
    'grid h-9 w-9 shrink-0 place-items-center rounded-[9px] border max-[640px]:h-[29px] max-[640px]:w-[29px] max-[640px]:rounded-lg max-[640px]:[&>svg]:w-[17px]',
  split: 'grid grid-cols-[minmax(0,1fr)] items-start gap-5',
  splitWithDetail:
    'grid grid-cols-[minmax(0,1fr)_360px] items-start gap-5 min-[1700px]:grid-cols-[minmax(0,1fr)_410px] max-[1200px]:grid-cols-[minmax(0,1fr)_330px] max-[1200px]:gap-[15px] max-[1000px]:grid-cols-[minmax(0,1fr)]',
  card: 'min-w-0 overflow-hidden rounded-[10px] border border-[#e7eaf2] bg-white shadow-[0_3px_6px_#30344302] [&>h2]:px-[22px] [&>h2]:py-5 [&>h2]:text-sm [&>h2]:text-[#677086]',
  cardHeading:
    'flex items-center justify-between gap-[15px] border-b border-[#edf0f5] p-5 max-[640px]:p-[15px] [&_h2]:mb-[5px] [&_h2]:text-[13px] [&_h2]:text-[#636b80] [&_.button]:px-[9px] [&_.button]:py-1.5 [&_.button]:text-[9px]',
  toolbar:
    'flex flex-wrap items-center justify-between gap-3 border-b border-[#eff0f5] bg-white px-5 py-[17px] max-[1200px]:px-[15px] max-[1200px]:py-3.5 max-[640px]:gap-[11px] max-[640px]:p-[13px]',
  search:
    'flex h-10 min-w-[170px] max-w-[300px] flex-1 items-center gap-2 rounded-md border border-(--control-border) bg-[#fafbfd] px-2.5 text-(--secondary-text) focus-within:border-(--primary) focus-within:shadow-[0_0_0_3px_#574bc91c] max-[640px]:h-[37px] max-[640px]:w-full max-[640px]:max-w-none max-[640px]:basis-full [&_input]:h-full [&_input]:w-full [&_input]:min-w-0 [&_input]:flex-1 [&_input]:border-0 [&_input]:bg-transparent [&_input]:text-[13px] [&_input]:text-[#48546a] [&_input::placeholder]:text-[#667085] [&_input:focus-visible]:outline-none [&_.icon-button]:h-[30px] [&_.icon-button]:w-[30px]',
  toolbarFilters: 'flex flex-wrap items-center gap-2 max-[640px]:w-full max-[640px]:gap-[7px]',
  filterSelect:
    'min-h-10 max-w-[160px] rounded-md border border-(--control-border) bg-white py-2 pr-6 pl-2 text-xs text-(--secondary-text) max-[1200px]:max-w-[145px] max-[640px]:min-w-[85px] max-[640px]:max-w-none max-[640px]:flex-1 max-[640px]:p-2',
  recordCount: 'block border-t border-[#f0f1f6] bg-[#fdfdff] px-5 py-[13px] text-xs text-[#667085]',
  tableWrap: 'w-full overflow-auto',
  table:
    'w-full border-collapse text-left text-[11px] whitespace-nowrap tabular-nums [&_th]:border-b [&_th]:border-(--border) [&_th]:bg-[#f6f7fb] [&_th]:px-5 [&_th]:py-[13px] [&_th]:text-xs [&_th]:font-medium [&_th]:tracking-[0.1px] [&_th]:text-[#667085] max-[1200px]:[&_th]:px-[15px] [&_td]:border-b [&_td]:border-[#f0f1f6] [&_td]:px-5 [&_td]:py-[17px] [&_td]:text-[13px] [&_td]:text-(--secondary-text) min-[1700px]:[&_td]:py-5 max-[1200px]:[&_td]:px-[15px] [&_tr:last-child_td]:border-b-0 [&_tbody_tr]:transition-colors [&_tbody_tr]:duration-150 [&_tbody_tr:hover]:bg-[#fbf9ff] [&_tbody_tr.selected]:bg-[#f5f1fd] [&_tbody_tr[data-selected=true]]:bg-[#f5f1fd] [&_td>strong]:text-[11px] [&_td>strong]:font-semibold [&_td>strong]:text-[#656c83] [&_td_small]:mt-[5px] [&_td_small]:block [&_td_small]:text-xs [&_td_small]:text-[#667085]',
  rowButton:
    'inline-flex items-center gap-1.5 p-0 text-left text-[13px] font-[550] text-[#684b8d] hover:text-[#6f55a4] hover:underline',
  customerCell:
    'flex items-center gap-2.5 [&_strong]:block [&_strong]:text-[13px] [&_strong]:font-[550] [&_strong]:text-[#626a80] [&_small]:mt-1 [&_small]:block [&_small]:text-xs [&_small]:text-[#667085]',
  avatar:
    'grid h-[34px] w-[34px] shrink-0 place-items-center rounded-full text-[10px] font-semibold text-[#857283]',
  badgeBase:
    'ops-badge inline-flex items-center gap-[5px] rounded border px-1.5 py-1 text-xs leading-[1.3] font-medium whitespace-nowrap [&>span]:h-1 [&>span]:w-1 [&>span]:rounded-full [&>span]:bg-current',
  detail:
    "ops-detail sticky top-5 flex max-h-[calc(100dvh-116px)] min-w-0 flex-col overflow-hidden rounded-[10px] border border-[#e7e9f1] bg-white shadow-[0_3px_6px_#30344302] [animation:panel-in_0.18s] motion-reduce:animate-none max-[1000px]:fixed max-[1000px]:top-[90px] max-[1000px]:right-5 max-[1000px]:bottom-5 max-[1000px]:z-[32] max-[1000px]:max-h-none max-[1000px]:w-[365px] max-[1000px]:border-[#ddd1e8] max-[1000px]:shadow-[0_15px_70px_#34304730] max-[1000px]:before:pointer-events-none max-[1000px]:before:fixed max-[1000px]:before:inset-0 max-[1000px]:before:top-[70px] max-[1000px]:before:left-[60px] max-[1000px]:before:-z-10 max-[1000px]:before:bg-[#36274215] max-[1000px]:before:content-[''] max-[640px]:top-[66px] max-[640px]:right-0 max-[640px]:bottom-0 max-[640px]:z-[42] max-[640px]:w-[min(100%,430px)] max-[640px]:rounded-none max-[640px]:rounded-tl-[10px] max-[640px]:shadow-[-12px_0_60px_#31233a25] max-[640px]:before:inset-0 max-[640px]:before:top-[66px]",
  detailHeading:
    'flex items-center justify-between gap-3 border-b border-[#eff0f5] px-[21px] py-5 [&_h2]:text-base [&_h2]:leading-[1.6] [&_h2]:break-words [&_h2]:text-[#6b5d80] max-[640px]:[&_h2]:text-lg',
  detailBody: 'min-h-0 overflow-auto p-0',
  detailSection:
    'border-b border-[#eff0f5] px-[21px] py-5 last:border-b-0 max-[640px]:p-5 [&>h3]:mb-[15px] [&>h3]:flex [&>h3]:items-center [&>h3]:justify-between [&>h3]:gap-2.5 [&>h3]:text-[13px] [&>h3]:font-semibold [&>h3]:text-[#665274] [&_select]:min-w-0 [&_select]:max-w-full [&_select]:rounded-[5px] [&_select]:border [&_select]:border-[#e6deef] [&_select]:bg-[#fdfbff] [&_select]:p-2 [&_select]:text-[13px] [&_select]:text-(--text) [&_input:not([type=checkbox])]:min-w-0 [&_input:not([type=checkbox])]:max-w-full [&_input:not([type=checkbox])]:rounded-[5px] [&_input:not([type=checkbox])]:border [&_input:not([type=checkbox])]:border-[#e6deef] [&_input:not([type=checkbox])]:bg-[#fdfbff] [&_input:not([type=checkbox])]:p-2 [&_input:not([type=checkbox])]:text-[13px] [&_input:not([type=checkbox])]:text-(--text) [&_label]:text-[13px] [&_label]:text-(--secondary-text) [&_textarea]:min-h-[65px] [&_textarea]:w-full [&_textarea]:min-w-0 [&_textarea]:resize-y [&_textarea]:rounded-[5px] [&_textarea]:border [&_textarea]:border-[#e5daed] [&_textarea]:bg-[#fdfbff] [&_textarea]:p-[9px] [&_textarea]:text-[13px] [&_textarea]:leading-[1.8] [&_textarea]:text-(--text)',
  detailIntro:
    'flex items-center gap-[11px] border-b border-[#eff0f5] px-[21px] py-5 [&>div]:min-w-0 [&>div]:flex-1 [&_strong]:text-[13px] [&_strong]:text-[#75617f] [&_p]:mt-1 [&_p]:text-[13px] [&_p]:leading-[1.9] [&_p]:whitespace-pre-wrap [&_p]:break-words [&_p]:text-[#786582]',
  detailSummary: 'flex items-center gap-2 border-b border-[#eff0f5] px-[21px] py-5',
  infoGrid:
    'grid grid-cols-2 gap-[15px] text-[13px] text-[#5e4d6a] [&_dt]:mb-1.5 [&_dt]:text-xs [&_dt]:text-[#70617a] [&_dd]:m-0 [&_dd]:text-[13px] [&_dd]:leading-[1.7] [&_dd]:break-words [&_dd]:text-[#5e4d6a] [&>div]:min-w-0',
  detailList:
    'm-0 flex flex-col gap-[13px] [&>div]:flex [&>div]:items-start [&>div]:justify-between [&>div]:gap-3 [&>div]:text-[13px] [&>div]:leading-[1.8] [&>div]:text-[#5e4d6a] [&_dt]:shrink-0 [&_dt]:text-xs [&_dt]:text-[#70617a] [&_dd]:m-0 [&_dd]:text-right [&_dd]:break-words',
  recordActions:
    'mt-3.5 flex flex-wrap items-center gap-2 [&_.button]:px-2.5 [&_.button]:py-2 [&_.button]:text-[13px]',
  recordActionsPadded:
    'mt-3.5 flex flex-wrap items-center gap-2 px-5 [&_.button]:px-2.5 [&_.button]:py-2 [&_.button]:text-[13px]',
  recordLink:
    'my-[3px] inline-flex items-center gap-1.5 text-[13px] leading-[1.8] text-[#684b8d] hover:text-[#795596] hover:underline',
  noteForm: 'flex flex-col gap-[9px] [&_.button]:self-end [&_.button]:text-[11px]',
  commentList:
    'm-0 flex list-none flex-col gap-[15px] p-0 [&_li]:rounded-md [&_li]:border [&_li]:border-[#eee5f5] [&_li]:bg-[#fcfaff] [&_li]:p-3 [&_li]:text-[13px] [&_li]:leading-[1.8] [&_li]:text-[#705480] [&_li_p]:whitespace-pre-wrap [&_li_p]:break-words [&_time]:mt-[7px] [&_time]:block [&_time]:text-xs [&_time]:text-[#786582] [&_small]:mt-[7px] [&_small]:block [&_small]:text-xs [&_small]:text-[#786582] [&_strong]:text-[9px] [&_strong]:text-[#9b7daf]',
  tagList: 'my-2.5 flex flex-wrap gap-1.5',
  tag: 'inline-flex items-center gap-[5px] rounded border border-[#e9ddf3] bg-[#f8f2fc] px-[7px] py-1 text-xs text-[#77558b] [&>button]:flex [&>button]:items-center [&>button]:p-0 [&>button]:text-[#b09ac0]',
  slaBase:
    'my-3 flex items-start gap-2.5 rounded-[7px] border px-3.5 py-[13px] text-[13px] leading-[1.8] [&_strong]:block [&_strong]:text-[11px] [&_strong]:font-semibold [&_small]:mt-1 [&_small]:block [&_small]:text-xs [&_small]:text-inherit',
  slaNormal: 'border-[#e8eddd] bg-[#f7faf1] text-[#58682f]',
  slaOverdue: 'border-[#f1e3d1] bg-[#fffbf3] text-[#80602d]',
  timeline:
    'm-0 flex list-none flex-col p-0 [&>li]:relative [&>li]:ml-[5px] [&>li]:flex [&>li]:gap-2.5 [&>li]:border-l [&>li]:border-[#e8deef] [&>li]:pb-4 [&>li]:pl-[13px] [&>li>svg]:mt-[3px] [&>li>svg]:-ml-5 [&>li>svg]:bg-white [&>li>svg]:text-[#b5a0c8] [&_strong]:block [&_strong]:text-[13px] [&_strong]:leading-[1.8] [&_strong]:font-medium [&_strong]:text-[#705480] [&_time]:mt-[3px] [&_time]:block [&_time]:text-xs [&_time]:leading-[1.8] [&_time]:text-[#786582] [&_p]:mt-[5px] [&_p]:text-[13px] [&_p]:leading-[1.8] [&_p]:break-words [&_p]:text-[#786582]',
  trackingDot:
    'mt-1 -ml-[17px] h-2 w-2 shrink-0 rounded-full border-2 border-[#f9f4fd] bg-[#c4afd8]',
  inlineNotice:
    'mb-[18px] flex items-start gap-2 rounded-[7px] border border-[#e8e5f4] bg-[#f8f6fd] px-[13px] py-[11px] text-[13px] leading-[1.8] text-[#705480] [&>svg]:mt-0.5 [&>svg]:shrink-0 [&>svg]:text-[#baa7d1]',
  muted: 'text-xs leading-[1.8] text-[#70617a]',
  formHint: 'mt-[5px] text-xs leading-[1.8] text-[#70617a]',
  empty:
    'flex flex-col items-center justify-center gap-2.5 px-5 py-[50px] text-center text-[#c2b0d2] [&_h3]:text-sm [&_h3]:text-[#a38eb6] [&_p]:text-[11px] [&_p]:leading-[1.9] [&_p]:text-[#baabc7] [&_.button]:mt-[5px] [&_.button]:text-[10px]',
  loading:
    'flex min-h-[60dvh] flex-col items-center justify-center gap-4 p-10 text-center text-[#ac93be] [&_h2]:text-[17px] [&_h2]:text-[#91789f] [&_p]:max-w-[550px] [&_p]:text-xs [&_p]:leading-[1.9] [&_p]:text-[#af98bf]',
  form: 'p-0 [&>.modal-body]:p-6 max-[640px]:[&>.modal-body]:p-5',
  fieldGrid: 'grid grid-cols-2 gap-4 max-[640px]:grid-cols-1 max-[640px]:gap-[15px]',
  field:
    'mb-[15px] flex min-w-0 flex-col gap-1.5 text-[13px] font-medium text-(--secondary-text) [&_input]:w-full [&_input]:min-w-0 [&_input]:rounded-[5px] [&_input]:border [&_input]:border-[#e6dced] [&_input]:bg-white [&_input]:px-2.5 [&_input]:py-[9px] [&_input]:text-[13px] [&_input]:font-normal [&_input]:text-(--text) [&_input::placeholder]:text-[#786582] [&_select]:w-full [&_select]:min-w-0 [&_select]:rounded-[5px] [&_select]:border [&_select]:border-[#e6dced] [&_select]:bg-white [&_select]:px-2.5 [&_select]:py-[9px] [&_select]:text-[13px] [&_select]:font-normal [&_select]:text-(--text) [&_textarea]:min-h-[83px] [&_textarea]:w-full [&_textarea]:min-w-0 [&_textarea]:resize-y [&_textarea]:rounded-[5px] [&_textarea]:border [&_textarea]:border-[#e6dced] [&_textarea]:bg-white [&_textarea]:px-2.5 [&_textarea]:py-[9px] [&_textarea]:text-[13px] [&_textarea]:leading-[1.8] [&_textarea]:font-normal [&_textarea]:text-(--text) [&_textarea::placeholder]:text-[#786582]',
  fieldInGrid:
    'm-0 flex min-w-0 flex-col gap-1.5 text-[13px] font-medium text-(--secondary-text) [&_input]:w-full [&_input]:min-w-0 [&_input]:rounded-[5px] [&_input]:border [&_input]:border-[#e6dced] [&_input]:bg-white [&_input]:px-2.5 [&_input]:py-[9px] [&_input]:text-[13px] [&_input]:font-normal [&_input]:text-(--text) [&_input::placeholder]:text-[#786582] [&_select]:w-full [&_select]:min-w-0 [&_select]:rounded-[5px] [&_select]:border [&_select]:border-[#e6dced] [&_select]:bg-white [&_select]:px-2.5 [&_select]:py-[9px] [&_select]:text-[13px] [&_select]:font-normal [&_select]:text-(--text) [&_textarea]:min-h-[83px] [&_textarea]:w-full [&_textarea]:min-w-0 [&_textarea]:resize-y [&_textarea]:rounded-[5px] [&_textarea]:border [&_textarea]:border-[#e6dced] [&_textarea]:bg-white [&_textarea]:px-2.5 [&_textarea]:py-[9px] [&_textarea]:text-[13px] [&_textarea]:leading-[1.8] [&_textarea]:font-normal [&_textarea]:text-(--text)',
  formSection:
    'mt-[22px] border-t border-[#eee5f5] pt-[18px] [&>h3]:mb-[15px] [&>h3]:text-[11px] [&>h3]:text-[#a087b3]',
  formError:
    'ops-form-error my-3.5 rounded-md border border-[#f1dbe3] bg-[#fff2f5] px-3 py-2.5 text-[13px] leading-[1.8] text-[#963f5d]',
  shippingPreview: 'my-[15px] rounded-[7px] border border-[#ebe1f3] bg-[#faf7fd] p-[15px]',
  demoBanner:
    'mb-5 flex items-start gap-[9px] rounded-[7px] border border-[#efe4d0] bg-[#fffcf4] px-[15px] py-3 text-xs leading-[1.8] text-[#80602d] [&>svg]:mt-0.5 [&>svg]:shrink-0',
  demoLabel:
    'inline-flex rounded-[3px] border border-[#eee2ca] bg-[#fffaf0] px-1 py-0.5 text-[10px] tracking-[0.6px] text-[#80602d]',
  description: 'mt-3 text-[11px] leading-[1.9] whitespace-pre-wrap break-words text-[#7b6b89]',
  relatedRecord:
    'flex items-center justify-between gap-3 border-b border-[#f0e9f6] py-2.5 last:border-b-0 [&_small]:mt-[3px] [&_small]:block [&_small]:text-xs [&_small]:text-[#786582]',
  overdue: 'text-[9px] text-[#b77981]',
  badges: 'mb-3 flex flex-wrap gap-2',
  lineList:
    'm-0 list-none divide-y divide-[#eee7f5] p-0 [&>li]:flex [&>li]:items-center [&>li]:justify-between [&>li]:gap-3 [&>li]:py-2.5 [&>li]:text-[13px] [&>li]:text-[#685075]',
} as const

export const OPS_METRIC_ICON_COLORS: Record<string, string> = {
  green: 'border-[#e5f0e8] bg-[#edf6f0] text-[#9bbda6]',
  amber: 'border-[#f6ecd9] bg-[#fcf4e8] text-[#cfb17c]',
  blue: 'border-[#e3ebf8] bg-[#eef3fc] text-[#98b0d4]',
  red: 'border-[#f4e3e6] bg-[#fbf0f1] text-[#d2a0ac]',
  default: 'border-[#e9e2f8] bg-[#f0ecfc] text-[#a18acf]',
}

export function opsBadgeClass(value: string): string {
  switch (value) {
    case 'active':
    case 'delivered':
    case 'paid':
    case 'resolved':
      return `${OPS.badgeBase} border-[#e3f0e8] bg-[#f0f8f3] text-[#38694b]`
    case 'open':
    case 'confirmed':
    case 'in_transit':
    case 'in_progress':
    case 'shipped':
      return `${OPS.badgeBase} border-[#e9e2f7] bg-[#f3f0fc] text-[#65508e]`
    case 'lead':
    case 'packing':
    case 'ready':
    case 'unpaid':
    case 'waiting':
      return `${OPS.badgeBase} border-[#f5ecd9] bg-[#fdf8ed] text-[#7b6029]`
    case 'high':
      return `${OPS.badgeBase} border-[#f5e9d2] bg-[#fdf5e7] text-[#7b6029]`
    case 'urgent':
    case 'exception':
      return `${OPS.badgeBase} border-[#f6e0e7] bg-[#fcf0f3] text-[#91465e]`
    case 'cancelled':
    case 'returned':
    case 'inactive':
      return `${OPS.badgeBase} border-[#eeebf1] bg-[#f5f3f7] text-[#695d73]`
    default:
      return `${OPS.badgeBase} border-[#ebeaf2] bg-[#f2f2f8] text-[#62576f]`
  }
}
