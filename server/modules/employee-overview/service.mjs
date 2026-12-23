import { createAsyncDatabase } from '../../lib/async-database.mjs'
import { createEmployeeMetrics } from './metrics.mjs'
import { createEmployeePlanCommands } from './plans.mjs'

export function createEmployeeOverview(db, options = {}) {
  const asyncDb = createAsyncDatabase(db)
  const metrics = createEmployeeMetrics(asyncDb, options)
  const plans = createEmployeePlanCommands(asyncDb, options)
  return { ...metrics, ...plans }
}
