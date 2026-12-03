import type { Customer, Message } from '../types/inbox'

export type CustomerProfileCandidates = Partial<
  Pick<Customer, 'name' | 'phone' | 'email' | 'company' | 'location'>
>

const emailPattern = /(?:^|[\s<])([A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,})(?=$|[\s>,.;!?])/gi
const phonePattern = /(?:^|[^\d])((?:\+?84|0|\+(?!84)\d{1,3})(?:[\s().-]*\d){7,12})(?!\d)/g
const phoneLabelPattern = /(?:sdt|so dien thoai|dien thoai|phone|tel)\b/i
const namePattern =
  /(?:toi ten|ten toi|minh ten|ten minh|em ten|ten em|anh ten|ten anh|chi ten|ten chi|ho va ten|ho ten|full name)(?:\s+la\b)?\s*[:：]?\s*([\s\S]{2,80}?)(?=\s*(?:[,;.!?\n]|sdt\b|so dien thoai\b|dien thoai\b|phone\b|email\b|dia chi\b|address\b|cong ty\b|cty\b|giao\b|ship\b|gui\b)|$)/gi
const companyPattern =
  /(?:cong ty|cty|company)(?:\s+(?:cua|minh|toi)\s+la\b)?\s*[:：]?\s*([\s\S]{2,100}?)(?=\s*(?:[,;!\n]|sdt\b|so dien thoai\b|phone\b|email\b|dia chi\b|address\b)|\.(?=\s*(?:$|(?:sdt|so dien thoai|phone|email)\b))|$)/gi
const locationPattern =
  /(?:dia chi(?:\s*(?:giao hang|nhan hang))?|address(?:\s*(?:delivery|shipping))?|noi o|location|(?:giao|ship|gui)(?:\s+hang)?\s*(?:ve|den|toi|tai)|(?:deliver(?:y)?\s*(?:to|at)|send\s+to)|nhan\s*tai)\s*[:：]?\s*([\s\S]{4,150}?)(?=(?:,\s*)?(?:sdt|so dien thoai|dien thoai|phone|email|cong ty|cty|ten toi|ho ten)\s*[:：]?|[;!\n]|\.(?=\s*(?:$|(?:sdt|so dien thoai|phone|email)\b))|$)/gi
const provinceNames = [
  'An Giang',
  'Bà Rịa - Vũng Tàu',
  'Bắc Giang',
  'Bắc Kạn',
  'Bạc Liêu',
  'Bắc Ninh',
  'Bến Tre',
  'Bình Định',
  'Bình Dương',
  'Bình Phước',
  'Bình Thuận',
  'Cà Mau',
  'Cần Thơ',
  'Cao Bằng',
  'Đà Nẵng',
  'Đắk Lắk',
  'Đắk Nông',
  'Điện Biên',
  'Đồng Nai',
  'Đồng Tháp',
  'Gia Lai',
  'Hà Giang',
  'Hà Nam',
  'Hà Nội',
  'Hà Tĩnh',
  'Hải Dương',
  'Hải Phòng',
  'Hậu Giang',
  'Hòa Bình',
  'Hưng Yên',
  'Khánh Hòa',
  'Kiên Giang',
  'Kon Tum',
  'Lai Châu',
  'Lâm Đồng',
  'Lạng Sơn',
  'Lào Cai',
  'Long An',
  'Nam Định',
  'Nghệ An',
  'Ninh Bình',
  'Ninh Thuận',
  'Phú Thọ',
  'Phú Yên',
  'Quảng Bình',
  'Quảng Nam',
  'Quảng Ngãi',
  'Quảng Ninh',
  'Quảng Trị',
  'Sóc Trăng',
  'Sơn La',
  'Tây Ninh',
  'Thái Bình',
  'Thái Nguyên',
  'Thanh Hóa',
  'Thừa Thiên Huế',
  'Tiền Giang',
  'Trà Vinh',
  'Tuyên Quang',
  'Vĩnh Long',
  'Vĩnh Phúc',
  'Yên Bái',
].map((name) =>
  name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase(),
)
const addressUnitPattern =
  /\b(?:tinh|thanh pho|tp|quan|huyen|thi xa|thi tran|xa|phuong|duong|ngo|ngach|hem|ap|thon|xom|to dan pho|khu pho|khu dan cu|chung cu|ward|district|street|province|city)\b|\b(?:p|q|h)\s*\d+\b/i

function normalizeForMatching(text: string) {
  let normalized = ''
  const originalIndexByNormalizedIndex: number[] = []

  // Match without Vietnamese diacritics while keeping captures tied to the original text.
  for (let index = 0; index < text.length;) {
    const codePoint = text.codePointAt(index)
    if (codePoint === undefined) break
    const character = String.fromCodePoint(codePoint)
    const folded = character
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[đĐ]/g, (letter) => (letter === 'Đ' ? 'D' : 'd'))
    normalized += folded
    for (let offset = 0; offset < folded.length; offset += 1) {
      originalIndexByNormalizedIndex.push(index)
    }
    index += character.length
  }

  originalIndexByNormalizedIndex.push(text.length)
  return { normalized, originalIndexByNormalizedIndex }
}

function cleanCandidate(value: string) {
  const stripOuterPunctuation = (text: string) =>
    text.replace(/^["'“”‘’\s:：-]+|["'“”‘’\s:：,;.!?]+$/g, '')
  const withoutCourtesy = stripOuterPunctuation(value.trim()).replace(
    /\s+(?:nhé|nhe|nha|ạ|a|giúp mình|giup minh|giúp em|giup em|giúp anh|giup anh)$/i,
    '',
  )

  return stripOuterPunctuation(withoutCourtesy).trim()
}

function looksLikeAddress(value: string) {
  const normalized = normalizeForMatching(value)
    .normalized.toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
  if (!normalized || normalized.split(' ').length < 2) return false
  const padded = ` ${normalized} `
  return (
    addressUnitPattern.test(normalized) ||
    provinceNames.some((province) =>
      padded.includes(` ${province.replace(/[^a-z0-9]+/g, ' ').trim()} `),
    )
  )
}

function captures(text: string, pattern: RegExp) {
  const { normalized, originalIndexByNormalizedIndex } = normalizeForMatching(text)
  const values: string[] = []

  for (const match of normalized.matchAll(pattern)) {
    const capture = match[1]
    if (!capture || match.index === undefined) continue

    const captureOffset = match[0].indexOf(capture)
    if (captureOffset < 0) continue

    const start = match.index + captureOffset
    const end = start + capture.length
    const originalStart = originalIndexByNormalizedIndex[start]
    const originalEnd = originalIndexByNormalizedIndex[end] ?? text.length
    if (originalStart === undefined) continue

    const candidate = cleanCandidate(text.slice(originalStart, originalEnd))
    if (candidate) values.push(candidate)
  }

  return values
}

function phoneMatches(text: string) {
  const { normalized, originalIndexByNormalizedIndex } = normalizeForMatching(text)
  const hasPhoneLabel = phoneLabelPattern.test(normalized)
  const matches: { value: string; start: number; end: number }[] = []

  for (const match of normalized.matchAll(phonePattern)) {
    const phone = match[1]
    if (!phone || match.index === undefined) continue
    const captureOffset = match[0].indexOf(phone)
    if (captureOffset < 0) continue

    const start = match.index + captureOffset
    const normalizedEnd = start + phone.length
    const originalStart = originalIndexByNormalizedIndex[start]
    let originalEnd = originalIndexByNormalizedIndex[normalizedEnd]
    if (originalStart === undefined || originalEnd === undefined) continue

    let value = text.slice(originalStart, originalEnd)
    if (!isValidPhone(value, hasPhoneLabel)) {
      if (!value.startsWith('0')) continue

      let digitCount = 0
      let shorterEnd: number | undefined
      for (let index = start; index < normalizedEnd; index += 1) {
        if (!/\d/.test(normalized[index])) continue
        digitCount += 1
        if (digitCount === 10) {
          shorterEnd = originalIndexByNormalizedIndex[index + 1]
          break
        }
      }

      if (shorterEnd === undefined) continue
      const shorterValue = text.slice(originalStart, shorterEnd)
      if (!isValidPhone(shorterValue, hasPhoneLabel) || !looksLikeAddress(text.slice(shorterEnd))) {
        continue
      }
      value = shorterValue
      originalEnd = shorterEnd
    }

    matches.push({ value, start: originalStart, end: originalEnd })
  }

  return matches
}

function addressNextToPhone(text: string) {
  for (const { start, end } of phoneMatches(text)) {
    const after = cleanCandidate(text.slice(end))
    if (looksLikeAddress(after)) return after

    const before = cleanCandidate(text.slice(0, start))
    if (looksLikeAddress(before)) return before
  }

  return undefined
}

const lastCapture = (text: string, pattern: RegExp) => captures(text, pattern).at(-1)

function isValidPhone(value: string, hasPhoneLabel: boolean) {
  const digits = value.replace(/\D/g, '')
  if (value.startsWith('+')) return digits.length >= 8 && digits.length <= 15
  if (value.startsWith('0')) return digits.length >= 9 && digits.length <= 11
  return value.startsWith('84') && digits.length === 11 && hasPhoneLabel
}

export function extractCustomerProfileCandidates(messages: Message[]): CustomerProfileCandidates {
  const candidates: CustomerProfileCandidates = {}
  const incoming = messages
    .filter((message) => message.type === 'incoming' && message.text.trim())
    .slice(-30)
    .reverse()

  for (const { text } of incoming) {
    if (!candidates.email) candidates.email = lastCapture(text, emailPattern)

    if (!candidates.phone) {
      candidates.phone = phoneMatches(text).at(-1)?.value
    }

    if (!candidates.name) candidates.name = lastCapture(text, namePattern)
    if (!candidates.company) candidates.company = lastCapture(text, companyPattern)
    if (!candidates.location) {
      candidates.location = lastCapture(text, locationPattern) ?? addressNextToPhone(text)
    }
  }

  return candidates
}
