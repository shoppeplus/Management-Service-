const errorDetails = (error) =>
  error && typeof error === 'object'
    ? {
        code: typeof error.code === 'string' ? error.code : '',
        message: typeof error.message === 'string' ? error.message : '',
        errcode: typeof error.errcode === 'number' ? error.errcode : null,
      }
    : { code: '', message: '', errcode: null }

const isSqliteError = (code) => code.startsWith('ERR_SQLITE_') || code.startsWith('SQLITE_')

export function isUniqueConstraintError(error) {
  const { code, message } = errorDetails(error)
  return (
    code === '23505' ||
    (isSqliteError(code) && /(?:UNIQUE|PRIMARY KEY) constraint failed/i.test(message))
  )
}

export function isForeignKeyConstraintError(error) {
  const { code, message } = errorDetails(error)
  return code === '23503' || (isSqliteError(code) && /FOREIGN KEY constraint failed/i.test(message))
}

export function isBusyOrSerializationError(error) {
  const { code, message, errcode } = errorDetails(error)
  return (
    code === '40001' ||
    code === 'ERR_SQLITE_BUSY' ||
    code === 'SQLITE_BUSY' ||
    errcode === 5 ||
    /database is (?:locked|busy)/i.test(message)
  )
}
