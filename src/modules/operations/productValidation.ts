export function isValidImageUrl(value: unknown): boolean {
  if (
    typeof value !== 'string' ||
    value.trim().length < 1 ||
    value.length > 2048 ||
    /[\s\\]/.test(value) ||
    [...value].some(
      (character) => character.charCodeAt(0) < 32 || character.charCodeAt(0) === 127,
    ) ||
    /%(?![a-f\d]{2})/i.test(value)
  )
    return false
  const rootRelative = value.startsWith('/') && !value.startsWith('//')
  if (!rootRelative && !/^https?:\/\/[^/]/i.test(value)) return false
  try {
    const url = new URL(value, 'https://catalog.invalid')
    return (
      ['http:', 'https:'].includes(url.protocol) &&
      !url.username &&
      !url.password &&
      (!rootRelative || url.origin === 'https://catalog.invalid')
    )
  } catch {
    return false
  }
}

export function isValidRecipientPhone(value: string): boolean {
  const digitCount = value.replace(/\D/g, '').length
  const plusCount = value.match(/\+/g)?.length ?? 0
  return (
    /^[\d\s().*+-]{3,32}$/.test(value) &&
    digitCount >= 3 &&
    plusCount <= 1 &&
    (!value.includes('+') || /^\+/.test(value) || /^\(\+/.test(value))
  )
}
