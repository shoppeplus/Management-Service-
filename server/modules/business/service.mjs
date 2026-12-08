import { createBusinessComponents } from './business-components.mjs'

export function createBusiness(db, options = {}) {
  return createBusinessComponents(db, options)
}
