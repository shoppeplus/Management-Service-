import type { ReactNode } from 'react'
import { EO } from '../classes'

export function FragmentGroup({ groupName, children }: { groupName: string; children: ReactNode }) {
  return (
    <>
      <tr className={EO.groupRow}>
        <th colSpan={7}>{groupName}</th>
      </tr>
      {children}
    </>
  )
}
