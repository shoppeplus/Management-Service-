import { DatabaseSync } from 'node:sqlite'
import { describe, expect, it } from 'vitest'
import {
  isBusyOrSerializationError,
  isForeignKeyConstraintError,
  isUniqueConstraintError,
} from './db-errors.mjs'

describe('database error classification', () => {
  it('recognizes SQLite unique constraints', () => {
    const error = Object.assign(new Error('UNIQUE constraint failed: inventory_skus.sku'), {
      code: 'ERR_SQLITE_CONSTRAINT_UNIQUE',
    })
    expect(isUniqueConstraintError(error)).toBe(true)
  })

  it('recognizes native SQLite unique errors with the generic error code', () => {
    expect(
      isUniqueConstraintError({
        code: 'ERR_SQLITE_ERROR',
        errcode: 2067,
        message: 'UNIQUE constraint failed: inventory_skus.sku',
      }),
    ).toBe(true)
  })

  it('classifies a unique violation raised by native SQLite', () => {
    const db = new DatabaseSync(':memory:')
    let error
    try {
      db.exec('CREATE TABLE records (id INTEGER UNIQUE); INSERT INTO records VALUES (1)')
      db.exec('INSERT INTO records VALUES (1)')
    } catch (cause) {
      error = cause
    } finally {
      db.close()
    }
    expect(isUniqueConstraintError(error)).toBe(true)
  })

  it('recognizes PostgreSQL unique violations', () => {
    expect(isUniqueConstraintError({ code: '23505', message: 'duplicate key' })).toBe(true)
  })

  it('recognizes SQLite foreign key constraints', () => {
    const error = Object.assign(new Error('FOREIGN KEY constraint failed'), {
      code: 'ERR_SQLITE_CONSTRAINT_FOREIGNKEY',
    })
    expect(isForeignKeyConstraintError(error)).toBe(true)
  })

  it('recognizes native SQLite foreign key errors with the generic error code', () => {
    expect(
      isForeignKeyConstraintError({
        code: 'ERR_SQLITE_ERROR',
        errcode: 787,
        message: 'FOREIGN KEY constraint failed',
      }),
    ).toBe(true)
  })

  it('classifies a foreign key violation raised by native SQLite', () => {
    const db = new DatabaseSync(':memory:')
    let error
    try {
      db.exec(
        'PRAGMA foreign_keys=ON; CREATE TABLE parents (id INTEGER PRIMARY KEY); CREATE TABLE children (parent_id INTEGER REFERENCES parents(id));',
      )
      db.exec('INSERT INTO children VALUES (1)')
    } catch (cause) {
      error = cause
    } finally {
      db.close()
    }
    expect(isForeignKeyConstraintError(error)).toBe(true)
  })

  it('recognizes PostgreSQL foreign key violations', () => {
    expect(isForeignKeyConstraintError({ code: '23503', message: 'foreign key violation' })).toBe(
      true,
    )
  })

  it('recognizes SQLite busy errors by code and message', () => {
    expect(
      isBusyOrSerializationError({ code: 'ERR_SQLITE_BUSY', message: 'database is busy' }),
    ).toBe(true)
    expect(
      isBusyOrSerializationError({ code: 'ERR_SQLITE_ERROR', message: 'database is locked' }),
    ).toBe(true)
  })

  it('recognizes PostgreSQL serialization failures', () => {
    expect(isBusyOrSerializationError({ code: '40001', message: 'serialization failure' })).toBe(
      true,
    )
  })

  it('does not classify unrelated database errors', () => {
    const error = { code: 'ERR_SQLITE_ERROR', message: 'disk I/O error' }
    expect(isUniqueConstraintError(error)).toBe(false)
    expect(isForeignKeyConstraintError(error)).toBe(false)
    expect(isBusyOrSerializationError(error)).toBe(false)
  })
})
