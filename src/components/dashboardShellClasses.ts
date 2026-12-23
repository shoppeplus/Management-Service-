export const DASH_TONES: Record<string, string> = {
  purple: 'bg-[#f3effb] text-[#8766b5]',
  blue: 'bg-[#eef4fb] text-[#577da4]',
  amber: 'bg-[#fcf5e8] text-[#9b7738]',
  green: 'bg-[#edf7f1] text-[#4e8167]',
  red: 'bg-[#fcf0f2] text-[#ae6477]',
}

export const DASH = {
  page: 'mx-auto max-w-[1840px] px-8 pt-8 pb-[22px] text-[#3e4158] min-[1600px]:px-10 min-[1600px]:pt-9 min-[1600px]:pb-6 max-[1200px]:px-6 max-[1200px]:pt-[26px] max-[1200px]:pb-5 max-[800px]:px-[18px] max-[800px]:pt-[22px] max-[800px]:pb-[18px] max-[560px]:px-[14px] max-[560px]:pt-5 max-[560px]:pb-4 [&_a:focus-visible]:outline-[3px] [&_a:focus-visible]:outline-offset-[3px] [&_a:focus-visible]:outline-[#af9ae5] [&_button:focus-visible]:outline-[3px] [&_button:focus-visible]:outline-offset-[3px] [&_button:focus-visible]:outline-[#af9ae5] [&_select:focus-visible]:outline-[3px] [&_select:focus-visible]:outline-offset-[3px] [&_select:focus-visible]:outline-[#af9ae5]',
  heading:
    'dashboard-heading mb-6 flex items-center justify-between gap-6 max-[800px]:items-start max-[800px]:gap-[15px] max-[560px]:mb-[17px] max-[560px]:flex-col max-[560px]:gap-[17px] [&_h1]:mt-[6px] [&_h1]:text-[clamp(22px,2vw,28px)] [&_h1]:leading-[1.35] [&_h1]:font-[650] [&_h1]:tracking-[-0.025em] max-[560px]:[&_h1]:text-[23px] [&_p]:mt-[7px] [&_p]:text-[12px] [&_p]:leading-[1.7] [&_p]:text-ink-secondary max-[800px]:[&_p]:max-w-[300px] max-[560px]:[&_p]:max-w-none max-[560px]:[&_p]:text-[12px]',
  eyebrow:
    'flex items-center gap-[7px] text-[12px] font-[650] tracking-[1.6px] text-ink-secondary max-[560px]:text-[11px] [&>span]:h-[5px] [&>span]:w-[5px] [&>span]:rounded-full [&>span]:bg-[#ac94d6]',
  headingDot: 'text-ink-secondary',
  headingActions:
    'flex shrink-0 items-center gap-[10px] max-[800px]:flex-col-reverse max-[800px]:items-stretch max-[800px]:gap-[7px] max-[560px]:w-full max-[560px]:flex-row max-[560px]:justify-between [&_.button]:inline-flex [&_.button]:min-h-[39px] [&_.button]:items-center [&_.button]:justify-center [&_.button]:gap-2 [&_.button]:rounded-[8px] [&_.button]:px-[13px] [&_.button]:py-[10px] [&_.button]:text-[12px] [&_.button]:shadow-[0_4px_8px_#7b62b715] max-[800px]:[&_.button]:min-h-[36px] max-[800px]:[&_.button]:px-[11px] max-[800px]:[&_.button]:py-2 max-[800px]:[&_.button]:text-[11px] max-[560px]:[&_.button]:min-h-[44px]',
  refresh:
    'inline-flex min-h-[39px] items-center justify-center gap-2 rounded-[8px] border border-[#e4e4ed] bg-white px-[13px] py-[10px] text-[12px] text-ink-secondary hover:border-ink-secondary hover:text-[#7756b4] max-[800px]:min-h-[36px] max-[800px]:px-[11px] max-[800px]:py-2 max-[800px]:text-[11px] max-[560px]:min-h-[44px]',
  filterBar:
    'mb-5 flex items-center gap-[18px] max-[800px]:flex-wrap max-[800px]:gap-x-4 max-[800px]:gap-y-[10px] max-[560px]:mb-[15px] max-[560px]:gap-[9px]',
  periodFilter:
    "flex gap-[2px] rounded-[8px] border border-[#e6e5ee] bg-[#f0eff5] p-[3px] max-[560px]:flex-1 [&_button]:min-h-[33px] [&_button]:min-w-[70px] [&_button]:rounded-[6px] [&_button]:px-3 [&_button]:py-[7px] [&_button]:text-[12px] [&_button]:text-ink-secondary [&_button[aria-pressed='true']]:bg-white [&_button[aria-pressed='true']]:font-[650] [&_button[aria-pressed='true']]:text-[#775ba9] [&_button[aria-pressed='true']]:shadow-[0_1px_4px_#46405d12] max-[560px]:[&_button]:min-h-[36px] max-[560px]:[&_button]:min-w-0 max-[560px]:[&_button]:flex-1 max-[560px]:[&_button]:text-[12px]",
  dateRange:
    'flex items-center gap-[9px] text-[12px] text-ink-secondary [&>svg]:text-ink-secondary max-[560px]:order-3 max-[560px]:w-full max-[560px]:px-[1px] max-[560px]:py-[3px] max-[560px]:text-[11px]',
  updated:
    'ml-auto inline-flex items-center gap-[5px] text-[12px] whitespace-nowrap text-ink-secondary [&_time]:text-ink-secondary max-[800px]:ml-0 max-[560px]:ml-auto max-[560px]:text-[11px]',
  refreshError:
    'mb-5 flex gap-[11px] rounded-[9px] border border-[#f0d7dc] bg-[#fff3f3] px-[15px] py-[13px] text-[12px] leading-[1.6] text-[#a54b61] [&>svg]:mt-[2px] [&>svg]:shrink-0 [&_strong]:text-[12px] [&_p]:mt-[3px] [&_p]:text-[12px] [&_button]:ml-auto [&_button]:shrink-0',
  metrics:
    'dashboard-metrics grid grid-cols-4 gap-4 max-[1200px]:gap-3 max-[800px]:grid-cols-2 max-[560px]:gap-[10px]',
  metric:
    'min-w-0 rounded-[11px] border border-[#e7e7f0] bg-white px-5 pt-[19px] pb-4 shadow-[0_2px_6px_#34354402] min-[1600px]:px-6 min-[1600px]:pt-[22px] min-[1600px]:pb-[18px] max-[1200px]:px-[15px] max-[1200px]:py-4 max-[560px]:px-3 max-[560px]:py-[13px] [&>p]:mt-[5px] [&>p]:mb-4 [&>p]:text-[12px] [&>p]:leading-[1.7] [&>p]:text-[#787283] max-[560px]:[&>p]:mb-3 max-[560px]:[&>p]:min-h-[36px] max-[560px]:[&>p]:text-[11px]',
  metricHeading:
    'flex min-h-[33px] items-center justify-between gap-2 max-[1000px]:items-start max-[560px]:gap-[5px] [&>span:first-child]:text-[12px] [&>span:first-child]:leading-[1.6] [&>span:first-child]:text-[#676174] max-[560px]:[&>span:first-child]:min-h-[38px]',
  metricValue:
    'mt-3 block text-[clamp(22px,2.1vw,30px)] leading-[1.3] font-[650] tracking-[-0.8px] text-[#464354] tabular-nums [overflow-wrap:anywhere] max-[800px]:text-[28px] max-[560px]:mt-[11px] max-[560px]:text-[clamp(18px,5.6vw,25px)] max-[560px]:tracking-[-0.55px]',
  icon: 'inline-grid h-[34px] w-[34px] shrink-0 place-items-center rounded-[9px]',
  metricIcon:
    'inline-grid h-[34px] w-[34px] shrink-0 place-items-center rounded-[9px] max-[1000px]:h-[29px] max-[1000px]:w-[29px] max-[560px]:hidden',
} as const
