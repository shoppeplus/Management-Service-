export function addWarrantyMonths(startedAt, months) {
  if (months === null || months === undefined || months === 0) return null
  const started = new Date(startedAt)
  if (!Number.isFinite(started.getTime())) throw new Error('Invalid warranty start date')
  const target = new Date(startedAt)
  const day = target.getUTCDate()
  target.setUTCDate(1)
  target.setUTCMonth(target.getUTCMonth() + months)
  const lastDay = new Date(
    Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0),
  ).getUTCDate()
  target.setUTCDate(Math.min(day, lastDay))
  return target.toISOString()
}
