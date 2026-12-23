export const aiStatusDotTone: Record<string, string> = {
  'is-active': 'bg-[#16a34a]',
  'is-paused': 'bg-[#d97706]',
  'is-off': 'bg-[#a1a6b8]',
}

export const aiSupportButtonBaseClass =
  'icon-button !inline-flex !h-[30px] !w-auto min-w-max items-center gap-[5px] rounded-[8px] border border-[#e5dcf7] bg-[#faf8ff] px-[9px] text-[12px] font-semibold text-[#5939ae] transition-[border-color,color,background-color,box-shadow] duration-150 hover:border-[#cbb9ef] hover:bg-[#f2edff] hover:text-[#4b2da0] max-[640px]:!h-[27px] max-[640px]:px-[7px] max-[640px]:text-[11px]'

export const aiSupportButtonOpenClass =
  '!border-[#cbb9ef] !bg-[#f2edff] !text-[#4b2da0] shadow-[0_0_0_3px_rgb(104_65_198/12%)]'

export const aiPopoverClass =
  'absolute top-[calc(100%+8px)] right-0 z-30 max-h-[min(74vh,580px)] w-[min(392px,calc(100vw-24px))] overflow-y-auto rounded-[13px] border border-[#e4e1f0] bg-white shadow-[0_18px_42px_rgb(24_27_42/14%),0_2px_8px_rgb(24_27_42/6%)] outline-none [animation:drop-in_0.15s_ease] max-[640px]:fixed max-[640px]:top-[56px] max-[640px]:right-[10px] max-[640px]:left-[10px] max-[640px]:max-h-[calc(100vh-76px)] max-[640px]:w-auto'

export const aiConversationControlsClass =
  'grid grid-cols-[minmax(0,1fr)_auto] items-center gap-[10px] rounded-[10px] border border-[#e8e9ef] bg-[#faf9fd] px-[11px] py-[10px] max-[640px]:grid-cols-1 [&_.button]:min-h-[30px] [&_.button]:px-[10px] [&_.button]:py-[5px] [&_.button]:text-[12px]'

export const aiGlobalSettingsClass =
  'grid gap-2 rounded-[10px] border border-[#e8e9ef] px-[11px] py-[10px] [&_select]:w-full [&_select]:rounded-[7px] [&_select]:border [&_select]:border-[#dfe2e9] [&_select]:bg-white [&_select]:px-[9px] [&_select]:py-[6px] [&_select]:text-[12px] [&_select]:text-[#303547] [&_textarea]:w-full [&_textarea]:rounded-[7px] [&_textarea]:border [&_textarea]:border-[#dfe2e9] [&_textarea]:bg-white [&_textarea]:px-[9px] [&_textarea]:py-[6px] [&_textarea]:text-[12px] [&_textarea]:text-[#303547]'

export const aiEscalationItemClass =
  'flex items-center justify-between gap-[6px] rounded-[8px] border border-[#f0d7d9] bg-[#fffafa] pr-[6px] pl-[10px] hover:border-[#e4b8be] hover:bg-[#fff4f5]'

export const aiEscalationResolveClass =
  'inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-[6px] border border-[#d5e8dc] bg-[#f3fbf5] px-[6px] py-[5px] text-[10px] text-[#287044] hover:not-disabled:border-[#a9d1b6] hover:not-disabled:bg-[#eaf7ed] disabled:cursor-wait disabled:opacity-65'
