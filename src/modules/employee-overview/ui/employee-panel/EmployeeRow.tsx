import { useI18n } from '../../../../i18n'
import type { EmployeeSummary } from '../../types'
import { roleLabel } from './employeeLabels'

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
    <tr className={`employee-overview-row${selected ? ' is-selected' : ''}`}>
      <td className="employee-overview-employee">
        <button type="button" className="employee-overview-employee-link" onClick={onSelect}>
          {employee.userName}
        </button>
        <span className="employee-overview-role">{roleLabel(employee.role, t)}</span>
        {!employee.active && (
          <span className="employee-overview-inactive">{t('Đã khóa', 'Inactive')}</span>
        )}
      </td>
      <td className="employee-overview-number">{employee.total}</td>
      <td className="employee-overview-number">{employee.inProgress}</td>
      <td className="employee-overview-number">{employee.completed}</td>
      <td className="employee-overview-number">{employee.notCompleted}</td>
      <td className="employee-overview-number">
        <span
          className={
            employee.overdue === null ? 'is-not-applicable' : employee.overdue ? 'is-overdue' : ''
          }
        >
          {employee.overdue ?? '—'}
        </span>
      </td>
      <td className="employee-overview-number">
        <span className="employee-overview-progress">{employee.completionRate}%</span>
      </td>
    </tr>
  )
}
