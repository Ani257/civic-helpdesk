import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, Loader2, AlertCircle, CheckCircle, Clock, CheckCircle2, FileText, MapPin, Building2, User } from 'lucide-react';
import api from '../api';

const STATUS_CONFIG = {
  'Open': { icon: Clock, color: 'bg-yellow-100 text-yellow-800', label: 'Open' },
  'In Progress': { icon: Loader2, color: 'bg-blue-100 text-blue-800', label: 'In Progress' },
  'Resolved': { icon: CheckCircle2, color: 'bg-green-100 text-green-800', label: 'Resolved' },
};

export default function CitizenLookup() {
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

  if (!searched && !ticketId) {
    return (
      <div className="text-center py-12">
        <div className="max-w-md mx-auto">
          <FileText className="w-16 h-16 text-gray-300 mx-auto mb-4" aria-hidden="true" />
          <h1 className="text-2xl font-bold text-gray-900 mb-2">Track Your Complaint</h1>
          <p className="text-gray-600 mb-6">Enter your ticket ID to check the status of your complaint</p>
          <form onSubmit={handleSearch} className="flex gap-2">
            <input
              type="text"
              value={ticketId}
              onChange={(e) => setTicketId(e.target.value)}
              placeholder="Enter Ticket ID (e.g., CIV-2024-0001)"
              className="flex-1 px-4 py-3 border border-gray-300 rounded-lg text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              autoFocus
            />
            <button
              type="submit"
              className="px-6 py-3 bg-blue-600 text-white font-medium rounded-lg hover:bg-blue-700 transition flex items-center gap-2"
            >
              <Search className="w-5 h-5" aria-hidden="true" />
              Track
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Track Complaint</h1>
          <p className="text-gray-600">Enter a ticket ID to view status and details</p>
        </div>
        <button
          onClick={handleClear}
          className="px-4 py-2 text-gray-600 hover:text-gray-900 font-medium flex items-center gap-1"
        >
          <Search className="w-4 h-4" aria-hidden="true" />
          New Search
        </button>
      </div>

      <form onSubmit={handleSearch} className="flex gap-2">
        <input
          type="text"
          value={ticketId}
          onChange={(e) => setTicketId(e.target.value)}
          placeholder="Enter Ticket ID (e.g., CIV-2024-0001)"
          className="flex-1 px-4 py-3 border border-gray-300 rounded-lg text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
        />
        <button
          type="submit"
          disabled={loading}
          className="px-6 py-3 bg-blue-600 text-white font-medium rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition flex items-center gap-2"
        >
          {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Search className="w-5 h-5" />}
          {loading ? 'Searching...' : 'Track'}
        </button>
      </form>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 flex items-start gap-3" role="alert">
          <AlertCircle className="w-5 h-5 text-red-600 mt-0.5 flex-shrink-0" aria-hidden="true" />
          <p className="text-red-800">{error}</p>
        </div>
      )}

      {ticket && (
        <div className="space-y-6">
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
            <div className="bg-gray-50 px-6 py-4 border-b border-gray-200">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                  <p className="text-sm text-gray-500">Ticket ID</p>
                  <p className="font-mono text-lg font-semibold text-gray-900">{ticket.ticket_id}</p>
                </div>
                <div className="flex items-center gap-2">
                  {STATUS_CONFIG[ticket.status] && (() => {
                    const Icon = STATUS_CONFIG[ticket.status].icon;
                    return (
                      <span className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium ${STATUS_CONFIG[ticket.status].color}`}>
                        <Icon className="w-4 h-4 mr-1" aria-hidden="true" />
                        {STATUS_CONFIG[ticket.status].label}
                      </span>
                    );
                  })()}
                </div>
              </div>
            </div>

            <div className="p-6 space-y-6">
              <div className="grid md:grid-cols-2 gap-6">
                <div>
                  <h3 className="font-medium text-gray-900 mb-3 flex items-center gap-2">
                    <FileText className="w-5 h-5 text-gray-400" aria-hidden="true" />
                    Complaint Details
                  </h3>
                  <div className="space-y-3 text-sm">
                    <div>
                      <p className="text-gray-500">Description</p>
                      <p className="text-gray-900 whitespace-pre-wrap">{ticket.original_text}</p>
                    </div>
                    <div>
                      <p className="text-gray-500">Location</p>
                      <p className="text-gray-900 flex items-center gap-1">
                        <MapPin className="w-4 h-4 text-gray-400" aria-hidden="true" />
                        {ticket.location_area}
                      </p>
                    </div>
                    <div>
                      <p className="text-gray-500">Department</p>
                      <p className="text-gray-900 flex items-center gap-1">
                        <Building2 className="w-4 h-4 text-gray-400" aria-hidden="true" />
                        {ticket.department} ({ticket.citizen_selected_department})
                      </p>
                    </div>
                  </div>
                </div>

                <div>
                  <h3 className="font-medium text-gray-900 mb-3 flex items-center gap-2">
                    <User className="w-5 h-5 text-gray-400" aria-hidden="true" />
                    Status Timeline
                  </h3>
                  <div className="space-y-3 text-sm">
                    <div className="flex items-center gap-3">
                      <div className="flex-1 border-l-2 border-gray-200 pl-4 py-2 relative">
                        <div className="absolute left-[-6px] top-2 w-3 h-3 rounded-full bg-gray-300 border-2 border-white" />
                        <p className="text-gray-500">Submitted</p>
                        <p className="font-medium text-gray-900">{formatDate(ticket.created_at)}</p>
                      </div>
                    </div>
                    {ticket.updated_at !== ticket.created_at && (
                      <div className="flex items-center gap-3">
                        <div className="flex-1 border-l-2 border-blue-200 pl-4 py-2 relative">
                          <div className="absolute left-[-6px] top-2 w-3 h-3 rounded-full bg-blue-500 border-2 border-white" />
                          <p className="text-gray-500">Last Updated</p>
                          <p className="font-medium text-gray-900">{formatDate(ticket.updated_at)}</p>
                        </div>
                      </div>
                    )}
                    {ticket.status === 'Resolved' && ticket.resolved_at && (
                      <div className="flex items-center gap-3">
                        <div className="flex-1 border-l-2 border-green-200 pl-4 py-2 relative">
                          <div className="absolute left-[-6px] top-2 w-3 h-3 rounded-full bg-green-500 border-2 border-white" />
                          <p className="text-gray-500">Resolved</p>
                          <p className="font-medium text-gray-900">{formatDate(ticket.resolved_at)}</p>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-gray-200">
                <h3 className="font-medium text-gray-900 mb-3">Additional Information</h3>
                <div className="grid md:grid-cols-3 gap-4 text-sm">
                  <div>
                    <p className="text-gray-500">Assignment Source</p>
                    <p className="text-gray-900">{ticket.department_assignment_source}</p>
                  </div>
                  <div>
                    <p className="text-gray-500">Triage Status</p>
                    <p className="text-gray-900">{ticket.triage_status}</p>
                  </div>
                  <div>
                    <p className="text-gray-500">Escalation Level</p>
                    <p className="text-gray-900">{ticket.escalation_level}</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {!ticket && searched && !error && !loading && (
        <div className="text-center py-12">
          <FileText className="w-16 h-16 text-gray-300 mx-auto mb-4" aria-hidden="true" />
          <p className="text-gray-600">No ticket found. Try a different ID.</p>
        </div>
      )}
    </div>
  );
}