export const INBOX_WS = {
  workspace:
    'conversation-workspace relative flex min-h-0 min-w-0 flex-col overflow-hidden bg-white max-[640px]:hidden [.show-mobile-chat_&]:max-[640px]:flex [.show-mobile-chat_&]:max-[640px]:w-full',
  toolbar:
    'flex min-h-[43px] items-center justify-between gap-2 border-t border-[#f5f5f8] border-b border-b-(--border) px-[23px] text-[9px] text-[#9294a5] max-[1350px]:px-[17px] max-[1023px]:px-3 max-[767px]:px-[18px] max-[640px]:px-4 max-[375px]:px-3',
  statusControl: (status: string) =>
    `flex items-center gap-[5px] rounded-[5px] border px-[7px] py-1 [&_select]:appearance-none [&_select]:border-0 [&_select]:bg-transparent [&_select]:px-[3px] [&_select]:text-[11px] [&_select]:text-inherit ${
      status === 'pending'
        ? 'border-[#f5ecd9] bg-[#fdf8ee] text-[#b39b6c]'
        : status === 'resolved' || status === 'closed'
          ? 'border-[#eceaf2] bg-[#f5f4f9] text-[#9590a6]'
          : 'border-[#e7f0eb] bg-[#f2f8f5] text-[#789b8c]'
    }`,
  contextBar:
    'flex h-[35px] min-h-[35px] items-center justify-between gap-2 border-b border-[#f0f0f6] bg-[#fcfcfe] px-6 text-[11px] text-(--secondary-text) max-[1350px]:px-[18px] max-[1023px]:px-[13px] max-[640px]:px-[17px] max-[640px]:text-[8px] [&>span:first-child]:flex [&>span:first-child]:items-center [&>span:first-child]:gap-1.5 [&>span:first-child]:truncate',
  statusDot: 'h-1 w-1 shrink-0 rounded-full bg-[#a9b7ae]',
  reference: 'whitespace-nowrap text-[11px] text-(--secondary-text) max-[375px]:hidden',
  bottom:
    'z-[2] shrink-0 border-t border-[#f0edf6] bg-white px-5 pt-3 pb-2 min-[1600px]:px-[30px] max-[1350px]:px-[15px] max-[1023px]:px-3 max-[767px]:px-5 max-[640px]:px-3 max-[640px]:pt-[9px] max-[640px]:pb-7',
} as const

export const INBOX_MSG = {
  list: 'min-h-[90px] flex-1 overflow-auto bg-[radial-gradient(ellipse_at_100%_100%,#fcfbff,transparent_70%)] px-[25px] pt-[13px] pb-2.5 min-[1600px]:px-10 max-[1350px]:px-[19px] max-[1023px]:px-[13px] max-[1023px]:py-2.5 max-[767px]:px-[22px] max-[767px]:py-3 max-[640px]:px-[15px] max-[640px]:py-3 max-[640px]:[&_.avatar-small]:h-[23px] max-[640px]:[&_.avatar-small]:w-[23px] max-[640px]:[&_.avatar-small]:text-[8px]',
  start:
    'pt-px pb-2 text-center text-[11px] text-(--secondary-text) [&>span]:inline-flex [&>span]:items-center [&>span]:gap-1',
  dateDivider:
    'relative mt-3 mb-5 flex items-center justify-center gap-[13px] text-[11px] text-(--secondary-text) before:h-px before:flex-1 before:bg-[#f0eef5] before:content-[""] after:h-px after:flex-1 after:bg-[#f0eef5] after:content-[""] [&>span]:whitespace-nowrap',
  bottomNote:
    'flex items-center justify-center gap-[5px] pt-[7px] pb-[3px] text-[10px] text-(--secondary-text) max-[375px]:text-[6px]',
  priorityDot: 'h-1 w-1 rounded-full bg-[#c6b8a0]',
  row: (type: 'incoming' | 'outgoing' | 'note') =>
    `flex items-end gap-2 [&>.avatar]:mb-4 [&>.avatar]:h-6 [&>.avatar]:w-6 [&>.avatar]:text-[7px] ${
      type === 'outgoing'
        ? 'mb-[17px] justify-end'
        : type === 'note'
          ? 'mx-2.5 my-5 justify-center'
          : 'mb-[17px]'
    }`,
  content: (type: 'incoming' | 'outgoing' | 'note') =>
    `min-w-0 ${type === 'note' ? 'w-full max-w-full' : 'max-w-[82%] max-[640px]:max-w-[83%] max-[375px]:max-w-[82%]'}`,
  noteLabel: 'mb-1.5 ml-0.5 flex items-center gap-[5px] text-[11px] text-[#9a7a43]',
  author: 'mb-[5px] ml-0.5 block text-[11px] text-(--secondary-text) max-[640px]:text-[8px]',
  aiAuthor:
    'mb-[5px] ml-0.5 inline-flex items-center gap-1 text-[11px] text-(--secondary-text) max-[640px]:text-[8px]',
  bubble: (type: 'incoming' | 'outgoing' | 'note') =>
    type === 'note'
      ? 'rounded-[7px] border border-[#f4eddd] bg-[#fffbf1] px-3 py-[9px] text-[12px] leading-[1.55] [overflow-wrap:anywhere] text-[#8e7444] max-[640px]:text-[10px] [&_p]:whitespace-pre-wrap'
      : `border px-[13px] py-[11px] text-[14px] leading-[1.55] [overflow-wrap:anywhere] max-[1023px]:px-2.5 max-[1023px]:py-[9px] max-[640px]:leading-[1.8] [&_p]:whitespace-pre-wrap has-[.attachment-preview]:not-[:has(p)]:border-0 has-[.attachment-preview]:not-[:has(p)]:bg-transparent has-[.attachment-preview]:not-[:has(p)]:p-1 ${
          type === 'outgoing'
            ? 'rounded-[10px_1px_10px_10px] border-[#e9e3f7] bg-[#eeebfa] text-[#615280]'
            : 'rounded-[1px_10px_10px_10px] border-[#efeff5] bg-[#f5f5f9] text-[#535e70]'
        }`,
  time: (type: 'incoming' | 'outgoing' | 'note') =>
    `mt-[5px] ml-0.5 flex items-center gap-1 text-[11px] max-[640px]:text-[8px] [&>span]:flex ${
      type === 'outgoing'
        ? 'mr-0.5 justify-end text-(--secondary-text)'
        : type === 'note'
          ? 'text-[#958669]'
          : 'text-(--secondary-text)'
    }`,
  readReceipt: 'text-[#b3a1d7]',
  agentAvatar:
    'mb-4 grid h-[23px] w-[23px] shrink-0 place-items-center rounded-full bg-[#ded9cf] text-[7px] text-[#8c7d6b]',
  attachmentCard:
    'attachment-preview my-[3px] max-w-[235px] overflow-hidden rounded-md border border-[#e6e2eb] bg-white',
  attachmentImage: 'block max-h-[138px] w-full object-cover',
  attachmentFile:
    'flex items-center gap-2 p-2 text-[#a19aa8] [&>span]:min-w-0 [&>span]:flex-1 [&_strong]:block [&_strong]:truncate [&_strong]:text-[11px] [&_strong]:font-medium [&_strong]:text-[#687184] [&_small]:mt-0.5 [&_small]:block [&_small]:text-[10px] [&_small]:text-(--secondary-text)',
} as const

export const INBOX_COMPOSER = {
  root: (isNote: boolean) =>
    `composer relative rounded-xl border shadow-[0_5px_18px_rgb(34_40_56/7%)] transition-[border-color,box-shadow] duration-150 ${
      isNote
        ? 'border-[#eadfc7] bg-[#fffdf8] focus-within:border-[#c8ae72] focus-within:shadow-[0_0_0_3px_rgb(197_172_121/14%),0_6px_20px_rgb(34_40_56/8%)]'
        : 'border-[#dfe3eb] bg-white focus-within:border-[#9c83df] focus-within:shadow-[0_0_0_3px_rgb(104_65_198/10%),0_6px_20px_rgb(34_40_56/8%)]'
    }`,
  tabs: 'flex min-h-[33px] items-center gap-3.5 px-[13px] pt-[3px] max-[1023px]:gap-2.5',
  tab: (active: boolean, isNote: boolean) =>
    `relative flex min-h-7 items-center gap-[5px] pb-[5px] text-[12px] transition-colors duration-150 max-[640px]:text-[10px] ${
      active
        ? isNote
          ? 'font-[650] text-[#9b7a39] after:absolute after:right-0 after:bottom-0 after:left-0 after:h-0.5 after:rounded-[2px] after:bg-[#b8954f] after:content-[""]'
          : 'font-[650] text-[#6841c6] after:absolute after:right-0 after:bottom-0 after:left-0 after:h-0.5 after:rounded-[2px] after:bg-[#6841c6] after:content-[""]'
        : 'font-medium text-(--secondary-text) hover:text-[#4b5565]'
    }`,
  channel:
    'ml-auto flex min-w-0 items-center gap-1 whitespace-nowrap rounded-full border border-[#edf0f4] bg-[#f8f9fb] px-[7px] py-0.5 text-right text-[10px] text-(--secondary-text) max-[1023px]:text-[6px] max-[767px]:text-[7px] [&_.channel-icon]:opacity-80',
  inputArea: 'relative px-[13px]',
  textarea:
    'block h-[68px] min-h-[68px] w-full resize-none border-0 bg-transparent pt-[9px] pb-2.5 text-[14px] leading-[1.6] text-[#625774] placeholder:text-(--secondary-text) focus-visible:outline-none max-[640px]:h-[70px] max-[640px]:min-h-[70px] max-[640px]:text-[12px]',
  pendingAttachments:
    'flex flex-wrap gap-1 px-3 pb-1.5 [&>span]:flex [&>span]:max-w-full [&>span]:items-center [&>span]:gap-1 [&>span]:rounded-[5px] [&>span]:border [&>span]:border-[#e8ddef] [&>span]:bg-[#f4edf9] [&>span]:px-[5px] [&>span]:py-0.5 [&>span]:[overflow-wrap:anywhere] [&>span]:text-[8px] [&>span]:text-[#ad9bb9] [&_.icon-button]:h-4 [&_.icon-button]:w-[15px]',
  actions: 'flex items-center justify-between gap-2.5 border-t border-[#f0f1f5] px-3 py-[7px]',
  tools:
    'composer-tools flex min-w-0 flex-wrap items-center gap-[5px] max-[1350px]:gap-px max-[375px]:gap-0 [&_.icon-button]:h-[31px] [&_.icon-button]:w-[31px] [&_.icon-button]:shrink-0 [&_.icon-button]:rounded-lg [&_.icon-button]:text-[#91849e] [&_.icon-button:hover]:bg-[#f3f0fb] [&_.icon-button:hover]:text-[#5939ae] [&_.icon-button.selected]:bg-[#f3f0fb] [&_.icon-button.selected]:text-[#5939ae] max-[640px]:[&_.icon-button]:h-[29px] max-[640px]:[&_.icon-button]:w-7 max-[375px]:[&_.icon-button]:w-[25px]',
  toolSeparator: 'mx-1 h-5 w-px bg-[#e4e7ec]',
  sendBtn: (isNote: boolean) =>
    `flex min-h-[35px] items-center gap-[7px] rounded-lg px-[13px] text-[12px] font-semibold text-white hover:not-disabled:-translate-y-px hover:not-disabled:shadow-[0_3px_8px_rgb(104_65_198/22%)] disabled:opacity-100 max-[640px]:py-2 max-[640px]:text-[10px] ${
      isNote
        ? 'bg-[#9b7a39] hover:not-disabled:bg-[#84652e] disabled:bg-[#eee9dc] disabled:text-[#746b58]'
        : 'bg-[#7761b3] hover:not-disabled:bg-[#69539f] disabled:bg-[#eaecf0] disabled:text-[#667085]'
    }`,
  quickReplyAnchor: 'relative',
  quickReplies:
    'absolute bottom-[35px] -left-[95px] z-[25] w-[280px] animate-[drop-in_0.15s] rounded-lg border border-[#e5dced] bg-white p-[7px] shadow-[0_8px_30px_#3425441c] max-[640px]:-left-20 max-[640px]:w-[min(280px,calc(100vw-40px))] [&>div]:flex [&>div]:items-center [&>div]:justify-between [&>div]:px-[5px] [&>div]:pt-[3px] [&>div]:pb-[5px] [&>div>strong]:text-[10px] [&>div>strong]:text-[#8c7e9b] [&>button]:block [&>button]:w-full [&>button]:rounded-[5px] [&>button]:px-[7px] [&>button]:py-[9px] [&>button]:text-left [&>button:hover]:bg-[#f6f2fb] [&>button>strong]:block [&>button>strong]:text-[9px] [&>button>strong]:font-[550] [&>button>strong]:text-[#8d7c9e] [&>button>span]:mt-1 [&>button>span]:block [&>button>span]:text-[8px] [&>button>span]:leading-[1.7] [&>button>span]:text-[#b6a9c0]',
} as const
