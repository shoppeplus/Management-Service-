export { periodEndFor, periodStartFor, shiftPeriod } from '../../lib/planPeriods'

export function completionPercentage(completed: number, total: number) {
  return total > 0 ? Math.round((completed * 100) / total) : 0
}
