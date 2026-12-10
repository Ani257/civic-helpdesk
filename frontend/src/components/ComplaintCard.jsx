import { MapPin, Calendar, Building2, ChevronDown, ChevronUp } from 'lucide-react';
import StatusBadge from './StatusBadge';
import { UrgencyBadge } from './UrgencyBadge';
import { SLABadge } from './SLABadge';
import { OfficerBadge } from './OfficerBadge';
import { DuplicateWarning } from './DuplicateWarning';
import { AISummaryCard } from './AISummaryCard';

const STATUS_OPTIONS = ['Open', 'In Progress', 'Resolved'];

const formatDate = (dateString) => {
  if (!dateString) return '—';
  const date = new Date(dateString);
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const getTriageConfig = (status) => {
  const configs = {
    Completed: { color: 'bg-green-100 text-green-700' },
    'Not Started': { color: 'bg-gray-100 text-gray-700' },
    Fallback: { color: 'bg-amber-100 text-amber-700' },
    Rejected: { color: 'bg-red-100 text-red-700' },
  };
  return configs[status] || { color: 'bg-gray-100 text-gray-700' };
};

export default function ComplaintCard({
  complaint,
  isExpanded,
  onToggleExpand,
  onStatusChange,
  onEscalate,
  updating,
  escalating,
}) {
  const handleStatusChange = (e) => {
    e.stopPropagation();
    onStatusChange(complaint.ticket_id, e.target.value);
  };

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden animate-fade-in">
      {/* Card Header - Clickable to expand */}
      <button
        type="button"
        onClick={onToggleExpand}
        className={`w-full p-4 text-left transition-colors ${isExpanded ? 'bg-saffron-50/50' : 'hover:bg-gray-50'}`}
        aria-expanded={isExpanded}
        aria-controls={`complaint-details-${complaint.ticket_id}`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          {/* Ticket ID & Status */}
          <div className="flex items-center gap-3 flex-wrap">
            <code className="font-mono text-sm text-navy-900 bg-gray-50 px-2 py-1 rounded">{complaint.ticket_id}</code>
            <StatusBadge status={complaint.status} size="md" />
          </div>

          {/* Expand/Collapse Icon */}
          <div className="flex items-center gap-2 text-gray-400">
            <span className="text-xs text-gray-500 hidden sm:block">
              {isExpanded ? 'Collapse' : 'Expand'}
            </span>
            {isExpanded ? (
              <ChevronUp className="w-5 h-5" aria-hidden="true" />
            ) : (
              <ChevronDown className="w-5 h-5" aria-hidden="true" />
            )}
          </div>
        </div>

        {/* Description Preview */}
        <p className="mt-3 text-sm text-navy-900 line-clamp-2 sm:line-clamp-3" title={complaint.original_text}>
          {complaint.original_text}
        </p>

        {/* Quick Info Row */}
        <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-navy-600">
          <span className="flex items-center gap-1">
            <MapPin className="w-3 h-3" aria-hidden="true" />
            {complaint.location_area}
          </span>
          {complaint.category && (
            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-purple-100 text-purple-700">
              {complaint.category}
            </span>
          )}
          {complaint.urgency_code && <UrgencyBadge code={complaint.urgency_code} size="sm" />}
          {complaint.sla_hours && <SLABadge sla_hours={complaint.sla_hours} sla_deadline={complaint.sla_deadline} status={complaint.status} />}
          {(complaint.escalation_level || 1) > 1 && <OfficerBadge level={complaint.escalation_level} size="sm" />}
        </div>

        {/* Submitted Date */}
        <div className="mt-2 flex items-center gap-1 text-xs text-navy-500">
          <Calendar className="w-3 h-3" aria-hidden="true" />
          Submitted: {formatDate(complaint.created_at)}
        </div>
      </button>

      {/* Status Select - Always visible on mobile for quick access */}
      <div className="px-4 pb-4 border-t border-gray-100">
        <label htmlFor={`status-${complaint.ticket_id}`} className="sr-only">
          Update status for {complaint.ticket_id}
        </label>
        <select
          id={`status-${complaint.ticket_id}`}
          value={complaint.status}
          onChange={handleStatusChange}
          disabled={updating === complaint.ticket_id}
          className="w-full sm:w-auto text-sm border-2 border-gray-200 rounded-xl px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-saffron-500 focus:border-transparent cursor-pointer appearance-none"
        >
          {STATUS_OPTIONS.map(status => (
            <option key={status} value={status}>{status}</option>
          ))}
        </select>
      </div>

      {/* Expanded Details */}
      {isExpanded && (
        <div id={`complaint-details-${complaint.ticket_id}`} className="p-4 border-t border-saffron-200 bg-saffron-50/30 animate-slide-down overflow-hidden">
          {/* Duplicate Warning */}
          {complaint.is_duplicate && complaint.duplicate_of && (
            <DuplicateWarning is_duplicate={complaint.is_duplicate} duplicate_of={complaint.duplicate_of} />
          )}

          {/* Section 1: Basic Info */}
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-4">
            <div className="p-4 bg-white rounded-xl border border-gray-100">
              <p className="text-xs text-navy-500 uppercase tracking-wide mb-1">Ticket ID</p>
              <p className="font-mono text-navy-900">{complaint.ticket_id}</p>
            </div>
            <div className="p-4 bg-white rounded-xl border border-gray-100">
              <p className="text-xs text-navy-500 uppercase tracking-wide mb-1">Language</p>
              <p className="text-navy-900 font-medium font-kannada font-devanagari">{complaint.selected_language || 'English'}</p>
              {complaint.detected_language && (
                <p className="text-xs text-green-600 mt-1">Detected: {complaint.detected_language}</p>
              )}
            </div>
            <div className="p-4 bg-white rounded-xl border border-gray-100">
              <p className="text-xs text-navy-500 uppercase tracking-wide mb-1">Input Mode</p>
              <p className="text-navy-900 font-medium">
                {complaint.input_mode === 'voice' ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-saffron-100 text-saffron-700">
                    <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6z" /></svg>
                    Voice
                  </span>
                ) : (
                  'Text'
                )}
              </p>
            </div>
            <div className="p-4 bg-white rounded-xl border border-gray-100">
              <p className="text-xs text-navy-500 uppercase tracking-wide mb-1">Submitted</p>
              <p className="text-navy-900 font-medium">{formatDate(complaint.created_at)}</p>
            </div>
          </div>

          {/* Section 2: Classification & Routing */}
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-4">
            <div className="p-4 bg-white rounded-xl border border-gray-100">
              <p className="text-xs text-navy-500 uppercase tracking-wide mb-1">Category</p>
              <p className="text-navy-900 font-medium">{complaint.category || '—'}</p>
            </div>
            <div className="p-4 bg-white rounded-xl border border-gray-100">
              <p className="text-xs text-navy-500 uppercase tracking-wide mb-1">Urgency</p>
              {complaint.urgency_code ? <UrgencyBadge code={complaint.urgency_code} size="sm" /> : <span className="text-navy-500">—</span>}
            </div>
            <div className="p-4 bg-white rounded-xl border border-gray-100">
              <p className="text-xs text-navy-500 uppercase tracking-wide mb-1">Triage Status</p>
              {complaint.triage_status && (
                <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${getTriageConfig(complaint.triage_status).color}`}>
                  {complaint.triage_status}
                </span>
              )}
            </div>
            <div className="p-4 bg-white rounded-xl border border-gray-100">
              <p className="text-xs text-navy-500 uppercase tracking-wide mb-1">Assignment Source</p>
              <p className="text-navy-900 font-medium">{complaint.department_assignment_source || 'Citizen Selected'}</p>
            </div>
          </div>

          {/* Section 3: SLA & Escalation */}
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-4">
            <div className="p-4 bg-white rounded-xl border border-gray-100">
              <p className="text-xs text-navy-500 uppercase tracking-wide mb-1">SLA Hours</p>
              <p className="text-navy-900 font-medium">{complaint.sla_hours ? `${complaint.sla_hours}h` : '—'}</p>
            </div>
            <div className="p-4 bg-white rounded-xl border border-gray-100">
              <p className="text-xs text-navy-500 uppercase tracking-wide mb-1">SLA Deadline</p>
              {complaint.sla_deadline ? (
                <>
                  <p className="text-navy-900 font-medium">{formatDate(complaint.sla_deadline)}</p>
                  <SLABadge sla_hours={complaint.sla_hours} sla_deadline={complaint.sla_deadline} status={complaint.status} />
                </>
              ) : (
                <span className="text-navy-500">—</span>
              )}
            </div>
            <div className="p-4 bg-white rounded-xl border border-gray-100">
              <p className="text-xs text-navy-500 uppercase tracking-wide mb-1">Escalation Level</p>
              <div className="flex items-center gap-2">
                <p className="text-navy-900 font-medium">Level {complaint.escalation_level || 1}</p>
                {(complaint.escalation_level || 1) > 1 && <OfficerBadge level={complaint.escalation_level} size="sm" />}
              </div>
            </div>
            <div className="p-4 bg-white rounded-xl border border-gray-100">
              <p className="text-xs text-navy-500 uppercase tracking-wide mb-1">Assigned Officer</p>
              <p className="text-navy-900 font-medium">{complaint.assigned_officer_role || 'Junior Engineer (JE)'}</p>
            </div>
          </div>

          {/* AI Summary */}
          {complaint.english_summary && (
            <AISummaryCard summary={complaint.english_summary} />
          )}

          {/* Description */}
          <div className="mt-4 p-4 bg-white rounded-xl border border-gray-100">
            <p className="text-xs text-navy-500 uppercase tracking-wide mb-2">Description</p>
            <p className="text-navy-900 whitespace-pre-wrap font-kannada font-devanagari">{complaint.original_text}</p>
          </div>

          {/* Manual Escalation Action */}
          {(complaint.status !== 'Resolved' && (complaint.escalation_level || 1) < 3) && (
            <div className="mt-4 p-4 bg-red-50 border border-red-200 rounded-xl">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div className="flex items-center gap-3">
                  <svg className="w-5 h-5 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /></svg>
                  <div>
                    <p className="font-medium text-red-800">Manual Escalation Available</p>
                    <p className="text-sm text-red-600">
                      Current level: <strong>Level {complaint.escalation_level || 1}</strong> ({complaint.assigned_officer_role || 'Junior Engineer (JE)'}).
                      Can escalate to <strong>Level {(complaint.escalation_level || 1) + 1}</strong>.
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => onEscalate(complaint.ticket_id)}
                  disabled={escalating === complaint.ticket_id || updating === complaint.ticket_id}
                  className="px-4 py-2 bg-red-500 text-white font-semibold rounded-xl hover:bg-red-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center gap-2 whitespace-nowrap"
                >
                  {escalating === complaint.ticket_id ? (
                    <>
                      <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24" aria-hidden="true"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" /></svg>
                      Escalating...
                    </>
                  ) : (
                    <>
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" /></svg>
                      Escalate Now
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          {/* Acknowledgement */}
          {complaint.acknowledgement && (
            <div className="mt-4 p-4 bg-saffron-50 border border-saffron-200 rounded-xl">
              <div className="flex items-start gap-3">
                <svg className="w-5 h-5 text-saffron-600 mt-0.5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                <div>
                  <p className="text-xs text-navy-500 uppercase tracking-wide mb-1">Backend Acknowledgement</p>
                  <p className="text-navy-900 font-kannada font-devanagari">{complaint.acknowledgement}</p>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}