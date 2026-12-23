import { expect, it } from 'vitest'
import { findSlashReplyRange } from './domain'

it('replaces only the slash query at the cursor and ignores URLs', () => {
  expect(findSlashReplyRange('Chào /đơn sau', 9)).toEqual({ start: 5, end: 9, query: 'đơn' })
  expect(findSlashReplyRange('/', 1)).toEqual({ start: 0, end: 1, query: '' })
  expect(findSlashReplyRange('https://shop', 12)).toBeNull()
  expect(findSlashReplyRange('/chao ', 6)).toBeNull()
})
