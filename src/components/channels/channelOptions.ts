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
