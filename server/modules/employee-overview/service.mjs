import { createEmployeeMetrics } from './metrics.mjs'
import { createEmployeePlanCommands } from './plans.mjs'

export function createEmployeeOverview(db, options = {}) {
  const metrics = createEmployeeMetrics(db, options)
  const plans = createEmployeePlanCommands(db, options)
  return { ...metrics, ...plans }
}
