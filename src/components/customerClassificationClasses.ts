export const TENURE_BADGE = {
  new: 'border-[#a5f3fc] bg-[#cffafe] text-[#155e75]',
  existing: 'border-[#e2e8f0] bg-[#f1f5f9] text-[#475569]',
  unknown: 'border-[#e5e7eb] bg-[#f9fafb] text-[#6b7280]',
} as const

export const POTENTIAL_BADGE = {
  potential: 'border-[#fde68a] bg-[#fef3c7] text-[#92400e]',
  non_potential: 'border-[#fecaca] bg-[#fee2e2] text-[#991b1b]',
  unrated: 'border-[#e5e7eb] bg-[#f3f4f6] text-[#4b5563]',
} as const

export const CC = {
  badges: 'customer-classification-badges mt-1.5 flex flex-wrap items-center gap-[5px]',
  badgesCompact: 'customer-classification-badges mt-0 flex flex-wrap items-center gap-[3px]',
  badgeBase:
    'inline-flex max-w-full items-center whitespace-nowrap rounded-full border border-transparent px-1.5 py-0.5 text-[9px] font-[650] leading-[1.25]',
  age: 'customer-classification-age whitespace-nowrap text-[10px] text-[#788196]',
  potentialControl: 'customer-potential-control mt-[5px] flex flex-nowrap gap-1.5',
  potentialBtn:
    'inline-flex flex-[1_1_50%] cursor-pointer items-center justify-center gap-[5px] whitespace-nowrap rounded-[7px] border border-(--border,#d1d5db) bg-(--surface,#fff) px-[9px] py-1.5 font-inherit text-xs text-(--text-secondary,#4b5563) disabled:cursor-not-allowed disabled:opacity-55',
  potentialBtnSelected:
    'selected border-(--accent,#8b5cf6) bg-(--accent-soft,#f5f3ff) text-(--text-primary,#111827)',
  profileOverview:
    'grid gap-[9px] rounded-[11px] border border-[#e8e7ef] bg-[linear-gradient(145deg,#fff_20%,#faf9ff_100%)] p-3 [&_.customer-profile]:m-0 [&_.customer-profile]:gap-2.5 [&_.customer-avatar]:size-[42px] [&_.customer-avatar]:shrink-0 [&_.customer-avatar]:grow-0 [&_.customer-avatar]:basis-[42px] [&_.customer-avatar]:text-sm [&_.customer-profile_strong]:block [&_.customer-profile_strong]:text-[13px] [&_.customer-profile_strong]:leading-[1.3] [&_.customer-profile_strong]:text-[#333248] [&_.customer-id]:text-[9px] [&_.customer-id]:text-[#8c899b] [&_.membership-badge]:rounded-full [&_.membership-badge]:px-1.5 [&_.membership-badge]:py-[3px] [&_.membership-badge]:text-[8px] [&_.customer-potential-control]:m-0 [&_.customer-potential-control]:grid [&_.customer-potential-control]:grid-cols-[repeat(2,minmax(0,1fr))] [&_.customer-potential-control]:gap-[7px] [&_.customer-potential-control_button]:min-h-9 [&_.customer-potential-control_button]:min-w-0 [&_.customer-potential-control_button]:rounded-lg [&_.customer-potential-control_button]:border-[#e5e4ec] [&_.customer-potential-control_button]:p-[7px] [&_.customer-potential-control_button]:text-[10px] [&_.customer-potential-control_button]:font-semibold [&_.customer-potential-control_button]:text-[#666579] [&_.customer-potential-control_button]:transition-[background-color,border-color,color] [&_.customer-potential-control_button]:duration-140 [&_.customer-potential-control_button]:ease-in-out [&_.customer-potential-control_button:hover:not(:disabled)]:border-[#c9c6d8] [&_.customer-potential-control_button:hover:not(:disabled)]:bg-[#f8f7fc] [&_.customer-potential-control_button.selected.rating-potential]:border-[#a9dec5] [&_.customer-potential-control_button.selected.rating-potential]:bg-[#edf9f2] [&_.customer-potential-control_button.selected.rating-potential]:text-[#176345] [&_.customer-potential-control_button.selected.rating-non_potential]:border-[#efb9bd] [&_.customer-potential-control_button.selected.rating-non_potential]:bg-[#fff1f2] [&_.customer-potential-control_button.selected.rating-non_potential]:text-[#a43e48]',
  profileClassification:
    'border-t border-[#ecebf2] pt-2 [&_.customer-classification-badges]:m-0 [&_.customer-classification-badges]:gap-1.5 [&_.customer-classification-age]:text-[9px] [&_.customer-classification-age]:text-[#73778a]',
  rating: 'm-0 grid gap-1.5 border-t border-[#ecebf2] pt-2',
  ratingLabel: 'text-[10px] font-[650] text-[#737187]',
  quickActions: 'mt-2.5 mb-3.5',
  contactList:
    'info-list [&_.info-row]:m-0 [&_.info-row]:grid [&_.info-row]:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] [&_.info-row]:items-start [&_.info-row]:gap-2 [&_.info-row]:border-b [&_.info-row]:border-[#f0eff4] [&_.info-row]:py-2 [&_.info-row:last-child]:border-b-0 [&_.info-row_dt]:gap-[7px] [&_.info-row_dt]:text-[10px] [&_.info-row_dt]:text-[#77788a] [&_.info-row_dt_svg]:shrink-0 [&_.info-row_dt_svg]:grow-0 [&_.info-row_dt_svg]:basis-3.5 [&_.info-row_dd]:m-0 [&_.info-row_dd]:min-w-0 [&_.info-row_dd]:text-right [&_.info-row_dd]:text-[10px] [&_.info-row_dd]:leading-[1.45] [&_.info-row_dd]:text-[#444457]',
  settings:
    'my-[18px] grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6 gap-y-3 rounded-xl border border-(--border,#e5e7eb) bg-(--surface,#fff) px-[18px] py-4 max-[700px]:grid-cols-1 [&_h2]:m-0 [&_h2]:text-[15px] [&_p]:mt-1 [&_p]:mb-0 [&_p]:text-xs [&_p]:text-(--text-secondary,#6b7280) [&_form]:flex [&_form]:items-end [&_form]:gap-2.5 max-[700px]:[&_form]:flex-col max-[700px]:[&_form]:items-stretch [&_label]:grid [&_label]:gap-[5px] [&_label]:text-xs [&_input]:w-[120px] [&_input]:rounded-[7px] [&_input]:border [&_input]:border-(--border,#d1d5db) [&_input]:bg-(--surface,#fff) [&_input]:p-2 [&_input]:font-inherit [&_input]:text-inherit max-[700px]:[&_input]:w-full [&_.ops-form-error]:col-span-full [&_.ops-form-error]:m-0',
} as const
