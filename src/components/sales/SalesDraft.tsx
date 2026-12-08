import type { SalesOrderSeedLine } from '../SalesOrderCreateForm'

export interface SalesDraft {
  lines: SalesOrderSeedLine[]
  note: string
}
