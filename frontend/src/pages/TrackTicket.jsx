import { useState, useEffect, useCallback } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import {
  Search,
  RefreshCw,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Clock,
  MapPin,
  Building2,
  UserCheck,
  AlertTriangle,
  Globe,
  Mic,
  FileText,
  Sparkles,
  Copy,
  Check,
  ArrowLeft,
} from 'lucide-react';
import { getComplaint } from '../api';
import StatusBadge from '../components/StatusBadge';
import PriorityBadge from '../components/PriorityBadge';
import { SLABadge, formatLocalDateTime } from '../components/SLABadge';
import { DuplicateWarning } from '../components/DuplicateWarning';

const STEPS = [
  { key: 'Open', label: 'Open', desc: 'Registered & queued' },
  { key: 'In Progress', label: 'In Progress', desc: 'Engineer assigned' },
  { key: 'Resolved', label: 'Resolved', desc: 'Issue closed' },
];

function getStepIndex(status) {
  if (status === 'Resolved') return 2;
  if (status === 'In Progress') return 1;
  return 0;
}

export default function TrackTicket() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialQuery = searchParams.get('id') || searchParams.get('t') || '';

  const [inputId, setInputId] = useState(initialQuery);
  const [ticket, setTicket] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  const loadTicket = useCallback(async (id) => {
    const clean = id.trim();
    if (!clean) return;
    setLoading(true);
    setError('');
    try {
      const data = await getComplaint(clean);
      setTicket(data);
    } catch (err) {
      setTicket(null);
      setError(err.message || `Ticket "${clean}" was not found.`);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const paramId = searchParams.get('id') || searchParams.get('t') || '';
    if (paramId) {
      setInputId(paramId);
      loadTicket(paramId);
    } else {
      setTicket(null);
      setError('');
    }
  }, [searchParams, loadTicket]);

  const handleSubmit = (e) => {
    e.preventDefault();
    const clean = inputId.trim();
    if (!clean) return;
    const currentParam = searchParams.get('id') || '';
    if (currentParam === clean) {
      loadTicket(clean);
    } else {
      setSearchParams({ id: clean });
    }
  };

  const handleRefresh = () => {
    if (ticket?.ticket_id) {
      loadTicket(ticket.ticket_id);
    } else if (inputId.trim()) {
      loadTicket(inputId.trim());
    }
  };

  const handleCopy = () => {
    if (!ticket?.ticket_id) return;
    navigator.clipboard?.writeText(ticket.ticket_id);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const currentStep = ticket ? getStepIndex(ticket.status) : 0;

  return (
    <div className="w-full min-h-screen bg-slate-50">
      {/* Top Banner */}
      <section className="w-full bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950 text-white border-b border-slate-800/80">
        <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-10">
          <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-6">
            <div>
              <Link
                to="/"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400 hover:text-white mb-3 transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                Back to Citizen Portal
              </Link>
              <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white">
                Track Your Civic Ticket
              </h1>
              <p className="mt-2 text-sm sm:text-base text-slate-300 max-w-xl">
                Enter your Ticket ID to inspect real-time status, AI triage details, SLA countdown, and officer escalation level.
              </p>
            </div>

            {/* Search Form */}
            <form
              onSubmit={handleSubmit}
              className="w-full lg:w-[480px] flex items-center gap-2 bg-white/10 p-1.5 rounded-2xl border border-white/15 backdrop-blur-sm"
            >
              <div className="relative flex-1">
                <Search
                  className="w-4 h-4 text-slate-300 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={inputId}
                  onChange={(e) => setInputId(e.target.value)}
                  placeholder="Enter Ticket ID (e.g., CIV-2026-1088)"
                  className="w-full pl-10 pr-3 py-2.5 rounded-xl bg-white text-slate-900 placeholder-slate-400 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-orange-500"
                  aria-label="Ticket ID"
                />
              </div>
              <button
                type="submit"
                disabled={loading || !inputId.trim()}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-sm font-bold transition-colors disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : <Search className="w-4 h-4" aria-hidden="true" />}
                <span>Track</span>
              </button>
              {ticket && (
                <button
                  type="button"
                  onClick={handleRefresh}
                  disabled={loading}
                  className="p-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white transition-colors disabled:opacity-50"
                  title="Refresh live ticket status"
                  aria-label="Refresh ticket status"
                >
                  <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
                </button>
              )}
            </form>
          </div>
        </div>
      </section>

      {/* Main Workspace */}
      <main className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-8 lg:py-10">
        {error && (
          <div
            className="mb-6 rounded-2xl bg-rose-50 border border-rose-200 p-5 flex items-start gap-3.5 animate-fade-in"
            role="alert"
          >
            <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="text-sm font-bold text-rose-900">Ticket Not Found</p>
              <p className="text-sm text-rose-700 mt-0.5">{error}</p>
            </div>
          </div>
        )}

        {loading && !ticket && (
          <div className="rounded-2xl bg-white border border-slate-200/80 shadow-sm p-14 text-center">
            <Loader2 className="w-8 h-8 animate-spin text-orange-600 mx-auto" aria-hidden="true" />
            <p className="mt-3 text-sm font-semibold text-slate-600">Fetching live ticket record...</p>
          </div>
        )}

        {!loading && !ticket && !error && (
          <div className="rounded-2xl bg-white border border-slate-200/80 shadow-sm p-12 text-center max-w-2xl mx-auto">
            <div className="w-14 h-14 rounded-2xl bg-slate-100 text-slate-500 flex items-center justify-center mx-auto mb-4">
              <FileText className="w-7 h-7" aria-hidden="true" />
            </div>
            <h2 className="text-lg font-extrabold text-slate-900">Look Up Any Civic Ticket</h2>
            <p className="text-sm text-slate-500 mt-1.5 max-w-md mx-auto">
              Enter your Ticket ID above (format <code className="font-mono text-orange-700 bg-orange-50 px-1.5 py-0.5 rounded">CIV-YYYY-NNNN</code>) to view live progress, SLA deadline, and assigned Bengaluru municipal engineer.
            </p>
          </div>
        )}

        {ticket && (
          <div className="space-y-6 animate-fade-in">
            {/* Conditional Duplicate & Escalation Banners */}
            {ticket.is_duplicate === true && (
              <DuplicateWarning
                is_duplicate={ticket.is_duplicate}
                duplicate_of={ticket.duplicate_of}
              />
            )}

            {ticket.escalated === true && (
              <div
                className="rounded-2xl bg-rose-50 border border-rose-200 p-4 flex flex-wrap items-center justify-between gap-3"
                role="status"
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
                    <AlertTriangle className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-rose-900">
                      SLA Escalated — Level {ticket.escalation_level}
                    </p>
                    <p className="text-xs text-rose-700">
                      Escalated to senior municipal oversight: <strong>{ticket.assigned_officer_role}</strong>.
                    </p>
                  </div>
                </div>
                <span className="px-3 py-1 rounded-full text-xs font-bold bg-rose-600 text-white">
                  Level {ticket.escalation_level} Active
                </span>
              </div>
            )}

            {/* Header + 3-Step Visual Progress Stepper */}
            <div className="rounded-2xl bg-white border border-slate-200/80 shadow-sm p-6 sm:p-8 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-6 border-b border-slate-100">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="font-mono text-2xl font-extrabold text-slate-900 tracking-tight">
                    {ticket.ticket_id}
                  </span>
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-colors"
                    aria-label="Copy Ticket ID"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copied ? 'Copied' : 'Copy'}</span>
                  </button>
                  <StatusBadge status={ticket.status} size="lg" />
                  <PriorityBadge code={ticket.urgency_code} size="md" />
                </div>
                <div className="text-xs text-slate-500 flex items-center gap-4">
                  <span>Filed: <strong className="text-slate-700">{formatLocalDateTime(ticket.created_at)}</strong></span>
                  {ticket.resolved_at && (
                    <span>Resolved: <strong className="text-emerald-700">{formatLocalDateTime(ticket.resolved_at)}</strong></span>
                  )}
                </div>
              </div>

              {/* 3-Step Stepper */}
              <div aria-label="Ticket resolution progress">
                <div className="grid grid-cols-3 gap-3 sm:gap-6 relative">
                  {STEPS.map((step, idx) => {
                    const completed = idx < currentStep || (idx === 2 && ticket.status === 'Resolved');
                    const current = idx === currentStep && ticket.status !== 'Resolved';
                    return (
                      <div key={step.key} className="flex flex-col items-center text-center relative">
                        <div
                          className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm border-2 transition-all ${
                            completed
                              ? 'bg-emerald-600 border-emerald-600 text-white'
                              : current
                              ? 'bg-orange-600 border-orange-600 text-white shadow-md shadow-orange-600/25'
                              : 'bg-white border-slate-200 text-slate-400'
                          }`}
                        >
                          {completed ? (
                            <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
                          ) : (
                            <span>{idx + 1}</span>
                          )}
                        </div>
                        <p
                          className={`mt-2.5 text-sm font-bold ${
                            completed || current ? 'text-slate-900' : 'text-slate-400'
                          }`}
                        >
                          {step.label}
                        </p>
                        <p className="text-xs text-slate-500 hidden sm:block">{step.desc}</p>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Structured Detail Cards */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left 7 cols: Original Complaint & AI English Summary */}
              <div className="lg:col-span-7 space-y-6">
                <div className="rounded-2xl bg-white border border-slate-200/80 shadow-sm p-6">
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-900 flex items-center gap-2">
                      <FileText className="w-4 h-4 text-orange-600" aria-hidden="true" />
                      Original Citizen Complaint
                    </h2>
                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-700">
                        <Globe className="w-3 h-3" aria-hidden="true" />
                        {ticket.detected_language || ticket.selected_language || 'English'}
                      </span>
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-700 capitalize">
                        {ticket.input_mode === 'voice' && <Mic className="w-3 h-3 text-orange-600" aria-hidden="true" />}
                        {ticket.input_mode || 'text'}
                      </span>
                    </div>
                  </div>
                  <p className="text-sm sm:text-base text-slate-800 leading-relaxed whitespace-pre-wrap font-multilingual bg-slate-50 rounded-xl p-4 border border-slate-200/70">
                    {ticket.original_text}
                  </p>
                </div>

                <div className="rounded-2xl bg-white border border-slate-200/80 shadow-sm p-6">
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-900 flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-indigo-600" aria-hidden="true" />
                      AI English Summary
                    </h2>
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">
                      Triage: {ticket.triage_status || 'Completed'}
                    </span>
                  </div>
                  <p className="text-sm text-slate-700 leading-relaxed bg-indigo-50/40 rounded-xl p-4 border border-indigo-100">
                    {ticket.english_summary || 'No AI summary recorded for this complaint (handled via citizen-selected fallback).'}
                  </p>
                </div>
              </div>

              {/* Right 5 cols: Department, Priority/SLA, Officer */}
              <div className="lg:col-span-5 space-y-6">
                <div className="rounded-2xl bg-white border border-slate-200/80 shadow-sm p-6 space-y-4">
                  <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-900">
                    Assignment & SLA Details
                  </h2>

                  <div className="flex items-start gap-3.5 p-3.5 rounded-xl bg-slate-50 border border-slate-200/70">
                    <Building2 className="w-5 h-5 text-orange-600 shrink-0 mt-0.5" aria-hidden="true" />
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        Department & Category
                      </p>
                      <p className="text-sm font-extrabold text-slate-900 mt-0.5">
                        {ticket.department}
                        {ticket.category ? ` · ${ticket.category}` : ''}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Source: {ticket.department_assignment_source}
                        {ticket.citizen_selected_department &&
                        ticket.citizen_selected_department !== ticket.department
                          ? ` (Citizen suggested ${ticket.citizen_selected_department})`
                          : ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3.5 p-3.5 rounded-xl bg-slate-50 border border-slate-200/70">
                    <MapPin className="w-5 h-5 text-orange-600 shrink-0 mt-0.5" aria-hidden="true" />
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        Locality / Area
                      </p>
                      <p className="text-sm font-bold text-slate-900 mt-0.5 font-multilingual">
                        {ticket.location_area}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3.5 p-3.5 rounded-xl bg-slate-50 border border-slate-200/70">
                    <Clock className="w-5 h-5 text-orange-600 shrink-0 mt-0.5" aria-hidden="true" />
                    <div className="space-y-1.5">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        Priority & SLA Deadline
                      </p>
                      <div className="flex flex-wrap items-center gap-2">
                        <PriorityBadge code={ticket.urgency_code} size="sm" />
                        <SLABadge
                          sla_hours={ticket.sla_hours}
                          sla_deadline={ticket.sla_deadline}
                          status={ticket.status}
                        />
                      </div>
                      <p className="text-xs text-slate-500">
                        Deadline: <strong className="text-slate-700">{formatLocalDateTime(ticket.sla_deadline)}</strong>
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3.5 p-3.5 rounded-xl bg-slate-50 border border-slate-200/70">
                    <UserCheck className="w-5 h-5 text-orange-600 shrink-0 mt-0.5" aria-hidden="true" />
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        Assigned Municipal Officer
                      </p>
                      <p className="text-sm font-bold text-slate-900 mt-0.5">
                        {ticket.assigned_officer_role}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Escalation Level {ticket.escalation_level} · Last updated {formatLocalDateTime(ticket.updated_at)}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
