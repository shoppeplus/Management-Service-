// @vitest-environment node
import { randomUUID } from 'node:crypto'
import { expect, it } from 'vitest'
import { stagingConfig } from './nam-data.mjs'

const url = 'postgresql://nam:' + randomUUID() + '@localhost:5432/smartsales_staging'
const config = (target, password = randomUUID()) =>
  stagingConfig({ SMARTSALES_STAGING_URL: target, SMARTSALES_STAGING_PASSWORD: password })

it('accepts only the dedicated staging database with explicit credentials', () => {
  expect(config(url).url).toBe(url)
  const remote = url.replace('localhost', 'db.example.test') + '?sslmode=verify-full'
  expect(config(remote).url).toBe(remote)
  expect(() => config(url, 'short')).toThrow()
  expect(() => config(url.replace('nam:', ''))).toThrow()
  expect(() => config(url.replace('_staging', '_production'))).toThrow()
  expect(() => stagingConfig({ DATABASE_URL: url })).toThrow()
})

it.each(['sslmode=disable', 'host=other', 'sslmode=verify-full&sslmode=require'])(
  'rejects unsafe PostgreSQL options %s',
  (option) => expect(() => config(url + '?' + option)).toThrow(),
)
