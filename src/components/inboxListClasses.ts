export const INBOX_SHELL = {
  layout: (detailsOpen: boolean) =>
    `grid min-h-0 flex-1 overflow-hidden transition-[grid-template-columns] duration-200 max-[640px]:relative max-[640px]:flex ${
      detailsOpen
        ? 'grid-cols-[var(--list)_minmax(0,1fr)_var(--details)] max-[1279px]:grid-cols-[var(--list)_minmax(0,1fr)]'
        : 'grid-cols-[var(--list)_minmax(0,1fr)]'
    }`,
  detailsOverlay:
    'hidden max-[1279px]:fixed max-[1279px]:top-[76px] max-[1279px]:right-0 max-[1279px]:bottom-0 max-[1279px]:left-[68px] max-[1279px]:z-[40] max-[1279px]:block max-[1279px]:bg-[#1e1b2e]/35 max-[1279px]:backdrop-blur-[1px] max-[1023px]:left-[60px] max-[640px]:top-24 max-[640px]:left-0',
  pageError:
    'flex flex-1 flex-col items-center justify-center gap-3 p-[30px] text-center [&_h2]:text-[18px] [&_h2]:text-[#8b789e] [&>p]:max-w-[470px] [&>p]:text-[12px] [&>p]:leading-[1.8] [&>p]:text-[#ab96bd] [&>div:last-child]:mt-3 [&>div:last-child]:flex [&>div:last-child]:gap-2.5',
  noSelection:
    'flex min-w-0 flex-col items-center justify-center gap-3 bg-[#fcfbfe] p-[30px] text-center',
  emptyState:
    'flex h-full min-h-[230px] flex-col items-center justify-center gap-3 p-[30px] text-center',
  emptyHeading: 'text-[14px] text-[#514565]',
  emptyBody: 'max-w-[270px] text-[13px] leading-[1.8] text-[#685b78]',
  emptyIcon:
    'mb-1 grid h-16 w-16 place-items-center rounded-[19px] border border-[#eae3f4] bg-[#f5f1fb] text-[#b9a4cf]',
} as const

export const INBOX_LIST = {
  panel:
    'conversation-list-panel flex min-h-0 min-w-0 flex-col border-r border-(--border) bg-white max-[640px]:w-full max-[640px]:shrink-0 max-[640px]:border-0 [.show-mobile-chat_&]:max-[640px]:hidden',
  heading:
    'flex h-20 shrink-0 items-center justify-between px-5 max-[1350px]:px-4 max-[640px]:h-[78px] max-[640px]:px-[22px] [&>div]:min-w-0 [&_.icon-button]:ml-[7px]',
  headingLeft: 'flex min-w-0 items-center gap-2 max-[1023px]:gap-1.5',
  categoryTrigger: (selected: boolean) =>
    `icon-button ml-0! flex h-8 w-8 items-center justify-center rounded-lg border ${
      selected
        ? 'selected border-[#d6cff8] bg-(--primary-light) text-(--primary)'
        : 'border-(--border) text-[#54596b] hover:border-[#d6cff8] hover:bg-(--primary-light) hover:text-(--primary)'
    }`,
  mailboxPicker: 'relative inline-flex max-w-full items-center',
  mailboxHeading:
    'min-w-0 truncate text-[15px] tracking-[-0.4px] min-[1600px]:text-[16px] max-[1023px]:text-[13px] max-[640px]:text-[18px]',
  mailboxTrigger: (open: boolean) =>
    `inline-flex max-w-full cursor-pointer items-center gap-2 truncate rounded-[4px] bg-transparent py-[3px] font-[inherit] tracking-[inherit] text-inherit hover:text-[#6556cd] focus-visible:outline-2 focus-visible:outline-[#d8d1f3] focus-visible:outline-offset-[3px] max-[1023px]:gap-[5px] [&>svg]:shrink-0 [&>svg]:transition-transform [&>svg]:duration-150 ${
      open ? 'text-[#6556cd] [&>svg]:rotate-180' : ''
    }`,
  mailboxSymbol: (view: string) =>
    `grid h-[26px] w-[26px] flex-[0_0_26px] place-items-center rounded-lg border max-[1023px]:h-[23px] max-[1023px]:w-[23px] max-[1023px]:flex-[0_0_23px] max-[1023px]:rounded-[7px] ${
      view === 'views'
        ? 'border-[#f4e8cc] bg-[#fff8e9] text-[#b6822a]'
        : view === 'archive'
          ? 'border-[#e7eaf0] bg-[#f3f5f8] text-[#788294]'
          : 'border-[#e8e3f8] bg-[#f3f0fc] text-[#7463d2]'
    }`,
  mailboxLabel: 'truncate',
  mailboxMenu:
    'absolute top-[calc(100%+6px)] left-0 z-[80] min-w-[218px] rounded-[10px] border border-[#ece8f3] bg-white p-1.5 shadow-[0_12px_30px_#2920381c]',
  mailboxOption: (active: boolean) =>
    `flex min-h-[38px] w-full items-center gap-[9px] whitespace-nowrap rounded-[7px] px-2.5 text-left hover:bg-[#f7f5fc] hover:text-[#6556cd] focus-visible:bg-[#f7f5fc] focus-visible:text-[#6556cd] focus-visible:outline-none [&>span:first-of-type]:flex-1 ${
      active ? 'bg-[#f0edfb] font-semibold text-[#6556cd]' : 'text-[#626779]'
    }`,
  mailboxCount: (active: boolean) =>
    `min-w-[22px] rounded-[5px] px-[5px] py-0.5 text-center text-[10px] ${
      active ? 'bg-[#ded8f7] text-[#6556cd]' : 'bg-[#f2f3f6] text-[#9297a5]'
    }`,
  count: 'mt-[5px] flex items-center gap-[5px] text-[11px] text-(--secondary-text)',
  countCategory: 'truncate',
  filterToggle: (selected: boolean) =>
    `icon-button relative h-7 w-7 border border-[#edeef2] ${selected ? 'selected' : ''}`,
  filterDot: 'absolute top-[3px] right-[3px] h-[5px] w-[5px] rounded-full bg-(--primary)',
  search:
    'mx-[18px] mb-[18px] flex h-[34px] shrink-0 items-center gap-2 rounded-[7px] border border-[#edeff3] bg-[#f8f9fb] px-2.5 text-[#9ea3b0] max-[1023px]:mx-3.5 max-[640px]:mx-5 max-[640px]:mb-[18px] max-[640px]:h-[39px] [&_input]:h-full [&_input]:min-w-0 [&_input]:flex-1 [&_input]:border-0 [&_input]:bg-transparent [&_input]:text-[12px] [&_input]:text-[#596173] [&_input::placeholder]:text-(--secondary-text) [&_.icon-button]:w-4 [&_kbd]:px-1 [&_kbd]:py-0 [&_kbd]:text-[9px]',
  statusTabs:
    'flex h-9 shrink-0 justify-between gap-2 border-b border-(--border) px-[18px] max-[1350px]:gap-4 max-[1023px]:gap-3.5 max-[1023px]:px-3.5 max-[640px]:h-[41px] max-[640px]:gap-[30px] max-[640px]:px-[22px]',
  statusTab: (active: boolean) =>
    `relative flex items-start gap-1 whitespace-nowrap pb-[11px] text-[12px] [[lang='vi']_&]:text-[10px] max-[640px]:text-[12px] max-[640px]:[[lang='vi']_&]:text-[12px] [&>span]:rounded-[3px] [&>span]:bg-[#f0f0f6] [&>span]:px-1 [&>span]:py-px [&>span]:text-[8px] [&>span]:text-[#9294aa] max-[640px]:[&>span]:text-[10px] ${
      active
        ? 'font-[650] text-[#6a5ad2] after:absolute after:right-0 after:-bottom-px after:left-0 after:h-0.5 after:rounded-[3px] after:bg-[#7561dd] after:content-[""]'
        : 'font-medium text-(--secondary-text)'
    }`,
  listSort:
    'flex h-[37px] shrink-0 items-center justify-between border-b border-[#f1f2f6] px-[18px] text-[8px] text-[#a9adba] max-[640px]:h-10 max-[640px]:px-[22px] max-[640px]:text-[9px] [&>span]:flex [&>span]:items-center [&>span]:gap-[5px]',
  liveDot: 'inline-block h-1 w-1 shrink-0 rounded-full bg-[#51b998]',
  onlineDot: 'inline-block h-[5px] w-[5px] shrink-0 rounded-full bg-[#51b998]',
  items: 'min-h-0 flex-1 overflow-auto pb-3',
  footer:
    'flex h-[34px] shrink-0 items-center justify-center gap-1.5 border-t border-(--border) bg-[#fcfcfd] text-[8px] text-[#a4a8b5] max-[640px]:text-[9px] [&>svg]:ml-2.5 [&>svg]:text-[#9eb8aa]',
  filters:
    'grid animate-[drop-in_0.15s] gap-[9px] border-b border-(--border) bg-[#faf9fd] px-[18px] py-3.5 [&_label]:flex [&_label]:items-center [&_label]:justify-between [&_label]:gap-2 [&_label]:text-[10px] [&_label]:leading-[1.3] [&_label]:text-[#878398] [&_select]:h-7 [&_select]:w-[150px] [&_select]:max-w-[65%] [&_select]:shrink-0 [&_select]:rounded-[4px] [&_select]:border [&_select]:border-[#e8e4f2] [&_select]:bg-white [&_select]:px-[6px] [&_select]:py-0 [&_select]:text-[10px] [&_select]:text-[#656176]',
  textButton: 'py-1 text-left text-[10px] text-(--primary)',
} as const

export const INBOX_ITEM = {
  button: (selected: boolean) =>
    `relative flex min-h-[105px] w-full items-start gap-3 border-b border-l-[3px] border-b-[#f0f1f5] px-[17px] pt-[19px] pb-[17px] text-left min-[1600px]:min-h-[113px] min-[1600px]:px-5 min-[1600px]:py-[21px] max-[1350px]:gap-2.5 max-[1350px]:px-3 max-[1023px]:gap-[9px] max-[1023px]:px-2.5 max-[1023px]:py-[18px] max-[640px]:min-h-[112px] max-[640px]:gap-3.5 max-[640px]:px-[21px] max-[640px]:py-5 ${
      selected ? 'border-l-[#8870dd] bg-[#f4f1fc]' : 'border-l-transparent hover:bg-[#faf9ff]'
    }`,
  preview: 'block min-w-0 flex-1',
  nameRow: 'flex items-center justify-between gap-[5px]',
  name: (unread: boolean) =>
    `truncate text-[14px] tracking-[-0.1px] min-[1600px]:text-[13px] max-[1023px]:text-[10px] max-[640px]:text-[13px] ${
      unread ? 'font-[650] text-[#303447]' : 'font-semibold text-[#545969]'
    }`,
  time: 'whitespace-nowrap text-[11px] font-normal text-(--secondary-text) max-[640px]:text-[10px]',
  lastMessage: (unread: boolean) =>
    `mt-1.5 block truncate text-[12px] leading-[1.5] min-[1600px]:text-[11px] max-[640px]:text-[12px] ${
      unread ? 'text-[#596376]' : 'text-(--secondary-text)'
    }`,
  meta: 'mt-2.5 flex h-4 items-center gap-[5px]',
  miniStatus: (status: string) =>
    `inline-flex items-center gap-1 text-[8px] max-[640px]:text-[9px] [&>span]:h-1 [&>span]:w-1 [&>span]:rounded-full [&>span]:bg-current ${
      status === 'open'
        ? 'text-[#6b9e8b]'
        : status === 'pending'
          ? 'text-[#be9c6a]'
          : status === 'resolved'
            ? 'text-[#909aab]'
            : 'text-[#8b96a8]'
    }`,
  priorityTag: (priority: 'high' | 'urgent') =>
    `ml-[5px] rounded-[3px] px-[5px] py-px text-[7px] tracking-[0.1px] max-[640px]:text-[8px] ${
      priority === 'urgent' ? 'bg-[#fbecec] text-[#c17576]' : 'bg-[#faf1e6] text-[#bb8e59]'
    }`,
  assigneeWrap: 'ml-auto flex',
  assigneeAvatar:
    'grid h-4 w-4 place-items-center rounded-full border border-white text-[6px] text-[#5c546d] max-[640px]:h-[19px] max-[640px]:w-[19px] max-[640px]:text-[7px]',
  unassignedAvatar:
    'grid h-4 w-4 place-items-center rounded-full border border-white bg-[#f1f0f6] text-[6px] text-[#c0bcc9] max-[640px]:h-[19px] max-[640px]:w-[19px] max-[640px]:text-[7px]',
  unreadCount:
    'ml-[3px] grid h-3.5 min-w-3.5 place-items-center rounded-[4px] bg-[#b1a0e1] text-[7px] text-white max-[640px]:h-4 max-[640px]:min-w-4 max-[640px]:text-[8px]',
} as const

export const INBOX_HEADER = {
  header:
    'flex h-20 min-h-20 items-center gap-[11px] bg-white px-6 max-[1350px]:px-[18px] max-[1023px]:gap-2 max-[1023px]:px-[13px] max-[767px]:px-5 max-[640px]:h-[72px] max-[640px]:min-h-[72px] max-[640px]:gap-[9px] max-[640px]:px-3.5 max-[640px]:[&>.avatar]:h-[31px] max-[640px]:[&>.avatar]:w-[31px] max-[640px]:[&>.avatar]:text-[9px] max-[375px]:px-2.5',
  mobileBack: 'icon-button hidden! max-[640px]:inline-flex!',
  contactHeading:
    'min-w-0 flex-1 overflow-hidden [&_h2]:flex [&_h2]:min-w-0 [&_h2]:items-center [&_h2]:gap-[7px] [&_h2]:whitespace-nowrap [&_h2]:text-[14px] min-[1600px]:[&_h2]:text-[16px] max-[1023px]:[&_h2]:text-[12px] max-[767px]:[&_h2]:text-[14px] max-[640px]:[&_h2]:text-[13px] max-[375px]:[&_h2]:text-[12px]',
  contactName: 'truncate',
  contactVerified: 'grid h-3 w-3 shrink-0 place-items-center rounded-full bg-[#a4b8ab] text-white',
  contactSubheading:
    'mt-[5px] flex min-w-0 items-center gap-1 overflow-hidden whitespace-nowrap text-[11px] text-(--secondary-text) max-[640px]:text-[9px] [&_.customer-classification-badges]:mt-0 [&_.customer-classification-badges]:flex-nowrap',
  contactChannelLabel: 'inline-flex shrink-0 items-center gap-[3px]',
  contactDot: 'shrink-0 px-0.5',
  contactOnline: 'shrink-0 text-[11px] text-(--secondary-text)',
  actions:
    'header-actions ml-auto flex shrink-0 items-center gap-[5px] max-[1023px]:gap-0 max-[1023px]:[&_.icon-button]:w-[25px] max-[640px]:[&_.icon-button]:w-[27px]',
  priorityBtn: (isPriority: boolean) =>
    `icon-button max-[375px]:hidden ${isPriority ? 'text-[#c99c5d]! [&_svg]:fill-[#fff1d8]' : ''}`,
  dropdownAnchor: 'relative',
  dropdownMenu:
    'absolute top-[35px] right-0 z-12 min-w-[212px] animate-[drop-in_0.15s] rounded-lg border border-[#e8e5f0] bg-white p-[5px] shadow-[0_6px_30px_#35304b17] [&_button]:flex [&_button]:w-full [&_button]:items-center [&_button]:gap-2 [&_button]:rounded-[4px] [&_button]:p-2.5 [&_button]:text-left [&_button]:text-[11px] [&_button]:text-[#747287] [&_button:hover]:bg-[#f7f4fe] [&_button:hover]:text-(--primary)',
} as const
