import type {
  CustomerTenure,
  CustomerPotentialStatus,
  CustomerTenureResult,
} from '../types/customerClassification'
export type {
  CustomerTenure,
  CustomerPotentialStatus,
  CustomerTenureResult,
} from '../types/customerClassification'

export const DEFAULT_NEW_CUSTOMER_WINDOW_DAYS = 14
export const MIN_NEW_CUSTOMER_WINDOW_DAYS = 1
export const MAX_NEW_CUSTOMER_WINDOW_DAYS = 365

export function classifyCustomerTenure(
  firstInboundAt: string | null,
  nowIso: string,
  windowDays: number,
): CustomerTenureResult {
  if (
    !Number.isSafeInteger(windowDays) ||
    windowDays < MIN_NEW_CUSTOMER_WINDOW_DAYS ||
    windowDays > MAX_NEW_CUSTOMER_WINDOW_DAYS
  )
    throw new RangeError('New-customer window must be an integer between 1 and 365 days.')
  if (firstInboundAt === null) return { tenure: 'unknown', daysSinceFirstInbound: null }
  const firstInboundMs = Date.parse(firstInboundAt)
  const nowMs = Date.parse(nowIso)
  if (!Number.isFinite(firstInboundMs) || !Number.isFinite(nowMs))
    throw new TypeError('Customer classification requires valid timestamps.')
  const elapsedMs = Math.max(0, nowMs - firstInboundMs)
  return {
    tenure: elapsedMs < windowDays * 86400000 ? 'new' : 'existing',
    daysSinceFirstInbound: Math.floor(elapsedMs / 86400000),
  }
}

export const customerTenureLabel = (tenure: CustomerTenure, locale: 'vi' | 'en') => {
  const labels = {
    new: { vi: 'Khách mới', en: 'New customer' },
    existing: { vi: 'Khách cũ', en: 'Existing customer' },
    unknown: { vi: 'Chưa inbox', en: 'No inbound yet' },
  }
  return labels[tenure][locale]
}

export const customerPotentialLabel = (status: CustomerPotentialStatus, locale: 'vi' | 'en') => {
  const labels = {
    unrated: { vi: 'Chưa đánh giá', en: 'Unrated' },
    potential: { vi: 'Tiềm năng', en: 'Potential' },
    non_potential: { vi: 'Không tiềm năng', en: 'Not potential' },
  }
  return labels[status][locale]
}
