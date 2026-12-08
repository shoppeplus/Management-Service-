export type CustomerTenure = 'new' | 'existing' | 'unknown'
export type CustomerPotentialStatus = 'unrated' | 'potential' | 'non_potential'
export interface CustomerTenureResult {
  tenure: CustomerTenure
  daysSinceFirstInbound: number | null
}
