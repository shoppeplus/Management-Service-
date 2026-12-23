// @vitest-environment jsdom
import { expect, it } from 'vitest'
import { INBOX_SHELL } from '../../components/inboxListClasses'

function hexLuminance(hex: string) {
  const normalized = hex.replace('#', '')
  if (!/^[0-9a-f]{6}$/i.test(normalized)) {
    throw new Error('Expected a 6-digit hex color, got ' + hex)
  }
  const channels = [0, 2, 4].map((offset) => {
    const value = Number.parseInt(normalized.slice(offset, offset + 2), 16) / 255
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2]
}

function extractColorAndFontSize(classList: string) {
  const colorMatch = classList.match(/text-\[(#[0-9a-f]{6})\]/i)
  const sizeMatch = classList.match(/text-\[(\d+(?:\.\d+)?)px\]/i)
  if (!colorMatch || !sizeMatch) {
    throw new Error(`Expected explicit hex color and px font-size in "${classList}"`)
  }
  return { color: colorMatch[1], fontSize: Number.parseFloat(sizeMatch[1]) }
}

it.each([
  ['emptyHeading', INBOX_SHELL.emptyHeading],
  ['emptyBody', INBOX_SHELL.emptyBody],
])('keeps Inbox %s text readable against the white panel', (_name, classList) => {
  const { color, fontSize } = extractColorAndFontSize(classList)
  expect(1.05 / (hexLuminance(color) + 0.05)).toBeGreaterThanOrEqual(4.5)
  expect(fontSize).toBeGreaterThanOrEqual(13)
})
