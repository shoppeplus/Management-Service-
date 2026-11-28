export interface PendingPosShop {
  shopId: string
  accountName: string
  categoryName: string
  loginEmail: string
}

export interface TikTokAdAccountOption {
  id: string
  name: string
}

export const DEFAULT_AD_ACCOUNTS: TikTokAdAccountOption[] = [
  { id: '7238896493485375490', name: 'Comcake0530' },
  { id: '7293416730083393537', name: 'SmartSales VN Official' },
  { id: '7341908521149876225', name: 'LaySee Messaging Ads' },
]

export const WAREHOUSE_OPTIONS = [
  'Kho mặc định (Default warehouse)',
  'Kho tổng Hà Nội (HN-01)',
  'Kho tổng TP.HCM (SGN-01)',
  'Kho trung chuyển Đà Nẵng (DAD-01)',
]

export function TikTokShopBagIcon({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <rect width="48" height="48" rx="12" fill="#111111" />
      <path
        d="M18 17V15C18 11.6863 20.6863 9 24 9C27.3137 9 30 11.6863 30 15V17"
        stroke="#FFFFFF"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path
        d="M12.5 17H35.5L37.5 38.5C37.68 40.4 36.18 42 34.27 42H13.73C11.82 42 10.32 40.4 10.5 38.5L12.5 17Z"
        fill="#FFFFFF"
      />
      <path
        d="M27.2 21.5C27.7 23.6 29.3 25.1 31.5 25.4V28.3C29.9 28.2 28.4 27.6 27.2 26.6V32.4C27.2 35.6 24.6 38.2 21.4 38.2C18.2 38.2 15.6 35.6 15.6 32.4C15.6 29.2 18.2 26.6 21.4 26.6C21.8 26.6 22.2 26.65 22.6 26.75V29.85C22.2 29.7 21.8 29.6 21.4 29.6C19.85 29.6 18.6 30.85 18.6 32.4C18.6 33.95 19.85 35.2 21.4 35.2C22.95 35.2 24.2 33.95 24.2 32.4V21.5H27.2Z"
        fill="#111111"
      />
      <path
        d="M28.2 21.5C28.7 23.1 29.9 24.3 31.5 24.7"
        stroke="#25F4EE"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <path
        d="M17.2 34.8C16.1 33.7 15.7 31.9 16.4 30.3"
        stroke="#FE2C55"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  )
}
