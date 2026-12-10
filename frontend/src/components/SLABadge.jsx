import { Clock, AlertTriangle, CheckCircle2 } from 'lucide-react';

export function formatLocalDateTime(dateString) {
  if (!dateString) return 'Not set';
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return 'Not set';
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function getSlaRemainingLabel(slaDeadline, status) {
  if (!slaDeadline) return null;
  if (status === 'Resolved') return { text: 'Resolved', overdue: false };
  const diffMs = new Date(slaDeadline).getTime() - Date.now();
  if (Number.isNaN(diffMs)) return null;
  if (diffMs <= 0) {
    const overdueHrs = Math.max(1, Math.round(Math.abs(diffMs) / 3600000));
    return { text: `Overdue by ${overdueHrs}h`, overdue: true };
  }
  const mins = Math.round(diffMs / 60000);
  if (mins < 60) {
    return { text: `${mins}m remaining`, overdue: false };
  }
  const hrs = Math.floor(mins / 60);
  const remMins = mins % 60;
  return { text: remMins > 0 ? `${hrs}h ${remMins}m left` : `${hrs}h left`, overdue: false };
}

export function SLABadge({ sla_hours, sla_deadline, status }) {
  const remaining = getSlaRemainingLabel(sla_deadline, status);
  const isOverdue = remaining?.overdue;

  if (!sla_hours && !sla_deadline) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs text-slate-500 bg-slate-100 border border-slate-200 px-2.5 py-1 rounded-full font-medium">
        <Clock className="w-3.5 h-3.5" aria-hidden="true" />
        SLA Pending
      </span>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {sla_hours && (
        <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 border border-slate-200">
          <Clock className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
          {sla_hours}h SLA
        </span>
      )}
      {remaining && (
        <span
          className={`inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full border ${
            status === 'Resolved'
              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
              : isOverdue
              ? 'bg-rose-50 text-rose-700 border-rose-200'
              : 'bg-sky-50 text-sky-700 border-sky-200'
          }`}
        >
          {status === 'Resolved' ? (
            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
          ) : isOverdue ? (
            <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
          ) : (
            <Clock className="w-3.5 h-3.5" aria-hidden="true" />
          )}
          {remaining.text}
        </span>
      )}
    </div>
  );
}

export default SLABadge;
