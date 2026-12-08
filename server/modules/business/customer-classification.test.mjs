import { afterEach, describe, expect, it } from 'vitest'
import { openDatabase } from '../../database.mjs'
import { classifyCustomerTenure, recordFirstInbound } from '../../lib/customer-classification.mjs'

const databases = []

afterEach(() => {
  while (databases.length) databases.pop().close()
})

describe('customer classification', () => {
  it('uses a strict 14-day boundary and classifies customers without inbound messages as unknown', () => {
    const now = '2026-12-01T12:00:00.000Z'
    expect(classifyCustomerTenure('2026-11-17T12:00:00.001Z', now, 14)).toEqual({
      tenure: 'new',
      daysSinceFirstInbound: 13,
    })
    expect(classifyCustomerTenure('2026-11-17T12:00:00.000Z', now, 14)).toEqual({
      tenure: 'existing',
      daysSinceFirstInbound: 14,
    })
    expect(classifyCustomerTenure(null, now, 14)).toEqual({
      tenure: 'unknown',
      daysSinceFirstInbound: null,
    })
  })

  it('keeps the earliest tenant-scoped inbound timestamp when old messages arrive late', () => {
    const db = openDatabase()
    databases.push(db)
    db.prepare('INSERT INTO tenants(id,name,created_at) VALUES(?,?,?)').run(
      'tenant-a',
      'Tenant A',
      '2026-01-01T00:00:00.000Z',
    )
    db.prepare('INSERT INTO users(id,tenant_id,name,role) VALUES(?,?,?,?)').run(
      'owner-a',
      'tenant-a',
      'Owner',
      'owner',
    )
    db.prepare(
      `INSERT INTO customers(id,tenant_id,name,created_at,updated_at)
       VALUES('customer-a','tenant-a','Customer','2026-01-01T00:00:00.000Z','2026-01-01T00:00:00.000Z')`,
    ).run()
    db.prepare(
      `INSERT INTO customer_profiles(tenant_id,customer_id,created_at,updated_at)
       VALUES('tenant-a','customer-a','2026-01-01T00:00:00.000Z','2026-01-01T00:00:00.000Z')`,
    ).run()

    recordFirstInbound(
      db,
      'tenant-a',
      'customer-a',
      '2026-02-02T00:00:00.000Z',
      '2026-03-01T00:00:00.000Z',
    )
    recordFirstInbound(
      db,
      'tenant-a',
      'customer-a',
      '2026-01-02T00:00:00.000Z',
      '2026-03-02T00:00:00.000Z',
    )

    expect(
      db
        .prepare(
          'SELECT first_inbound_at FROM customer_profiles WHERE tenant_id=? AND customer_id=?',
        )
        .get('tenant-a', 'customer-a').first_inbound_at,
    ).toBe('2026-01-02T00:00:00.000Z')
  })
})
