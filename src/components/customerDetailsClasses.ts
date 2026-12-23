export const CD = {
  aside:
    'flex min-h-0 min-w-0 animate-[panel-in_0.18s] flex-col overflow-hidden border-l border-(--border) bg-[#fdfdfe] max-[1279px]:fixed max-[1279px]:top-[76px] max-[1279px]:right-0 max-[1279px]:bottom-0 max-[1279px]:z-[42] max-[1279px]:w-[300px] max-[1279px]:shadow-[-8px_0_40px_#2c20381a] max-[640px]:top-24 max-[640px]:w-[min(330px,100vw)]',
  panelHeading:
    'flex h-20 min-h-20 items-center justify-between border-b border-[#f0f0f5] px-[19px] max-[1350px]:px-3.5 max-[640px]:h-[68px] max-[640px]:min-h-[68px] max-[640px]:px-[22px] [&_h2]:text-[13px] [&_h2]:font-semibold [&_h2]:tracking-[-0.2px] [&_h2]:text-[#60687b] max-[640px]:[&_h2]:text-[14px]',
  scroll: 'min-h-0 flex-1 overflow-auto',
  section:
    'border-b border-[#edeef4] px-[18px] py-[17px] min-[1600px]:px-[22px] max-[1350px]:px-3.5 max-[1350px]:py-4 max-[640px]:px-[22px] max-[640px]:py-[19px]',
  sectionHeading:
    'mb-[17px] flex items-center justify-between text-[12px] font-semibold tracking-normal text-[#667085] [&_h3]:text-[12px] [&_h3]:font-semibold [&_h3]:tracking-normal [&_h3]:text-[#667085] [&>span:not(:first-child)]:rounded-[4px] [&>span:not(:first-child)]:bg-[#f2eff7] [&>span:not(:first-child)]:px-[5px] [&>span:not(:first-child)]:py-0.5 [&>span:not(:first-child)]:text-[8px] [&>span:not(:first-child)]:font-normal [&>span:not(:first-child)]:text-[#b7acc6]',
  detailRow:
    'mb-[13px] flex min-h-4 items-center justify-between gap-2 text-[11px] last:mb-0 min-[1600px]:text-[10px] max-[640px]:mb-[15px] max-[640px]:text-[11px] [&>span:first-child]:flex [&>span:first-child]:shrink-0 [&>span:first-child]:items-center [&>span:first-child]:gap-[7px] [&>span:first-child]:text-(--secondary-text) [&>label]:flex [&>label]:max-w-[45%] [&>label]:shrink-0 [&>label]:items-center [&>label]:gap-[7px] [&>label]:text-(--secondary-text) [&>span:not(:first-child)]:text-[11px] [&>span:not(:first-child)]:text-[#677085] max-[640px]:[&>span:not(:first-child)]:text-[10px] [&_select]:min-w-0 [&_select]:max-w-[135px] [&_select]:appearance-none [&_select]:truncate [&_select]:rounded-[4px] [&_select]:border-0 [&_select]:bg-[#f5f4f9] [&_select]:px-1.5 [&_select]:py-1 [&_select]:text-right [&_select]:text-[11px] [&_select]:text-[#746386] max-[640px]:[&_select]:text-[10px]',
  dueDateInput:
    'w-[141px] min-w-0 rounded-[4px] border border-[#f0edf5] bg-[#faf9fc] px-1 py-[3px] text-[10px] tracking-[-0.2px] text-[#777084] max-[640px]:w-[164px] max-[640px]:text-[9px]',
  sourceLink: 'flex items-center gap-1 text-[11px] text-[#8a6caf] hover:underline',
  slaCard: (state: 'ok' | 'overdue' | 'resolved') =>
    `mt-4 rounded-md border px-2.5 py-[9px] [&_small]:mt-[7px] [&_small]:block [&_small]:text-[8px] ${
      state === 'overdue'
        ? 'border-[#f4ead6] bg-[#fff9ef] text-[#a58143] [&_small]:text-[#9c845b]'
        : state === 'resolved'
          ? 'border-[#e6eeeb] bg-[#f4f7f6] text-[#668873] [&_small]:text-[#819487]'
          : 'border-[#e4f0e9] bg-[#f2f8f5] text-[#668873] [&_small]:text-[#819487]'
    }`,
  slaHeader: (overdue: boolean) =>
    `flex items-center gap-[7px] [&>strong]:flex-1 [&>strong]:text-[10px] [&>strong]:font-[550] [&>strong>span]:mt-[3px] [&>strong>span]:block [&>strong>span]:text-[9px] [&>strong>span]:font-normal ${
      overdue ? '[&>strong>span]:text-[#9c845b]' : '[&>strong>span]:text-[#6c8976]'
    }`,
  slaIndicator: (overdue: boolean) =>
    `h-[5px] w-[5px] rounded-full ${overdue ? 'bg-[#d7ba83]' : 'bg-[#9ac6a9]'}`,
  tagList: 'flex flex-wrap gap-[5px]',
  tag: 'inline-flex items-center gap-1 rounded-[4px] border border-[#e8e2f1] bg-[#f8f5fc] px-[5px] py-[3px] text-[9px] text-[#8b74a4] even:border-[#e1ebe4] even:bg-[#f3f8f4] even:text-[#6d8c77]',
  tagRemove: 'flex items-center p-0 text-inherit opacity-70 hover:opacity-100',
  muted: 'text-[8px] text-[#bbb0c6]',
  tagForm:
    'mt-[9px] flex items-center gap-[5px] [&_.icon-button]:h-[23px] [&_.icon-button]:w-6 [&_.icon-button]:border [&_.icon-button]:border-dashed [&_.icon-button]:border-[#e8e2ef] [&_.icon-button]:text-[#b8a9c9]',
  tagInput:
    'w-full min-w-0 rounded-[4px] border border-dashed border-[#e9e4f0] bg-white px-[7px] py-[5px] text-[10px] text-[#887199] placeholder:text-[#ac9dba] max-[640px]:p-[7px]',
  historyToggle:
    'mb-0 flex w-full items-center justify-between bg-transparent p-0 text-left text-[12px] font-semibold text-[#667085] [&>span]:flex [&>span]:items-center [&>span]:gap-[7px] [&>span]:text-[#7c758c]',
  interactionList: 'mt-[15px] mb-0 list-none p-0',
  interactionEvent:
    'ml-[3px] flex items-start gap-2 border-l border-[#e8e1f0] pb-[15px] pl-2.5 text-[#c0b2cd] [&>svg]:-ml-[17px] [&>svg]:bg-white [&>div]:min-w-0 [&_strong]:block [&_strong]:text-[10px] [&_strong]:font-[550] [&_strong]:text-[#80718f] [&_span]:mt-[3px] [&_span]:block [&_span]:[overflow-wrap:anywhere] [&_span]:text-[9px] [&_span]:leading-[1.6] [&_span]:text-[#9586a3] [&_time]:mt-[3px] [&_time]:block [&_time]:text-[8px] [&_time]:text-[#a091ad]',
  profile:
    'customer-profile mb-3 flex items-center gap-2.5 [&>div:last-child]:min-w-0 [&_strong]:text-[11px] [&_strong]:font-[550] [&_strong]:text-[#656075] max-[640px]:[&_strong]:text-[13px]',
  avatar:
    'customer-avatar grid h-[39px] w-[39px] shrink-0 place-items-center rounded-full text-[11px] font-semibold text-[#85766d] max-[640px]:h-[45px] max-[640px]:w-[45px]',
  customerId: 'customer-id mt-[3px] block text-[9px] text-[#8e879e]',
  membership: (tier: string) => {
    const base =
      'membership-badge mt-[7px] inline-flex items-center whitespace-nowrap rounded-full border px-[9px] py-1 text-[8px] font-semibold leading-[1.2]'
    if (tier === 'gold') {
      return `${base} border-[#ecd79f] bg-[linear-gradient(135deg,#fffaf0,#f8edcf)] text-[#765816]`
    }
    if (tier === 'platinum') {
      return `${base} border-[#d8dce8] bg-[linear-gradient(135deg,#f8f8ff,#eceef9)] text-[#4f5680]`
    }
    if (tier === 'silver') {
      return `${base} border-[#d7dde4] bg-[linear-gradient(135deg,#fbfcfd,#edf1f5)] text-[#536172]`
    }
    return `${base} border-[#e1e5eb] bg-[#f8fafc] text-[#667085]`
  },
  quickActions:
    'mt-2.5 mb-3.5 grid grid-cols-2 gap-2 [&_.button]:min-h-[38px] [&_.button]:w-full [&_.button]:min-w-0 [&_.button]:justify-center [&_.button]:whitespace-nowrap [&_.button]:rounded-lg [&_.button]:p-2 [&_.button]:text-[10px] [&_.button_svg]:shrink-0',
  infoRow:
    'info-row mb-[13px] last:mb-0 max-[640px]:mb-[15px] [&_dt]:flex [&_dt]:items-center [&_dt]:gap-1.5 [&_dt]:text-[10px] [&_dt]:font-[550] [&_dt]:text-[#737d91] min-[1600px]:[&_dt]:text-[9px] [&_dd]:mt-[5px] [&_dd]:ml-5 [&_dd]:[overflow-wrap:anywhere] [&_dd]:text-[10px] [&_dd]:leading-[1.5] [&_dd]:text-[#535d73] min-[1600px]:[&_dd]:text-[9px] [&_dd_a:hover]:text-(--primary)',
  extractionBox:
    'mb-[18px] rounded-[9px] border border-[#e8e4f6] bg-[#faf9ff] p-3 text-[10px] leading-[1.55] text-[#716987] [&>p]:mb-2 [&_ul]:m-0 [&_ul]:grid [&_ul]:list-none [&_ul]:gap-1.5 [&_ul]:p-0 [&_li]:flex [&_li]:min-w-0 [&_li]:items-center [&_li]:justify-between [&_li]:gap-2 [&_li]:border-t [&_li]:border-[#eeebf7] [&_li]:pt-1.5 [&_li>span]:grid [&_li>span]:min-w-0 [&_li>span]:[overflow-wrap:anywhere] [&_li_strong]:text-[9px] [&_li_strong]:text-[#8d83a2]',
  suggestionUseBtn:
    'shrink-0 rounded-md border border-[#ded9f0] bg-white px-2 py-1 text-[9px] font-semibold text-[#6858b6] hover:bg-[#f0edff]',
} as const
