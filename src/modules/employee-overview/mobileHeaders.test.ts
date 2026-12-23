import { expect, it } from 'vitest'
import { EO } from '../../components/employee-overview/classes'
import { TJ } from '../team-jobs/ui/jobs/classes'

it.each([
  ['team-jobs header', TJ.header, TJ.headingCopy, 'max-[767px]'],
  ['employee-overview header', EO.header, EO.headerLead, 'max-[620px]'],
])('resets the desktop flex basis when %s stacks on mobile', (_name, header, copy, bp) => {
  expect(header).toContain(`${bp}:flex-col`)
  expect(copy).toContain(`${bp}:basis-auto`)
})
