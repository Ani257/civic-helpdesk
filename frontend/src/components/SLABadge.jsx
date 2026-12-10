import { Clock, Calendar } from 'lucide-react'

export function SLABadge({ sla_hours, sla_deadline, showOverdue = true, status }) {
  const isResolved = status === 'Resolved';
  const overdue = showOverdue && sla_deadline && !isResolved ? new Date() > new Date(sla_deadline) : false
  const deadline = sla_deadline ? new Date(sla_deadline).toLocaleString() : 'N/A'

  const hours = sla_hours ? `${sla_hours}` : 'N/A'

  const baseClasses = 'inline-flex items-center rounded px-3 py-1.5 text-sm gap-1.5'
  const badgeClasses = 'flex items-center gap-1.5'

  const overdueBadge = overdue ? (
    <span className="bg-red-100 text-red-800 text-xs rounded px-1.5 py-0.5">
      OVERDUE
    </span>
  ) : null

  const hourBadge = sla_hours ? (
    <span className="bg-gray-100 text-gray-700 text-xs rounded px-2 py-0.5">
      {hours}h
    </span>
  ) : null

  return (
    <div className={baseClasses}>
      {hourBadge}
      <span className="text-gray-600">
        SLA: {hours}
      </span>
      {deadline !== 'N/A' && (
        <span className="ml-2 text-gray-500 text-xs">
          ({deadline})
        </span>
      )}
      {overdueBadge}
    </div>
  )
}