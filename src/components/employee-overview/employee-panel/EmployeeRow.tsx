import { useI18n } from '../../../i18n'
import type { EmployeeSummary } from '../../../types/employeeOverview'
import { roleLabel } from './employeeLabels'
import { EO } from '../classes'

export function EmployeeRow({
  employee,
  onSelect,
  selected,
}: {
  employee: EmployeeSummary
  onSelect: () => void
  selected: boolean
}) {
  const { t } = useI18n()
  return (
    <tr className={selected ? EO.rowSelected : EO.row}>
      <td className="min-w-[220px]">
        <button type="button" className={EO.empLink} onClick={onSelect}>
          {employee.userName}
        </button>
        <span className={EO.rolePill}>{roleLabel(employee.role, t)}</span>
        {!employee.active && <span className={EO.inactivePill}>{t('Đã khóa', 'Inactive')}</span>}
      </td>
      <td className={EO.numCell}>{employee.total}</td>
      <td className={EO.numCell}>{employee.inProgress}</td>
      <td className={EO.numCell}>{employee.completed}</td>
      <td className={EO.numCell}>{employee.notCompleted}</td>
      <td className={EO.numCell}>
        <span
          className={
            employee.overdue === null
              ? 'text-[#94a3b8]'
              : employee.overdue
                ? 'font-[750] text-[#dc2626]'
                : ''
          }
        >
          {employee.overdue ?? '—'}
        </span>
      </td>
      <td className={EO.numCell}>
        <span className={EO.progressPill}>{employee.completionRate}%</span>
      </td>
    </tr>
  )
}
