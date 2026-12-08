import type { ReactNode } from 'react'

export function FragmentGroup({ groupName, children }: { groupName: string; children: ReactNode }) {
  return (
    <>
      <tr className="employee-overview-group">
        <th colSpan={7}>{groupName}</th>
      </tr>
      {children}
    </>
  )
}
