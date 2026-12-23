export const NAV = {
  sidebar: (expanded: boolean) =>
    `main-sidebar relative z-[45] flex min-h-0 flex-col border-r border-(--border) bg-[#f8f9fc] transition-[width,padding,box-shadow] duration-[180ms] ease-out motion-reduce:transition-none min-[1200px]:data-[pinned=true]:shadow-none max-[640px]:hidden ${
      expanded
        ? 'main-sidebar-expanded w-[244px] min-w-(--rail) items-stretch px-3 pt-[18px] pb-3 shadow-[12px_0_32px_rgba(18,23,38,0.12)]'
        : 'w-(--rail) min-w-(--rail) items-center px-2 pt-[18px] pb-3 shadow-none'
    }`,
  top: (expanded: boolean) =>
    `mb-3 flex w-full items-center gap-1.5 ${expanded ? 'flex-row justify-start' : 'flex-col'}`,
  brandMark: (expanded: boolean) =>
    `flex h-10 items-center no-underline ${
      expanded
        ? 'w-auto justify-start gap-2 rounded-lg bg-transparent px-1 text-(--primary) hover:bg-[#f0edfc] [&_.ommi-logo-frame]:h-[34px] [&_.ommi-logo-frame]:w-[34px]'
        : 'w-10 justify-center [&_.ommi-logo-frame]:h-10 [&_.ommi-logo-frame]:w-10'
    }`,
  brandText: (expanded: boolean) =>
    expanded
      ? 'inline whitespace-nowrap text-[14px] font-bold tracking-[-0.02em] text-[#25283a]'
      : 'hidden',
  pinButton:
    'hidden min-[1200px]:grid ml-auto h-[34px] w-[34px] place-items-center rounded-lg text-(--secondary-text) hover:bg-(--primary-light) hover:text-(--primary) aria-[pressed=true]:bg-(--primary-light) aria-[pressed=true]:text-(--primary)',
  moduleNav: (expanded: boolean) =>
    `flex min-h-0 w-full flex-1 flex-col overflow-x-hidden overflow-y-auto pb-2 [scrollbar-width:thin] ${
      expanded ? 'items-stretch gap-1' : 'items-center gap-2'
    }`,
  moduleLinkWrapper: 'relative flex w-full justify-center',
  moduleLink: (expanded: boolean, active: boolean, withActiveBar = true) =>
    `module-link flex min-h-[42px] cursor-pointer items-center rounded-[9px] border-0 text-left no-underline pointer-coarse:min-h-[44px] focus-visible:outline-2 focus-visible:outline-(--primary) focus-visible:-outline-offset-2 [&>svg]:shrink-0 ${
      expanded
        ? 'w-full justify-start gap-2.5 px-3 text-[13px] [&>span]:inline [&>span]:truncate'
        : 'w-[44px] justify-center p-0 text-[12px] [&>span]:hidden'
    } ${
      active
        ? `active bg-(--primary-light) font-semibold text-(--primary) ${withActiveBar ? 'shadow-[inset_3px_0_var(--primary)]' : ''}`
        : 'bg-transparent text-[#696d7d] hover:bg-(--primary-light) hover:text-(--primary)'
    }`,
  navBottom: (expanded: boolean) =>
    `mt-auto flex flex-col gap-2 pt-2.5 ${expanded ? 'w-full items-stretch' : 'items-center'}`,
} as const

export const ACCT = {
  root: (expanded: boolean) => `relative mt-2 w-full ${expanded ? 'self-stretch' : 'self-center'}`,
  trigger: (expanded: boolean) =>
    `flex h-[56px] cursor-pointer items-center border-0 font-[inherit] text-left text-inherit no-underline focus-visible:outline-2 focus-visible:outline-[#6f5bb3] focus-visible:outline-offset-[3px] ${
      expanded
        ? 'sidebar-profile-card w-full min-w-0 justify-start gap-2.5 rounded-xl border border-(--border) bg-white px-2 py-1 shadow-[0_2px_6px_rgba(18,23,38,0.04)] transition-[background,border-color,box-shadow] duration-150 hover:border-[#ded8fc] hover:bg-[#fbfaff] hover:shadow-[0_3px_10px_rgba(66,50,145,0.08)]'
        : 'w-[46px] justify-center rounded-xl bg-transparent p-0'
    }`,
  avatar:
    'relative grid h-9 w-9 shrink-0 place-items-center rounded-full border-2 border-white bg-[#efedff] p-0 text-[12px] font-bold text-[#5b4acb] no-underline shadow-[0_0_0_1px_#e2def4]',
  avatarStatus:
    'absolute -right-px -bottom-px h-[9px] w-[9px] rounded-full border-2 border-white bg-[#36b487]',
  meta: 'flex min-w-0 flex-1 flex-col leading-tight',
  nameRow:
    'flex w-full items-center justify-between gap-1.5 [&>strong]:truncate [&>strong]:text-[12px] [&>strong]:leading-[1.2] [&>strong]:text-[#1f2230]',
  roleBadge:
    'rounded-[5px] bg-(--primary-light) px-[5px] py-px text-[9.5px] font-bold text-(--primary)',
  role: 'text-[10px] leading-[1.2] text-[#687083]',
  scope: 'truncate text-[9.5px] leading-[1.2] text-(--muted)',
  chevron: (open: boolean) =>
    `shrink-0 text-[#85899a] transition-transform duration-150 ${open ? 'rotate-180' : ''}`,
  popover:
    'absolute bottom-0 left-[calc(100%+12px)] z-[80] max-h-[min(72vh,620px)] w-[min(330px,calc(100vw-90px))] overflow-auto rounded-[14px] border border-(--border) bg-white p-4 text-[#25283a] shadow-[0_16px_42px_#25283a2e]',
  popoverHeading:
    'flex items-center gap-[11px] border-b border-(--border) pb-[13px] [&>div:last-child]:grid [&>div:last-child]:min-w-0 [&>div:last-child]:gap-[3px] [&_strong]:[overflow-wrap:anywhere] [&_strong]:text-[14px] [&_span]:text-[12px] [&_span]:text-[#777d8e]',
  avatarLarge:
    'grid h-10 w-10 shrink-0 place-items-center rounded-full bg-(--primary) text-[13px] font-bold text-white',
  details:
    'my-3.5 grid gap-[11px] [&>div]:grid [&>div]:gap-[3px] [&_dt]:text-[12px] [&_dt]:text-[#777d8e] [&_dd]:m-0 [&_dd]:[overflow-wrap:anywhere] [&_dd]:text-[13px] [&_dd]:font-semibold',
  passwordToggle:
    'flex w-full items-center gap-2 py-3 text-left text-[13px] font-semibold text-[#5f5a78] hover:text-(--primary)',
  passwordForm:
    'grid gap-2.5 border-b border-(--border) pt-0.5 pb-[13px] [&_label]:grid [&_label]:gap-[5px] [&_label]:text-[11px] [&_label]:font-semibold [&_label]:text-[#626779] [&_input]:w-full [&_input]:min-w-0 [&_input]:rounded-[7px] [&_input]:border [&_input]:border-[#dfe1e8] [&_input]:bg-white [&_input]:px-[9px] [&_input]:py-2 [&_input]:text-[12px] [&_input]:text-[#252735] [&_.button]:w-full [&_.button]:justify-center',
  permissions:
    'border-y border-(--border) py-2.5 [&_summary]:cursor-pointer [&_summary]:text-[13px] [&_summary]:font-semibold [&_ul]:mt-2.5 [&_ul]:mb-0 [&_ul]:grid [&_ul]:max-h-[190px] [&_ul]:gap-1.5 [&_ul]:overflow-auto [&_ul]:pl-[18px] [&_ul]:text-[12px] [&_ul]:text-[#555b6d] [&_p]:mt-[9px] [&_p]:mb-0 [&_p]:text-[12px] [&_p]:text-[#777d8e]',
  error: 'mt-[9px] mb-0 text-[12px] text-[#b42318]',
  success: 'mt-[9px] mb-0 text-[12px] text-[#16794b]',
  signout:
    'mt-[13px] flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-[#ead3d6] bg-white px-3 py-[9px] text-[13px] font-semibold text-[#a22d36] hover:not-disabled:bg-[#fff5f5] disabled:cursor-wait disabled:opacity-65',
} as const

export const CAT_DRAWER = {
  backdrop: 'fixed inset-0 z-[80] flex',
  overlay: 'absolute inset-0 bg-[rgba(15,20,34,0.22)]',
  panel:
    'relative z-[1] flex h-full w-[340px] max-w-[90vw] flex-col border-r border-(--border) bg-white shadow-[0_12px_36px_rgba(15,20,34,0.16)]',
  header: 'flex items-center justify-between border-b border-(--border) px-4 py-3.5',
  title: 'flex items-center gap-2.5 [&_h3]:text-[13.5px] [&_p]:text-[11px] [&_p]:text-(--muted)',
  icon: 'flex h-[34px] w-[34px] items-center justify-center rounded-[9px] bg-(--primary-light) text-(--primary)',
  search:
    'mx-3.5 my-2.5 flex items-center gap-2 rounded-[9px] border border-(--border) bg-[#f9fafc] px-2.5 py-[7px] transition-[border-color,background,box-shadow] duration-150 focus-within:border-[#c9c1f1] focus-within:bg-white focus-within:shadow-[0_0_0_3px_#8b80e61a] [&>svg]:shrink-0 [&>svg]:text-[#9298a8] [&_input]:w-full [&_input]:min-w-0 [&_input]:flex-1 [&_input]:border-0 [&_input]:bg-transparent [&_input]:py-0.5 [&_input]:text-[12px] [&_input]:text-[#45495a] [&_input::placeholder]:text-[#a0a5b2] [&_input::placeholder]:opacity-100 [&_input:focus-visible]:outline-none',
  body: 'flex flex-1 flex-col gap-1.5 overflow-y-auto px-3 pt-1.5 pb-4',
  nodeRow: (active: boolean) =>
    `flex items-center justify-between rounded-[9px] px-2 py-1.5 ${
      active ? 'bg-(--primary-light) text-(--primary)' : 'hover:bg-[#f6f7fb]'
    }`,
  expandToggle: 'flex h-6 w-6 items-center justify-center text-(--muted)',
  nodeSelect: 'flex flex-1 items-center justify-between gap-2 text-left',
  nodeLabel:
    'flex flex-col [&_strong]:text-[12.5px] [&_small]:text-[10.5px] [&_small]:text-(--muted)',
  nodeBadge:
    'rounded-[10px] bg-[#f0f2f7] px-[7px] py-0.5 text-[10.5px] font-semibold text-[#4b5063]',
  children: 'ml-[22px] flex flex-col gap-1 border-l-2 border-[#eef0f5] pl-2.5',
  subnode: (active: boolean) =>
    `flex items-center justify-between rounded-[7px] px-2 py-[5px] text-[11.5px] ${
      active
        ? 'bg-(--primary-light) font-semibold text-(--primary)'
        : 'text-[#4f5568] hover:bg-(--primary-light) hover:font-semibold hover:text-(--primary)'
    }`,
  attachedProducts: 'mt-1 flex flex-col gap-1',
  productItem:
    'flex items-center gap-[7px] rounded-[7px] border border-[#f0f1f6] bg-[#f9fafc] px-2 py-[5px]',
  productInfo:
    'flex flex-col [&_strong]:text-[11.5px] [&_small]:text-[10px] [&_small]:text-(--muted)',
  categoryTag:
    'whitespace-nowrap rounded-[5px] bg-[#f1f3f8] px-1.5 py-px text-[10px] font-semibold text-[#555b6e]',
} as const

export const CH_BAR = {
  header:
    'channel-bar flex h-[76px] shrink-0 items-center justify-between gap-5 border-b border-(--border) bg-white px-[27px] max-[1350px]:gap-3.5 max-[1350px]:px-5 max-[1023px]:gap-2.5 max-[1023px]:px-[18px] max-[767px]:gap-[7px] max-[640px]:grid max-[640px]:h-24 max-[640px]:min-h-24 max-[640px]:grid-cols-[minmax(0,1fr)_auto] max-[640px]:grid-rows-[34px_29px] max-[640px]:gap-x-3 max-[640px]:gap-y-[7px] max-[640px]:px-[17px] max-[640px]:py-2.5 max-[375px]:gap-[5px] max-[375px]:px-2.5',
  brand:
    'workspace-brand flex shrink-0 items-center gap-[11px] whitespace-nowrap max-[1279px]:min-w-[200px] max-[1023px]:min-w-0 max-[767px]:gap-[5px] max-[640px]:col-start-1 max-[640px]:row-start-1 max-[640px]:gap-[3px]! max-[375px]:gap-0!',
  brandName:
    'text-[22px] font-[750] tracking-[-1.1px] text-[#303147] max-[1023px]:text-[20px] max-[767px]:text-[19px] max-[640px]:text-[21px] max-[375px]:text-[18px]',
  divider: 'mx-2 h-[21px] w-px bg-(--border) max-[1350px]:hidden',
  workspaceLabel:
    'flex items-center gap-2.5 text-[11px] text-[#989baa] max-[1350px]:hidden [&_strong]:font-[550] [&_strong]:text-[#525564]',
  integrations:
    'flex min-w-0 max-w-[540px] shrink items-center justify-start gap-3 overflow-x-auto px-[3px] py-[5px] [scrollbar-width:thin] max-[1350px]:max-w-[410px] max-[1350px]:gap-2 max-[1023px]:gap-[7px] max-[767px]:gap-1.5 max-[640px]:col-span-full max-[640px]:row-start-2 max-[640px]:m-0 max-[640px]:max-w-full max-[640px]:justify-center max-[640px]:gap-5 max-[375px]:gap-1',
  integrationBtn: (active: boolean) =>
    `relative grid h-9 w-[37px] shrink-0 place-items-center rounded-[10px] border bg-white shadow-[0_2px_3px_#27304b03] hover:border-[#d7d1f5] hover:shadow-[0_4px_10px_#34315b0a] max-[1023px]:h-[33px] max-[1023px]:w-8 max-[1023px]:rounded-lg max-[640px]:h-7 max-[640px]:w-7 max-[640px]:rounded-[7px] max-[640px]:border-[#f1edf6] max-[640px]:shadow-none max-[640px]:[&_svg]:h-[15px] max-[640px]:[&_svg]:w-[15px] max-[640px]:[&_.channel-phone]:h-2 max-[640px]:[&_.channel-phone]:w-2 max-[375px]:h-[25px] max-[375px]:w-[22px] ${
      active ? 'border-[#b8acee] bg-[#f4f1ff] shadow-[0_0_0_2px_#ece6ff]' : 'border-(--border)'
    }`,
  manageBtn:
    'relative grid h-9 w-[37px] shrink-0 place-items-center rounded-lg border border-[#dbd1ef] bg-white text-[#7057bb] shadow-[0_2px_3px_#27304b03] hover:border-[#d7d1f5] hover:shadow-[0_4px_10px_#34315b0a] max-[1023px]:h-[33px] max-[1023px]:w-8 max-[640px]:h-7 max-[640px]:w-7 max-[640px]:shadow-none max-[640px]:[&_svg]:h-[15px] max-[640px]:[&_svg]:w-[15px] max-[375px]:h-[25px] max-[375px]:w-[22px]',
  connectionDot: (unverified: boolean) =>
    `absolute -right-0.5 -bottom-0.5 h-2 w-2 rounded-full border-2 border-white max-[640px]:-right-px max-[640px]:-bottom-px max-[640px]:h-1.5 max-[640px]:w-1.5 max-[640px]:border-[1.5px] ${
      unverified ? 'bg-[#c4c6cf]' : 'bg-[#43b98d]'
    }`,
  envPill:
    'flex items-center gap-[7px] whitespace-nowrap rounded-md border border-[#eee9dd] bg-[#fffcf6] px-2.5 py-[7px] text-[11px] font-[550] text-[#785322] max-[1279px]:text-[9px] max-[1023px]:px-1.5 max-[1023px]:py-[5px] max-[1023px]:text-[7px] max-[767px]:hidden',
  envDot: 'inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-[#d5a44d]',
} as const

export const INBOX_SB = {
  aside: (collapsed: boolean, mobileOpen: boolean) =>
    `flex min-h-0 min-w-0 flex-col overflow-x-hidden overflow-y-auto border-r border-(--border) bg-[#fbfbfd] [scrollbar-width:thin] max-[767px]:fixed max-[767px]:top-[76px] max-[767px]:bottom-0 max-[767px]:left-[60px] max-[767px]:z-[50] max-[767px]:w-[210px] max-[767px]:shadow-[10px_0_30px_#31233e10] max-[767px]:transition-transform max-[767px]:duration-200 max-[640px]:top-24 max-[640px]:left-0 max-[640px]:w-[235px] ${
      mobileOpen
        ? 'max-[767px]:visible max-[767px]:translate-x-0'
        : 'max-[767px]:invisible max-[767px]:-translate-x-[280px] max-[640px]:-translate-x-[245px]'
    } ${collapsed ? 'collapsed' : ''}`,
  heading: (collapsed: boolean) =>
    `flex h-16 flex-[0_0_64px] items-center min-[1600px]:px-6 max-[1350px]:px-3.5 max-[1023px]:px-3 max-[767px]:justify-between max-[767px]:px-5 max-[640px]:h-[76px] ${
      collapsed ? 'justify-center px-[15px]' : 'justify-between px-[18px]'
    }`,
  headingTitle: (collapsed: boolean) =>
    `flex items-center gap-2 text-[21px] max-[1023px]:text-[19px] ${
      collapsed ? 'hidden max-[767px]:flex' : ''
    }`,
  headingDot: 'h-1.5 w-1.5 rounded-full bg-[#8273df]',
  collapseControl: 'icon-button max-[767px]:hidden',
  mobileClose: 'icon-button mobile-close hidden! max-[767px]:inline-flex!',
  navGroup: (collapsed: boolean, secondary = false) =>
    `flex shrink-0 flex-col gap-[3px] min-[1600px]:px-[15px] max-[1023px]:px-2 max-[767px]:px-3 ${
      collapsed ? 'px-2' : 'px-2.5'
    } ${secondary && collapsed ? 'mt-7' : ''}`,
  navItem: (collapsed: boolean, active: boolean) =>
    `relative flex h-[35px] w-full items-center gap-2.5 whitespace-nowrap rounded-[7px] text-left text-[11px] min-[1600px]:text-[12px] max-[1350px]:gap-2 max-[1350px]:px-[7px] max-[1350px]:text-[10px] max-[1023px]:gap-[7px] max-[1023px]:px-1.5 max-[1023px]:text-[9px] max-[1023px]:[&_svg]:w-[15px] max-[767px]:justify-start max-[767px]:gap-2.5 max-[767px]:px-3 max-[767px]:text-[12px] ${
      collapsed ? 'justify-center p-0' : 'px-2.5'
    } ${
      active
        ? 'bg-[#ede9fa] font-semibold text-[#6556cd]'
        : 'text-[#697285] hover:bg-[#f0eef8] hover:text-[#5e54ba]'
    }`,
  dashboardLink:
    'hidden max-[640px]:flex max-[640px]:min-h-10 max-[640px]:w-full max-[640px]:items-center max-[640px]:gap-2.5 max-[640px]:rounded-[7px] max-[640px]:px-3 max-[640px]:text-[12px] max-[640px]:text-[#655282] max-[640px]:no-underline max-[640px]:hover:bg-[#f0eef8] max-[640px]:hover:text-[#5e54ba] [&>span]:flex-1',
  navLabel: (collapsed: boolean) =>
    `min-w-0 flex-1 truncate ${collapsed ? 'hidden max-[767px]:inline' : ''}`,
  count: (collapsed: boolean, active: boolean, secondary = false) =>
    `min-w-[15px] shrink-0 text-center ${secondary ? 'text-[9px]' : 'text-[10px]'} ${
      active ? 'rounded-[4px] bg-[#dcd5f7] px-1 py-px text-[#7564c8]' : 'text-(--secondary-text)'
    } ${collapsed ? 'hidden max-[767px]:inline' : ''}`,
  sectionLabel: (collapsed: boolean) =>
    `mx-5 mt-4 mb-2 shrink-0 text-[11px] font-semibold tracking-[1.3px] text-(--secondary-text) ${
      collapsed ? 'hidden max-[767px]:block' : ''
    }`,
  bottom: (collapsed: boolean) =>
    `mt-auto shrink-0 px-3 pt-3 pb-2.5 max-[1350px]:px-[11px] max-[767px]:px-4 max-[767px]:py-[22px] ${
      collapsed ? 'hidden max-[767px]:block' : ''
    }`,
  status:
    'mt-2.5 flex items-center gap-[5px] whitespace-nowrap text-[8px] text-[#939cab] max-[1350px]:text-[7px] max-[1023px]:text-[6px] max-[767px]:text-[9px]',
  onlineDot: 'inline-block h-[5px] w-[5px] shrink-0 rounded-full bg-[#51b998]',
  demoCaption:
    'ml-auto rounded-[3px] border border-[#e6e5ed] px-[3px] py-px text-[6px] tracking-[0.8px] text-[#b1a8c0] max-[1350px]:text-[5px] max-[1023px]:hidden',
  overlay:
    'hidden max-[767px]:fixed max-[767px]:inset-[76px_0_0_60px] max-[767px]:z-[45] max-[767px]:block max-[767px]:bg-[#2820343a] max-[640px]:inset-[96px_0_0]',
} as const

export const UI_DIALOG = {
  savingIndicator:
    'fixed bottom-2 left-1/2 z-[150] flex items-center gap-[5px] rounded-xl border border-[#e8e0f0] bg-white px-2 py-1 text-[8px] text-[#9a88ac] shadow-[0_2px_6px_#34214012] max-[640px]:bottom-[3px]',
  helpContent:
    'flex flex-col gap-[15px] p-6 [&_h3]:text-[18px] [&_h3]:text-[#5a476c] [&>p]:text-[12px] [&>p]:leading-[1.9] [&>p]:text-[#7b6a8b] [&>.button]:self-start',
  helpSymbol:
    'grid h-12 w-12 place-items-center rounded-[13px] border border-[#e9dff5] bg-[#f4eefd] text-[#9580bf]',
  helpItem:
    'flex items-center gap-3 text-[11px] leading-[2.4] text-[#8e7b9e] [&_kbd]:mr-[7px] [&_kbd]:border-[#e4d7ee] [&_kbd]:text-[10px] [&_kbd]:text-[#a78bbd]',
  modeExplanation:
    'rounded-lg border border-[#eee4f6] bg-[#faf7fd] p-3.5 [&_strong]:text-[11px] [&_strong]:font-semibold [&_strong]:text-[#78628a] [&_p]:mt-[5px] [&_p]:text-[10px] [&_p]:leading-[1.9] [&_p]:text-[#8e7b9e]',
  modulePreview:
    'modal-body flex flex-col items-center gap-[15px] text-center [&_h3]:text-[16px] [&_h3]:text-[#a28ab4] [&_p]:text-[12px] [&_p]:leading-[1.9] [&_p]:text-[#8c799e] max-[640px]:[&_p]:text-[11px]',
  emptyIcon:
    'mb-1 grid h-16 w-16 place-items-center rounded-[19px] border border-[#eae3f4] bg-[#f5f1fb] text-[#b9a4cf]',
  toastContainer:
    'pointer-events-none fixed right-6 bottom-[25px] z-[130] flex max-w-[min(440px,calc(100vw-32px))] flex-col gap-[9px] max-[640px]:right-3.5 max-[640px]:bottom-[15px]',
  toast: (kind: 'success' | 'error') =>
    `pointer-events-auto flex animate-[toast-in_0.2s] items-center gap-2.5 rounded-[9px] border bg-white py-3 pr-2.5 pl-3.5 shadow-[0_6px_30px_#2a263118] [&>span]:flex-1 [&>span]:text-[11px] [&>span]:leading-[1.6] [&>span]:text-[#777183] ${
      kind === 'error'
        ? 'border-[#efdee5] [&>svg]:text-[#ca8c9b]'
        : 'border-[#e5e9e7] [&>svg]:text-[#8eb7a0]'
    }`,
  loadingLayout: (showInboxNavigation: boolean) =>
    `grid min-h-0 flex-1 bg-white max-[767px]:grid-cols-[var(--list)_1fr] max-[640px]:grid-cols-1 ${
      showInboxNavigation
        ? 'grid-cols-[var(--sidebar)_var(--list)_1fr]'
        : 'grid-cols-[var(--list)_1fr]'
    }`,
  skeletonSidebar: 'border-r border-[#f0edf5] bg-[#faf9fc] px-[15px] py-10 max-[767px]:hidden',
  skeletonLine:
    'mb-[25px] h-3 animate-[pulse_1.5s_ease-in-out_infinite] rounded-[4px] bg-[#eeeaf5]',
  skeletonList: 'border-r border-[#eee9f5] px-[17px] py-[30px]',
  skeletonItem:
    'mb-[30px] flex gap-2.5 [&>span]:h-[35px] [&>span]:w-[35px] [&>span]:animate-[pulse_1.5s_infinite] [&>span]:rounded-full [&>span]:bg-[#efeaf6] [&>div]:flex-1',
  skeletonItemLine: (first: boolean) =>
    `mb-2.5 h-[9px] animate-[pulse_1.5s_ease-in-out_infinite] rounded-[4px] bg-[#eeeaf5] ${
      first ? 'w-[60%]' : ''
    }`,
  skeletonWorkspace: 'p-[30px] max-[640px]:hidden',
  skeletonWorkspaceLine:
    'mb-[70px] h-3 w-[40%] animate-[pulse_1.5s_ease-in-out_infinite] rounded-[4px] bg-[#eeeaf5]',
  skeletonBubble: (variant: 'left' | 'right' | 'tall') =>
    `my-[30px] w-[65%] animate-[pulse_1.5s_infinite] rounded-[9px] ${
      variant === 'right'
        ? 'ml-auto h-[60px] bg-[#eae1f3]'
        : variant === 'tall'
          ? 'h-[130px] bg-[#f4eff9]'
          : 'h-[60px] bg-[#f4eff9]'
    }`,
} as const
