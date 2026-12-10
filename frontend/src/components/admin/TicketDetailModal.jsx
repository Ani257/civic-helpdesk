import { Link } from 'react-router-dom';
import {
  X,
  MapPin,
  Building2,
  Globe,
  Mic,
  UserCheck,
  Clock,
  AlertTriangle,
  ExternalLink,
  CopyCheck,
  Sparkles,
  FileText,
} from 'lucide-react';
import PriorityBadge from '../PriorityBadge';
import StatusBadge from '../StatusBadge';
import { SLABadge, formatLocalDateTime } from '../SLABadge';

export default function TicketDetailModal({ ticket, onClose }) {
  if (!ticket) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/60 backdrop-blur-xs animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ticket-drawer-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl bg-white h-full shadow-2xl border-l border-slate-200 flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-5 bg-slate-950 text-white flex items-center justify-between gap-4 shrink-0">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-orange-400">
              Ticket Inspection
            </p>
            <h2 id="ticket-drawer-title" className="text-xl font-mono font-extrabold tracking-tight mt-0.5">
              {ticket.ticket_id}
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <Link
              to={`/track?id=${encodeURIComponent(ticket.ticket_id)}`}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold text-white transition-colors"
            >
              <span>Public View</span>
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
              aria-label="Close ticket details"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* Status + Priority Badges */}
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={ticket.status} size="md" />
            <PriorityBadge code={ticket.urgency_code} size="md" />
            {ticket.escalated === true && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-rose-100 text-rose-700 border border-rose-200">
                <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                Escalated · Level {ticket.escalation_level}
              </span>
            )}
            {ticket.is_duplicate === true && ticket.duplicate_of && (
              <Link
                to={`/track?id=${encodeURIComponent(ticket.duplicate_of)}`}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-800 border border-amber-200 hover:bg-amber-200 transition-colors"
              >
                <CopyCheck className="w-3.5 h-3.5" aria-hidden="true" />
                Duplicate of {ticket.duplicate_of}
              </Link>
            )}
          </div>

          {/* Original Text */}
          <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-4">
            <div className="flex items-center justify-between gap-2 mb-2">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 text-orange-600" aria-hidden="true" />
                Original Regional Complaint
              </p>
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600">
                <Globe className="w-3 h-3" aria-hidden="true" />
                <span>{ticket.detected_language || ticket.selected_language || 'English'}</span>
                <span>·</span>
                {ticket.input_mode === 'voice' && <Mic className="w-3 h-3 text-orange-600" aria-hidden="true" />}
                <span className="capitalize">{ticket.input_mode || 'text'}</span>
              </div>
            </div>
            <p className="text-sm text-slate-900 leading-relaxed whitespace-pre-wrap font-multilingual">
              {ticket.original_text}
            </p>
          </div>

          {/* AI English Summary */}
          <div className="rounded-xl bg-indigo-50/50 border border-indigo-200/70 p-4">
            <div className="flex items-center justify-between gap-2 mb-2">
              <p className="text-xs font-bold uppercase tracking-wider text-indigo-700 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                AI English Summary
              </p>
              <span className="text-[11px] font-semibold text-indigo-700 bg-white px-2 py-0.5 rounded-full border border-indigo-200">
                {ticket.triage_status || 'Completed'}
              </span>
            </div>
            <p className="text-sm text-slate-800 leading-relaxed">
              {ticket.english_summary || 'No AI summary available for this ticket.'}
            </p>
          </div>

          {/* Structured Metadata Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="rounded-xl border border-slate-200/80 p-3.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                <Building2 className="w-3.5 h-3.5 text-orange-600" aria-hidden="true" />
                Department & Category
              </p>
              <p className="text-sm font-extrabold text-slate-900 mt-1">{ticket.department}</p>
              <p className="text-xs text-slate-500 mt-0.5">
                {ticket.category || 'Uncategorized'} · {ticket.department_assignment_source}
              </p>
              {ticket.citizen_selected_department &&
                ticket.citizen_selected_department !== ticket.department && (
                  <p className="text-[11px] text-indigo-700 font-semibold mt-1">
                    Citizen suggested: {ticket.citizen_selected_department}
                  </p>
                )}
            </div>

            <div className="rounded-xl border border-slate-200/80 p-3.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-orange-600" aria-hidden="true" />
                Locality / Area
              </p>
              <p className="text-sm font-bold text-slate-900 mt-1 font-multilingual">
                {ticket.location_area}
              </p>
            </div>

            <div className="rounded-xl border border-slate-200/80 p-3.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                <UserCheck className="w-3.5 h-3.5 text-orange-600" aria-hidden="true" />
                Assigned Officer
              </p>
              <p className="text-sm font-bold text-slate-900 mt-1">{ticket.assigned_officer_role}</p>
              <p className="text-xs text-slate-500 mt-0.5">Escalation Level {ticket.escalation_level}</p>
            </div>

            <div className="rounded-xl border border-slate-200/80 p-3.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-orange-600" aria-hidden="true" />
                SLA Deadline
              </p>
              <div className="mt-1.5">
                <SLABadge
                  sla_hours={ticket.sla_hours}
                  sla_deadline={ticket.sla_deadline}
                  status={ticket.status}
                />
              </div>
              <p className="text-xs text-slate-500 mt-1">
                {formatLocalDateTime(ticket.sla_deadline)}
              </p>
            </div>
          </div>

          {/* Timestamps */}
          <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-4 text-xs text-slate-600 space-y-1.5">
            <div className="flex justify-between">
              <span className="text-slate-400 font-medium">Created At</span>
              <span className="font-semibold text-slate-800">{formatLocalDateTime(ticket.created_at)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400 font-medium">Last Updated</span>
              <span className="font-semibold text-slate-800">{formatLocalDateTime(ticket.updated_at)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400 font-medium">Resolved At</span>
              <span className="font-semibold text-slate-800">
                {ticket.resolved_at ? formatLocalDateTime(ticket.resolved_at) : '—'}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
