import type { IntegrationTone } from '../IntegrationTile'

export type IntegrationStatusTone = 'ready' | 'missing' | 'planned' | 'demo' | 'unknown'

const SECTION_ICON_TONES: Record<string, string> = {
  ai: 'bg-[#f0edfa] text-[#725fa9]',
  marketplace: 'bg-[#fff2e9] text-[#bd6c39]',
  messaging: 'bg-[#eaf5fb] text-[#3c7c9a]',
  other: 'bg-[#f1f2f5] text-[#72798a]',
  'channel-brand-messenger': 'border border-[#dbeafe] bg-[#eff6ff] text-[#1877f2]',
  'channel-brand-tiktok': 'border border-[#e7e5ec] bg-[#f5f4f7] text-[#25232c]',
  'channel-brand-shopee': 'border border-[#fbe0d9] bg-[#fff3ef] text-[#df563c]',
  'channel-brand-lazada': 'border border-[#e9dfff] bg-[#f6f1ff] text-[#7651c9]',
}

const STATUS_TONES: Record<IntegrationStatusTone, string> = {
  ready: 'is-ready text-[#2f7a52]',
  missing: 'is-missing text-[#a56a24]',
  planned: 'is-planned text-[#695886]',
  demo: 'is-demo text-[#7466a5]',
  unknown: 'is-unknown',
}

export const sectionIconClass = (tone: IntegrationTone, extra = '') =>
  [
    'grid size-8 shrink-0 grow-0 basis-8 place-items-center rounded-lg',
    SECTION_ICON_TONES[tone] ?? tone,
    extra,
  ]
    .filter(Boolean)
    .join(' ')

export const statusClass = (tone: IntegrationStatusTone) =>
  `integration-status inline-flex shrink-0 grow-0 basis-auto items-center gap-1 text-[11px] font-[650] text-[#737789] ${STATUS_TONES[tone]}`

export const INT = {
  root: 'grid @container grid-cols-[minmax(0,1fr)] gap-3.5 text-(--text) text-xs leading-normal wrap-anywhere',
  intro:
    'flex items-center justify-between gap-3 [&_h3]:my-1 [&_h3]:text-base [&_h3]:text-[#3e4056]',
  refresh:
    'button button-secondary inline-flex shrink-0 grow-0 basis-auto items-center justify-center gap-1.5 whitespace-nowrap @max-[480px]:size-10 @max-[480px]:p-0 @max-[480px]:[&_span]:hidden',
  catalog: 'grid gap-4',
  catalogGroup: 'grid gap-1.5 [&_h4]:m-0 [&_h4]:text-xs [&_h4]:font-bold [&_h4]:text-[#55576d]',
  tileList: 'divide-y divide-(--border) rounded-xl border border-(--control-border)',
  tile: 'grid w-full min-w-0 cursor-pointer grid-cols-[auto_minmax(0,1fr)_auto_auto] items-center gap-3 bg-white px-3.5 py-2.5 text-left leading-[1.4] text-inherit transition-[border-color,background-color,box-shadow] duration-140 ease-in-out first:rounded-t-xl last:rounded-b-xl hover:bg-[#f6f5ff] focus-visible:bg-[#f6f5ff] [&>svg]:text-[#8b8da0] @max-[480px]:grid-cols-[32px_minmax(0,1fr)_16px] @max-[480px]:gap-x-2.5 @max-[480px]:gap-y-1 @max-[480px]:p-2.5 @max-[480px]:[&>svg]:[grid-area:1/3/3]',
  tileCopy:
    'grid min-w-0 gap-[3px] [&_strong]:text-sm [&_strong]:font-bold [&_strong]:text-[#45475d] [&>small]:text-xs [&>small]:leading-[1.45] [&>small]:text-(--muted) @max-[480px]:[&>small]:hidden',
  tileStatus:
    '[&_.integration-status]:rounded-[20px] [&_.integration-status]:bg-[#f1f3f8] [&_.integration-status]:px-[9px] [&_.integration-status]:py-[3px] [&_.integration-status]:text-[11px] [&_.integration-status]:font-semibold [&_.integration-status]:leading-normal [&_.integration-status]:text-(--secondary-text) [&_.is-ready]:bg-[#e9f8f1] [&_.is-ready]:text-[#106344] [&_.is-missing]:bg-[#fff4e5] [&_.is-missing]:text-[#924510]',
  detailTitle:
    'grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-2.5 gap-y-[5px] @max-[480px]:grid-cols-[auto_minmax(0,1fr)]',
  section: 'min-w-0',
  credentialGrid: 'mt-3 grid grid-cols-[minmax(0,1fr)] items-start gap-2',
  marketplaceGrid: 'grid grid-cols-[minmax(0,1fr)] items-start gap-2',
  credentialCard:
    'integration-credential-card grid min-w-0 grid-cols-[repeat(2,minmax(0,1fr))] content-start gap-4 rounded-[10px] border border-[#e8e5f0] bg-white p-3.5 @max-[520px]:grid-cols-[minmax(0,1fr)]',
  credentialHeading:
    'col-span-full flex flex-col gap-[3px] border-b border-[#eeedf4] pb-2.5 [&_strong]:text-xs [&_strong]:font-bold [&_strong]:text-[#44445b] [&_small]:text-[11px] [&_small]:leading-[1.45] [&_small]:text-(--secondary-text)',
  marketplaceHeading:
    'col-span-full flex flex-wrap items-start justify-between gap-1.5 border-b border-[#eeedf4] pb-2.5 [&>div]:grid [&>div]:gap-0.5 [&_strong]:text-xs [&_strong]:font-bold [&_strong]:text-[#44445b] [&_small]:text-[11px] [&_small]:leading-[1.45] [&_small]:text-(--secondary-text)',
  fieldLabel: 'grid gap-1.5 text-xs font-[650] text-[#55576d]',
  fieldInput:
    'min-h-10 w-full min-w-0 rounded-lg border border-[#dcd9e7] bg-white px-[11px] py-[9px] text-[13px] font-normal text-[#3f4056] outline-none transition-[border-color,box-shadow] duration-140 ease-in-out placeholder:text-(--muted) focus-visible:border-[#7865c5] focus-visible:shadow-[0_0_0_3px_rgb(120_101_197/14%)] disabled:cursor-not-allowed disabled:border-[#e5e2ed] disabled:bg-[#f4f3f8] disabled:text-[#858294] disabled:caret-transparent disabled:select-none',
  credentialActions:
    'col-span-full flex flex-wrap items-center gap-2 border-t border-(--border) pt-3.5 [&_.button]:min-h-9 [&_.button]:rounded-[7px] [&_.button]:px-[11px] [&_.button]:py-2 [&_.button]:text-xs [&_.button]:whitespace-nowrap [&_.button]:transition-[background-color,border-color,box-shadow,color] [&_.button]:duration-140 [&_.button]:ease-in-out [&_.button:disabled]:cursor-not-allowed [&_.button:disabled]:opacity-100 [&_.button:disabled]:shadow-none [&_.button-primary:disabled]:border-[#e6e1f1] [&_.button-primary:disabled]:bg-[#f0edf7] [&_.button-primary:disabled]:text-[#695d82] [&_.button-secondary:disabled]:border-[#e9e7ef] [&_.button-secondary:disabled]:bg-[#faf9fc] [&_.button-secondary:disabled]:text-[#706e7d] @max-[480px]:[&_.button]:w-full @max-[480px]:[&_.button]:whitespace-normal',
  channelGrid: 'grid divide-y divide-(--border) rounded-[10px] border border-(--control-border)',
  channelRow:
    'flex flex-wrap items-center justify-between gap-2.5 px-3.5 py-[11px] text-[13px] [&_small]:text-xs [&_small]:text-(--muted)',
  futureList:
    'mt-3 grid divide-y divide-(--border) rounded-[10px] border border-(--control-border) [&>span]:flex [&>span]:flex-wrap [&>span]:items-center [&>span]:gap-2.5 [&>span]:px-3.5 [&>span]:py-[11px] [&>span]:text-[13px] [&_svg]:text-(--primary)',
  inlineError: 'm-0 mb-[9px] rounded-md bg-[#fff2ef] px-[9px] py-2 leading-normal text-[#a34a3c]',
  inlineSuccess: 'm-0 rounded-md bg-[#edf8f1] px-[9px] py-2 leading-normal text-[#31734e]',
  securityNote:
    'my-[9px] flex items-start gap-[7px] rounded-[7px] bg-[#f5f4fa] p-[9px] text-xs leading-[1.6] text-(--secondary-text) [&_svg]:mt-px [&_svg]:shrink-0 [&_svg]:grow-0 [&_svg]:basis-auto [&_svg]:text-[#7562aa]',
  actions:
    'mt-3 flex flex-wrap items-center justify-between gap-3 [&_.button]:inline-flex [&_.button]:shrink-0 [&_.button]:grow-0 [&_.button]:basis-auto [&_.button]:items-center [&_.button]:justify-center [&_.button]:gap-1.5 [&_.button]:whitespace-nowrap [&>span]:flex [&>span]:flex-wrap [&>span]:gap-[5px] [&_code]:rounded-[5px] [&_code]:border [&_code]:border-[#e8e5f0] [&_code]:bg-[#faf9fc] [&_code]:px-[5px] [&_code]:py-[3px] [&_code]:text-[9px] [&_code]:text-[#6d5f86] [&>p]:m-0 [&>p]:flex-[1_1_260px] [&>p]:text-[9px] [&>p]:leading-[1.6] [&>p]:text-[#74798c]',
  capabilityNote: 'mt-[9px] mb-0 text-[11px] leading-[1.6] text-(--secondary-text)',
  footnote: 'm-0 flex items-start gap-2 text-[11px] leading-[1.6] text-(--muted)',
  tiktokAccounts:
    'grid gap-[9px] rounded-xl border border-[#e8e5f0] bg-white p-3.5 [&_h5]:m-0 [&_p]:m-0 [&_header]:flex-wrap [&_select]:min-w-0 [&_select]:max-w-full [&_select]:rounded-md [&_select]:border [&_select]:border-(--control-border) [&_select]:p-2 [&_small]:wrap-anywhere [&_details]:rounded-lg [&_details]:border [&_details]:border-(--border) [&_details]:p-2.5 [&_details>section]:border-0 [&_details>section]:p-0 [&_summary]:-m-2.5 [&_summary]:p-3 [&_summary]:text-(--primary) [&_details[open]_summary]:mb-0',
  tiktokList: 'm-0 grid list-none gap-2 p-0',
  tiktokItem:
    'grid grid-cols-[repeat(2,minmax(0,1fr))] items-start gap-3 [&+li]:mt-2 [&+li]:border-t [&+li]:border-(--control-border) [&+li]:pt-4 @max-[520px]:grid-cols-[minmax(0,1fr)]',
  tiktokHeader:
    'col-span-full flex min-w-0 flex-wrap items-center justify-between gap-3 [&>span]:grid [&>span]:min-w-0',
  tiktokCategories:
    'col-span-full m-0 flex min-w-0 flex-wrap gap-x-3 gap-y-2 rounded-lg border border-(--border-subtle,#e6e4f0) px-[9px] py-1.5 [&_legend]:px-1 [&_legend]:text-[11px] [&_legend]:text-(--text-secondary,#64748b) [&_label]:inline-flex [&_label]:items-center [&_label]:gap-[5px] [&_label]:text-xs [&_label]:text-(--text-primary,#334155)',
} as const
