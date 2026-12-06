import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, Loader2, AlertCircle, CheckCircle2, Clock, FileText, MapPin, Building2, User, Globe, Mic, Shield } from 'lucide-react';
import api from '../api';
import StatusBadge from '../components/StatusBadge';
import { AISummaryCard } from '../components/AISummaryCard';
import { UrgencyBadge } from '../components/UrgencyBadge';
import { SLABadge } from '../components/SLABadge';
import { DuplicateWarning } from '../components/DuplicateWarning';
import { OfficerBadge } from '../components/OfficerBadge';

const STATUS_CONFIG = {
  Open: { icon: Clock, color: 'bg-yellow-100 text-yellow-800', label: 'Open', border: 'border-yellow-300', bg: 'bg-yellow-50' },
  'In Progress': { icon: Loader2, color: 'bg-blue-100 text-blue-800', label: 'In Progress', border: 'border-blue-300', bg: 'bg-blue-50' },
  Resolved: { icon: CheckCircle2, color: 'bg-green-100 text-green-800', label: 'Resolved', border: 'border-green-300', bg: 'bg-green-50' },
};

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

const getStatusConfig = (status) => STATUS_CONFIG[status] || {
  icon: null,
  color: 'bg-gray-100 text-gray-800',
  label: status,
  border: 'border-gray-300',
  bg: 'bg-gray-50',
};

export default function TrackTicket() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [ticketId, setTicketId] = useState(searchParams.get('t') || '');
  const [ticket, setTicket] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [searched, setSearched] = useState(false);

  useEffect(() => {
    const param = searchParams.get('t');
    if (param) {
      setTicketId(param);
      fetchTicket(param);
    }
  }, [searchParams]);

  const fetchTicket = async (id) => {
    setLoading(true);
    setError('');
    setSearched(true);
    try {
      const data = await api.getComplaint(id);
      setTicket(data);
    } catch (err) {
      setError(err.message || 'Ticket not found');
      setTicket(null);
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = (e) => {
    e.preventDefault();
    if (ticketId.trim()) {
      setSearchParams({ t: ticketId.trim() });
    }
  };

  const handleClear = () => {
    setTicketId('');
    setTicket(null);
    setError('');
    setSearched(false);
    setSearchParams({});
  };

  // Initial state - no search yet
  if (!searched && !ticketId) {
    return (
      <div className="min-h-screen bg-gray-50 py-12">
        <div className="max-w-md mx-auto px-4 text-center">
          {/* Hero */}
          <div className="mb-10">
            <div className="inline-flex items-center gap-2 bg-navy-100 text-navy-700 px-4 py-2 rounded-full text-sm font-medium mb-6">
              <Shield className="w-4 h-4" aria-hidden="true" />
              <span>Track Your Complaint</span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-bold text-navy-900 mb-3">Check Your Ticket Status</h1>
            <p className="text-lg text-navy-600 max-w-md mx-auto">
              Enter your ticket ID to view the current status, progress timeline, and details of your complaint.
            </p>
          </div>

          {/* Search Form */}
          <form onSubmit={handleSearch} className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 sm:p-8 space-y-4">
            <div className="relative">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" aria-hidden="true" />
              <input
                type="text"
                value={ticketId}
                onChange={(e) => setTicketId(e.target.value)}
                placeholder="Enter Ticket ID (e.g., CIV-2024-0001)"
                className="w-full pl-12 pr-4 py-4 text-lg border-2 border-gray-200 rounded-xl text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-saffron-500 focus:border-transparent transition-colors"
                autoFocus
              />
            </div>
            <button
              type="submit"
              className="w-full py-4 bg-saffron-500 text-white font-semibold rounded-xl hover:bg-saffron-600 focus:outline-none focus:ring-2 focus:ring-saffron-500 focus:ring-offset-2 transition-colors flex items-center justify-center gap-2 text-lg"
            >
              <Search className="w-5 h-5" aria-hidden="true" />
              Track Complaint
            </button>
            <p className="text-xs text-gray-500 text-center">Your ticket ID looks like: <code className="bg-gray-100 px-1.5 py-0.5 rounded font-mono text-saffron-700">CIV-2025-0123</code></p>
          </form>

          {/* Info Cards */}
          <div className="mt-10 grid sm:grid-cols-3 gap-4">
            <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5 text-center">
              <FileText className="w-10 h-10 text-saffron-500 mx-auto mb-3" aria-hidden="true" />
              <h3 className="font-semibold text-navy-900 mb-1">Track Status</h3>
              <p className="text-sm text-navy-600">Real-time updates on your complaint</p>
            </div>
            <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5 text-center">
              <Globe className="w-10 h-10 text-saffron-500 mx-auto mb-3" aria-hidden="true" />
              <h3 className="font-semibold text-navy-900 mb-1">Multilingual</h3>
              <p className="text-sm text-navy-600">View details in your preferred language</p>
            </div>
            <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5 text-center">
              <Clock className="w-10 h-10 text-saffron-500 mx-auto mb-3" aria-hidden="true" />
              <h3 className="font-semibold text-navy-900 mb-1">Timeline</h3>
              <p className="text-sm text-navy-600">Complete progress history</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Results state
  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-4xl mx-auto px-4 space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-navy-900">Track Complaint</h1>
            <p className="text-navy-600 mt-1">View status, timeline, and details</p>
          </div>
          <button
            onClick={handleClear}
            className="px-4 py-2 text-navy-600 hover:text-navy-900 font-medium flex items-center gap-1 hover:bg-navy-50 rounded-lg transition-colors"
          >
            <Search className="w-4 h-4" aria-hidden="true" />
            New Search
          </button>
        </div>

        {/* Search Bar */}
        <form onSubmit={handleSearch} className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 flex gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" aria-hidden="true" />
            <input
              type="text"
              value={ticketId}
              onChange={(e) => setTicketId(e.target.value)}
              placeholder="Enter Ticket ID (e.g., CIV-2024-0001)"
              className="w-full pl-12 pr-4 py-3 border border-gray-200 rounded-xl text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-saffron-500 focus:border-transparent transition-colors"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="px-6 py-3 bg-saffron-500 text-white font-semibold rounded-xl hover:bg-saffron-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center gap-2 whitespace-nowrap"
          >
            {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Search className="w-5 h-5" />}
            {loading ? 'Searching...' : 'Track'}
          </button>
        </form>

        {error && (
          <div className="bg-red-50 border border-red-200 rounded-xl p-4 flex items-start gap-3 animate-fade-in" role="alert">
            <AlertCircle className="w-5 h-5 text-red-600 mt-0.5 flex-shrink-0" aria-hidden="true" />
            <p className="text-red-800">{error}</p>
          </div>
        )}

        {ticket && (
          <div className="space-y-6 animate-fade-in">
            {/* Ticket Header Card */}
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
              <div className="bg-navy-50 px-6 py-5 border-b border-gray-100">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                  <div>
                    <p className="text-sm text-navy-600 mb-1">Ticket ID</p>
                    <p className="font-mono text-xl font-semibold text-navy-900">{ticket.ticket_id}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <StatusBadge status={ticket.status} size="lg" />
                  </div>
                </div>
              </div>

              <div className="p-6 space-y-6">
                {/* Main Details Grid */}
                <div className="grid lg:grid-cols-3 gap-6">
                  {/* Complaint Details */}
                  <div className="lg:col-span-2 space-y-5">
                    <h3 className="font-semibold text-navy-900 flex items-center gap-2 text-lg">
                      <FileText className="w-5 h-5 text-saffron-500" aria-hidden="true" />
                      Complaint Details
                    </h3>

                    <div className="space-y-4">
                      <div className="bg-gray-50 rounded-xl p-5">
                        <p className="text-sm text-navy-600 mb-2">Description</p>
                        <p className="text-navy-900 whitespace-pre-wrap font-kannada font-devanagari">{ticket.original_text}</p>
                      </div>

                      <div className="grid sm:grid-cols-2 gap-4">
                        <div className="flex items-center gap-3 p-4 bg-gray-50 rounded-xl">
                          <div className="w-10 h-10 rounded-lg bg-saffron-100 flex items-center justify-center flex-shrink-0">
                            <MapPin className="w-5 h-5 text-saffron-600" aria-hidden="true" />
                          </div>
                          <div>
                            <p className="text-xs text-navy-500 uppercase tracking-wide">Location</p>
                            <p className="text-navy-900 font-medium font-kannada font-devanagari">{ticket.location_area}</p>
                          </div>
                        </div>

                        <div className="flex items-center gap-3 p-4 bg-gray-50 rounded-xl">
                          <div className="w-10 h-10 rounded-lg bg-navy-100 flex items-center justify-center flex-shrink-0">
                            <Building2 className="w-5 h-5 text-navy-600" aria-hidden="true" />
                          </div>
                          <div>
                            <p className="text-xs text-navy-500 uppercase tracking-wide">Department</p>
                            <p className="text-navy-900 font-medium">{ticket.department}</p>
                            <p className="text-xs text-navy-500">Selected: {ticket.citizen_selected_department}</p>
                          </div>
                        </div>
                      </div>

                      {/* Language & Input Mode */}
                      <div className="grid sm:grid-cols-2 gap-4 pt-2">
                        <div className="flex items-center gap-3 p-4 bg-gray-50 rounded-xl">
                          <div className="w-10 h-10 rounded-lg bg-green-100 flex items-center justify-center flex-shrink-0">
                            <Globe className="w-5 h-5 text-green-600" aria-hidden="true" />
                          </div>
                          <div>
                            <p className="text-xs text-navy-500 uppercase tracking-wide">Language</p>
                            <p className="text-navy-900 font-medium font-kannada font-devanagari">{ticket.selected_language || 'English'}</p>
                            {ticket.detected_language && (
                              <p className="text-xs text-green-600 mt-1">Detected: {ticket.detected_language}</p>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-3 p-4 bg-gray-50 rounded-xl">
                          <div className="w-10 h-10 rounded-lg bg-purple-100 flex items-center justify-center flex-shrink-0">
                            <Mic className="w-5 h-5 text-purple-600" aria-hidden="true" />
                          </div>
                          <div>
                            <p className="text-xs text-navy-500 uppercase tracking-wide">Input Mode</p>
                            <p className="text-navy-900 font-medium">
                              {ticket.input_mode === 'voice' ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-saffron-100 text-saffron-700">
                                  <Mic className="w-3 h-3" aria-hidden="true" />
                                  Voice
                                </span>
                              ) : (
                                'Text'
                              )}
                            </p>
                          </div>
                        </div>
                      </div>

                      {/* AI Triage Fields */}
                      {ticket.english_summary && (
                        <AISummaryCard summary={ticket.english_summary} />
                      )}

                      {ticket.category && (
                        <div className="flex items-center gap-3 p-4 bg-gray-50 rounded-xl">
                          <div className="w-10 h-10 rounded-lg bg-purple-100 flex items-center justify-center flex-shrink-0">
                            <Shield className="w-5 h-5 text-purple-600" aria-hidden="true" />
                          </div>
                          <div>
                            <p className="text-xs text-navy-500 uppercase tracking-wide">Category</p>
                            <p className="text-navy-900 font-medium">{ticket.category}</p>
                          </div>
                        </div>
                      )}

                      {(ticket.urgency_code || ticket.sla_hours) && (
                        <div className="flex items-center gap-3 p-4 bg-gray-50 rounded-xl">
                          <div className="w-10 h-10 rounded-lg bg-red-100 flex items-center justify-center flex-shrink-0">
                            <Clock className="w-5 h-5 text-red-600" aria-hidden="true" />
                          </div>
                          <div>
                            <p className="text-xs text-navy-500 uppercase tracking-wide">Urgency & SLA</p>
                            <div className="flex flex-wrap items-center gap-2 mt-1">
                              {ticket.urgency_code && <UrgencyBadge code={ticket.urgency_code} size="sm" />}
                              {ticket.sla_hours && (
                                <SLABadge sla_hours={ticket.sla_hours} sla_deadline={ticket.sla_deadline} status={ticket.status} />
                              )}
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Acknowledgement */}
                      {ticket.acknowledgement && (
                        <div className="bg-saffron-50 border border-saffron-200 rounded-xl p-4">
                          <div className="flex items-start gap-3">
                            <CheckCircle2 className="w-5 h-5 text-saffron-600 mt-0.5 flex-shrink-0" aria-hidden="true" />
                            <div>
                              <p className="text-xs text-navy-500 uppercase tracking-wide mb-1">Backend Acknowledgement</p>
                              <p className="text-navy-900 font-kannada font-devanagari">{ticket.acknowledgement}</p>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Status Timeline */}
                  <div className="space-y-5">
                    <h3 className="font-semibold text-navy-900 flex items-center gap-2 text-lg">
                      <Clock className="w-5 h-5 text-saffron-500" aria-hidden="true" />
                      Progress Timeline
                    </h3>

                    <div className="space-y-0">
                      {/* Submitted */}
                      <div className="relative pl-6 pb-6 before:absolute before:left-[14px] before:top-0 before:bottom-0 before:w-0.5 before:bg-gray-200">
                        <div className="relative flex items-start gap-4">
                          <div className="w-3 h-3 rounded-full bg-gray-300 border-3 border-white mt-1.5 flex-shrink-0 relative z-10" />
                          <div className="flex-1">
                            <p className="text-xs text-navy-500 uppercase tracking-wide mb-1">Submitted</p>
                            <p className="font-medium text-navy-900">{formatDate(ticket.created_at)}</p>
                          </div>
                        </div>
                      </div>

                      {/* Updated */}
                      {ticket.updated_at !== ticket.created_at && (
                        <div className="relative pl-6 pb-6 before:absolute before:left-[14px] before:top-0 before:bottom-0 before:w-0.5 before:bg-blue-300">
                          <div className="relative flex items-start gap-4">
                            <div className="w-3 h-3 rounded-full bg-blue-500 border-3 border-white mt-1.5 flex-shrink-0 relative z-10" />
                            <div className="flex-1">
                              <p className="text-xs text-navy-500 uppercase tracking-wide mb-1">Updated</p>
                              <p className="font-medium text-navy-900">{formatDate(ticket.updated_at)}</p>
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Resolved */}
                      {ticket.status === 'Resolved' && ticket.resolved_at && (
                        <div className="relative pl-6">
                          <div className="relative flex items-start gap-4">
                            <div className="w-3 h-3 rounded-full bg-green-500 border-3 border-white mt-1.5 flex-shrink-0 relative z-10" />
                            <div className="flex-1">
                              <p className="text-xs text-navy-500 uppercase tracking-wide mb-1">Resolved</p>
                              <p className="font-medium text-green-700">{formatDate(ticket.resolved_at)}</p>
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Current Status Indicator */}
                      <div className="relative pl-6 pt-4">
                        <div className="relative flex items-start gap-4">
                          <div className={`
                            w-3 h-3 rounded-full border-3 border-white mt-1.5 flex-shrink-0 relative z-10
                            ${getStatusConfig(ticket.status).bg.replace('bg-', 'bg-')}
                          `} />
                          <div className="flex-1">
                            <p className="text-xs text-navy-500 uppercase tracking-wide mb-1">Current Status</p>
                            <StatusBadge status={ticket.status} size="md" />
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Additional Information */}
                <div className="pt-6 border-t border-gray-100">
                  <h3 className="font-semibold text-navy-900 mb-4 flex items-center gap-2">
                    <Shield className="w-5 h-5 text-saffron-500" aria-hidden="true" />
                    Additional Information
                  </h3>
                  <div className="grid sm:grid-cols-3 gap-4 text-sm">
                    <div className="p-4 bg-gray-50 rounded-xl">
                      <p className="text-navy-500 mb-1">Assignment Source</p>
                      <p className="text-navy-900 font-medium">{ticket.department_assignment_source}</p>
                    </div>
                    <div className="p-4 bg-gray-50 rounded-xl">
                      <p className="text-navy-500 mb-1">Triage Status</p>
                      <p className="text-navy-900 font-medium">{ticket.triage_status}</p>
                    </div>
                    <div className="p-4 bg-gray-50 rounded-xl">
                      <p className="text-navy-500 mb-1">Escalation</p>
                      <div className="flex items-center gap-2">
                        <p className="text-navy-900 font-medium">Level {ticket.escalation_level}</p>
                        <OfficerBadge level={ticket.escalation_level} size="sm" />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Duplicate Warning */}
            {ticket.is_duplicate && ticket.duplicate_of && (
              <DuplicateWarning is_duplicate={ticket.is_duplicate} duplicate_of={ticket.duplicate_of} />
            )}

            {/* Note about backend compatibility */}
            <div className="bg-gray-50 border border-gray-200 rounded-xl p-4">
              <p className="text-xs text-gray-600 text-center">
                <strong className="text-gray-900">Note:</strong> In live API mode, <code className="bg-white px-1.5 py-0.5 rounded text-saffron-700 font-mono">selected_language</code> and <code className="bg-white px-1.5 py-0.5 rounded text-saffron-700 font-mono">input_mode</code> are sent with submissions, but the current backend version stores default values (English/text). Mock mode fully persists these fields.
              </p>
            </div>
          </div>
        )}

        {!ticket && searched && !error && !loading && (
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-12 text-center animate-fade-in">
            <FileText className="w-16 h-16 text-gray-300 mx-auto mb-4" aria-hidden="true" />
            <h3 className="text-lg font-semibold text-navy-900 mb-2">No Ticket Found</h3>
            <p className="text-gray-600 mb-6">The ticket ID you entered doesn't exist. Please check and try again.</p>
            <button
              onClick={handleClear}
              className="px-6 py-2.5 bg-saffron-500 text-white font-semibold rounded-xl hover:bg-saffron-600 transition-colors"
            >
              Search Again
            </button>
          </div>
        )}
      </div>
    </div>
  );
}