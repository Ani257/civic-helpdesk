import { useState, useEffect, Fragment } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Lock, Loader2, AlertCircle, Shield, Eye, EyeOff, Search, Filter, ChevronDown, Clock, CheckCircle2, FileText, MapPin, Building2, User, RefreshCw, LogOut, Globe, Mic, ChevronLeft, ChevronRight, Zap, AlertTriangle, TrendingUp, BarChart2, ExternalLink, Calendar, ChevronUp } from 'lucide-react';
import api from '../api';
import StatusBadge from '../components/StatusBadge';
import Sidebar from '../components/Sidebar';
import { AISummaryCard } from '../components/AISummaryCard';
import { UrgencyBadge } from '../components/UrgencyBadge';
import { SLABadge } from '../components/SLABadge';
import { OfficerBadge } from '../components/OfficerBadge';
import { DuplicateWarning } from '../components/DuplicateWarning';
import ComplaintCard from '../components/ComplaintCard';
import { useIsBelowMd, useIsBelowLg } from '../hooks/useMediaQuery';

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

const getStatusConfig = (status) => {
  const configs = {
    Open: { color: 'bg-yellow-100 text-yellow-800', border: 'border-yellow-300', bg: 'bg-yellow-50' },
    'In Progress': { color: 'bg-blue-100 text-blue-800', border: 'border-blue-300', bg: 'bg-blue-50' },
    Resolved: { color: 'bg-green-100 text-green-800', border: 'border-green-300', bg: 'bg-green-50' },
  };
  return configs[status] || { color: 'bg-gray-100 text-gray-800', border: 'border-gray-300', bg: 'bg-gray-50' };
};

const getWorkloadConfig = (loadStatus) => {
  const configs = {
    Normal: { color: 'bg-green-100 text-green-700', bar: 'bg-green-500' },
    High: { color: 'bg-orange-100 text-orange-700', bar: 'bg-orange-500' },
    Overloaded: { color: 'bg-red-100 text-red-700', bar: 'bg-red-500' },
    Unavailable: { color: 'bg-gray-100 text-gray-600', bar: 'bg-gray-300' },
  };
  return configs[loadStatus] || { color: 'bg-gray-100 text-gray-600', bar: 'bg-gray-300' };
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

export default function AdminDashboard() {
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [isLoggedIn, setIsLoggedIn] = useState(() => !!sessionStorage.getItem('adminPasscode'));
  const [adminPasscode, setAdminPasscode] = useState(() => sessionStorage.getItem('adminPasscode') || '');
  const [showPasscode, setShowPasscode] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);
  const [complaints, setComplaints] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [departmentsLoading, setDepartmentsLoading] = useState(false);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [updating, setUpdating] = useState(null);
  const [escalating, setEscalating] = useState(null);
  const [runningEscalations, setRunningEscalations] = useState(false);
  const [expandedRow, setExpandedRow] = useState(null);
  const isMobile = useIsBelowMd();
  const isTablet = useIsBelowLg();

  const fetchComplaints = async () => {
    if (!adminPasscode) return;
    setLoading(true);
    setError('');
    try {
      const data = await api.getAdminComplaints(adminPasscode);
      setComplaints(data);
    } catch (err) {
      if (err.status === 401) {
        logout();
        navigate('/admin');
      } else {
        setError(err.message || 'Failed to load complaints');
      }
    } finally {
      setLoading(false);
    }
  };

  const fetchDepartments = async () => {
    setDepartmentsLoading(true);
    try {
      const data = await api.getDepartments();
      setDepartments(data);
    } catch (err) {
      console.error('Failed to load departments:', err);
    } finally {
      setDepartmentsLoading(false);
    }
  };

  // Initial load for already authenticated sessions (e.g., page refresh)
  useEffect(() => {
    if (isLoggedIn && adminPasscode) {
      fetchComplaints();
      fetchDepartments();
    } else {
      setLoading(false);
    }
  }, []);

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoginError('');
    setLoginLoading(true);

    try {
      await api.adminLogin(adminPasscode);
      sessionStorage.setItem('adminPasscode', adminPasscode);
      setIsLoggedIn(true);
      await fetchComplaints();
      await fetchDepartments();
    } catch (err) {
      setLoginError(err.message || 'Invalid passcode');
    } finally {
      setLoginLoading(false);
    }
  };

  const logout = () => {
    sessionStorage.removeItem('adminPasscode');
    setAdminPasscode('');
    setIsLoggedIn(false);
    setComplaints([]);
    setDepartments([]);
    setExpandedRow(null);
  };

  const handleStatusChange = async (ticketId, newStatus) => {
    setUpdating(ticketId);
    try {
      const response = await api.updateComplaintStatus(ticketId, newStatus, adminPasscode);
      setComplaints(prev =>
        prev.map(c => c.ticket_id === ticketId ? response.ticket : c)
      );
    } catch (err) {
      setError(err.message || 'Failed to update status');
    } finally {
      setUpdating(null);
    }
  };

  const handleEscalate = async (ticketId) => {
    setEscalating(ticketId);
    try {
      const response = await api.escalateComplaint(ticketId, adminPasscode);
      setComplaints(prev =>
        prev.map(c => c.ticket_id === ticketId ? response.ticket : c)
      );
    } catch (err) {
      if (err.status === 409) {
        setError('Ticket was modified by another action. Please refresh and try again.');
      } else {
        setError(err.message || 'Failed to escalate complaint');
      }
    } finally {
      setEscalating(null);
    }
  };

  const handleRunEscalations = async () => {
    setRunningEscalations(true);
    setError('');
    try {
      const response = await api.runEscalations(adminPasscode);
      setError(`Auto-escalation complete: ${response.escalated_count} of ${response.checked} overdue complaints escalated.`);
      await fetchComplaints();
    } catch (err) {
      setError(err.message || 'Failed to run automatic escalations');
    } finally {
      setRunningEscalations(false);
    }
  };

  const getStatusCounts = () => {
    const counts = { Open: 0, 'In Progress': 0, Resolved: 0 };
    complaints.forEach(c => {
      if (counts[c.status] !== undefined) counts[c.status]++;
    });
    return counts;
  };

  const counts = getStatusCounts();

  // Login Page
  if (!isLoggedIn) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center py-12 px-4">
        <div className="w-full max-w-md">
          <div className="text-center mb-10">
            <div className="inline-flex items-center justify-center w-20 h-20 rounded-2xl bg-navy-100 mb-6">
              <Shield className="w-10 h-10 text-navy-700" aria-hidden="true" />
            </div>
            <h1 className="text-3xl font-bold text-navy-900 mb-2">Admin Portal</h1>
            <p className="text-navy-600">Enter the admin passcode to access the dashboard</p>
          </div>

          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8">
            {loginError && (
              <div className="mb-6 bg-red-50 border border-red-200 rounded-xl p-4 flex items-start gap-3 animate-fade-in" role="alert">
                <AlertCircle className="w-5 h-5 text-red-600 mt-0.5 flex-shrink-0" aria-hidden="true" />
                <p className="text-red-800">{loginError}</p>
              </div>
            )}

            <form onSubmit={handleLogin} className="space-y-6">
              <div>
                <label htmlFor="passcode" className="block text-sm font-medium text-navy-700 mb-2">
                  Admin Passcode <span className="text-red-500" aria-hidden="true">*</span>
                </label>
                <div className="relative">
                  <input
                    type={showPasscode ? 'text' : 'password'}
                    id="passcode"
                    name="passcode"
                    required
                    value={adminPasscode}
                    onChange={(e) => {
                      setAdminPasscode(e.target.value);
                      if (loginError) setLoginError('');
                    }}
                    placeholder="Enter admin passcode"
                    className="w-full pl-10 pr-12 py-3.5 border-2 border-gray-200 rounded-xl text-navy-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-saffron-500 focus:border-transparent transition-colors"
                    autoFocus
                    autoComplete="off"
                  />
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" aria-hidden="true" />
                  <button
                    type="button"
                    onClick={() => setShowPasscode(!showPasscode)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                    aria-label={showPasscode ? 'Hide passcode' : 'Show passcode'}
                  >
                    {showPasscode ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loginLoading}
                className="w-full py-4 bg-saffron-500 text-white font-semibold rounded-xl hover:bg-saffron-600 focus:outline-none focus:ring-2 focus:ring-saffron-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2"
              >
                {loginLoading ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
                    Signing in...
                  </>
                ) : (
                  <>
                    <Lock className="w-5 h-5" aria-hidden="true" />
                    Sign In
                  </>
                )}
              </button>
            </form>

            <div className="mt-8 p-4 bg-gray-50 rounded-xl">
              <p className="text-xs text-gray-600 text-center">
                <strong className="text-gray-900">Demo:</strong> Use passcode <code className="bg-white px-2 py-1 rounded text-saffron-700 font-mono">admin123</code> in mock mode
              </p>
            </div>
          </div>

          <p className="text-center text-sm text-gray-500 mt-6">
            <a href="/" className="text-saffron-500 hover:text-saffron-600 font-medium transition-colors">
              ← Back to Citizen Portal
            </a>
          </p>
        </div>
      </div>
    );
  }

  // Logged in - Dashboard with Sidebar
  const filteredComplaints = complaints.filter(c => {
    const matchesSearch = !search ||
      c.ticket_id.toLowerCase().includes(search.toLowerCase()) ||
      c.original_text.toLowerCase().includes(search.toLowerCase()) ||
      c.location_area.toLowerCase().includes(search.toLowerCase());
    const matchesStatus = statusFilter === 'all' || c.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="min-h-screen bg-gray-50">
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggle={() => setSidebarCollapsed(!sidebarCollapsed)}
        isLoggedIn={isLoggedIn}
        onLogout={logout}
      />

      <main className="transition-all duration-300 ease-in-out lg:ml-64">
        {/* Top Bar */}
        <header className="bg-white border-b border-gray-100 sticky top-0 z-30">
          <div className="max-w-full px-4 sm:px-6 py-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <h1 className="text-2xl font-bold text-navy-900">Admin Dashboard</h1>
                <p className="text-navy-600 mt-1">Manage and update complaint statuses</p>
              </div>
              <div className="flex items-center gap-3">
                <button
                  onClick={fetchComplaints}
                  disabled={loading}
                  className="px-4 py-2 text-navy-600 hover:text-navy-900 font-medium flex items-center gap-1 hover:bg-navy-50 rounded-lg transition-colors"
                >
                  <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
                  Refresh
                </button>
              </div>
            </div>
          </div>
        </header>

        <div className="p-4 sm:p-6">
          {error && (
            <div className="mb-6 bg-red-50 border border-red-200 rounded-xl p-4 flex items-start gap-3 animate-fade-in" role="alert">
              <AlertCircle className="w-5 h-5 text-red-600 mt-0.5 flex-shrink-0" aria-hidden="true" />
              <p className="text-red-800">{error}</p>
            </div>
          )}

          {/* Department Workload Overview */}
          <div className="mb-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-4">
              <h2 className="text-lg font-semibold text-navy-900 flex items-center gap-2">
                <BarChart2 className="w-5 h-5 text-saffron-500" aria-hidden="true" />
                Department Workload
              </h2>
              <button
                onClick={fetchDepartments}
                disabled={departmentsLoading}
                className="px-3 py-1.5 text-xs text-navy-600 hover:text-navy-900 font-medium flex items-center gap-1 hover:bg-navy-50 rounded-lg transition-colors self-start sm:self-auto"
              >
                <RefreshCw className={`w-3 h-3 ${departmentsLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
                Refresh
              </button>
            </div>
            {departments.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {departments.map(dept => {
                  const capacity = dept.max_capacity || 0;
                  const active = dept.active_tickets || 0;
                  const hasValidCapacity = capacity > 0;
                  const percentage = hasValidCapacity ? Math.round((active / capacity) * 100) : null;
                  const loadStatus = dept.load_status || (hasValidCapacity ? (percentage >= 100 ? 'Overloaded' : percentage >= 70 ? 'High' : 'Normal') : 'Unavailable');
                  const workloadConfig = getWorkloadConfig(loadStatus);
                  const percentageDisplay = hasValidCapacity ? `${percentage}% (${active}/${capacity})` : 'Unavailable';

                  return (
                    <div key={dept.dept_code} className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5">
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-3">
                        <div>
                          <p className="font-semibold text-navy-900 text-lg">{dept.dept_code}</p>
                          <p className="text-sm text-navy-600">{dept.name}</p>
                        </div>
                        <span className={`text-xs font-medium px-2 py-1 rounded ${workloadConfig.color} whitespace-nowrap`}>
                          {loadStatus}
                        </span>
                      </div>
                      <div className="space-y-2 text-sm">
                        <div className="flex justify-between text-navy-600">
                          <span>Active Tickets</span>
                          <span className="font-medium text-navy-900">{active}</span>
                        </div>
                        {hasValidCapacity && (
                          <div className="flex justify-between text-navy-600">
                            <span>Capacity</span>
                            <span className="font-medium text-navy-900">{capacity}</span>
                          </div>
                        )}
                        <div className="flex justify-between text-navy-600">
                          <span>Avg Resolution</span>
                          <span className="font-medium text-navy-900">{dept.avg_resolution_hours?.toFixed(1) || '—'} hrs</span>
                        </div>
                        <div className="flex justify-between text-navy-600">
                          <span>Workload</span>
                          <span className="font-medium text-navy-900">{percentageDisplay}</span>
                        </div>
                        {hasValidCapacity && (
                          <div className="w-full h-2 bg-gray-200 rounded-full overflow-hidden mt-2">
                            <div
                              className={`h-full transition-all ${workloadConfig.bar}`}
                              style={{ width: `${Math.min(percentage, 100)}%` }}
                            />
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8 text-center">
                {departmentsLoading ? (
                  <div className="flex flex-col items-center gap-2">
                    <Loader2 className="w-8 h-8 animate-spin text-saffron-500" aria-hidden="true" />
                    <p className="text-navy-600">Loading department data...</p>
                  </div>
                ) : (
                  <>
                    <BarChart2 className="w-12 h-12 text-gray-300 mx-auto mb-3" aria-hidden="true" />
                    <p className="text-navy-600">No department data available</p>
                    <button
                      onClick={fetchDepartments}
                      className="mt-4 px-4 py-2 text-sm bg-saffron-500 text-white font-semibold rounded-xl hover:bg-saffron-600 transition-colors"
                    >
                      Load Departments
                    </button>
                  </>
                )}
              </div>
            )}
          </div>

          {/* Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-yellow-100 flex items-center justify-center flex-shrink-0">
                  <Clock className="w-6 h-6 text-yellow-600" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p className="text-3xl font-bold text-navy-900">{counts.Open}</p>
                  <p className="text-sm text-navy-500">Open</p>
                </div>
              </div>
            </div>
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-blue-100 flex items-center justify-center flex-shrink-0">
                  <Loader2 className="w-6 h-6 text-blue-600" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p className="text-3xl font-bold text-navy-900">{counts['In Progress']}</p>
                  <p className="text-sm text-navy-500">In Progress</p>
                </div>
              </div>
            </div>
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-green-100 flex items-center justify-center flex-shrink-0">
                  <CheckCircle2 className="w-6 h-6 text-green-600" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p className="text-3xl font-bold text-navy-900">{counts.Resolved}</p>
                  <p className="text-sm text-navy-500">Resolved</p>
                </div>
              </div>
            </div>
          </div>

          {/* Search & Filter */}
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5 mb-6">
            <div className="flex flex-col sm:flex-row gap-4">
              <div className="relative flex-1 min-w-0">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" aria-hidden="true" />
                <input
                  type="text"
                  placeholder="Search by ticket ID, description, or location..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full pl-12 pr-4 py-3.5 border-2 border-gray-200 rounded-xl text-navy-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-saffron-500 focus:border-transparent transition-colors"
                />
              </div>
              <div className="relative flex-shrink-0">
                <Filter className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" aria-hidden="true" />
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="w-full sm:w-48 pl-12 pr-12 py-3.5 border-2 border-gray-200 rounded-xl text-navy-900 focus:outline-none focus:ring-2 focus:ring-saffron-500 focus:border-transparent appearance-none bg-white"
                >
                  <option value="all">All Statuses</option>
                  <option value="Open">Open</option>
                  <option value="In Progress">In Progress</option>
                  <option value="Resolved">Resolved</option>
                </select>
                <ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" aria-hidden="true" />
              </div>
            </div>
          </div>

          {/* Auto Escalation Control */}
          <div className="mb-6 bg-white rounded-2xl shadow-sm border border-gray-100 p-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div className="flex items-center gap-3">
                <Zap className="w-6 h-6 text-red-500 flex-shrink-0" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="font-medium text-navy-900">Automatic SLA Escalation</p>
                  <p className="text-sm text-navy-500">Manually trigger SLA-based escalation check for overdue complaints</p>
                </div>
              </div>
              <button
                onClick={handleRunEscalations}
                disabled={runningEscalations || loading}
                className="px-4 py-2 bg-red-500 text-white font-semibold rounded-xl hover:bg-red-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center gap-2 whitespace-nowrap self-start sm:self-auto"
              >
                {runningEscalations ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    Running...
                  </>
                ) : (
                  <>
                    <Zap className="w-4 h-4" aria-hidden="true" />
                    Run Escalations Now
                  </>
                )}
              </button>
            </div>
          </div>

          {error && (
            <div className="mb-6 bg-red-50 border border-red-200 rounded-xl p-4 flex items-start gap-3 animate-fade-in" role="alert">
              <AlertCircle className="w-5 h-5 text-red-600 mt-0.5 flex-shrink-0" aria-hidden="true" />
              <p className="text-red-800">{error}</p>
            </div>
          )}

          {/* Complaints List */}
          {loading ? (
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 py-12">
              <div className="flex flex-col items-center gap-4">
                <Loader2 className="w-10 h-10 animate-spin text-saffron-500" aria-hidden="true" />
                <p className="text-navy-600">Loading complaints...</p>
              </div>
            </div>
          ) : filteredComplaints.length === 0 ? (
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 py-12 text-center">
              <FileText className="w-16 h-16 text-gray-300 mx-auto mb-4" aria-hidden="true" />
              <h3 className="text-lg font-semibold text-navy-900 mb-2">
                {search || statusFilter !== 'all' ? 'No complaints match your filters' : 'No complaints yet'}
              </h3>
              <p className="text-navy-600">
                {search || statusFilter !== 'all' ? 'Try adjusting your search or filter criteria.' : 'Complaints will appear here when citizens submit them.'}
              </p>
            </div>
          ) : isMobile ? (
            // Mobile: Card-based layout
            <div className="space-y-3" role="list" aria-label="Complaints">
              {filteredComplaints.map((complaint) => (
                <ComplaintCard
                  key={complaint.ticket_id}
                  complaint={complaint}
                  isExpanded={expandedRow === complaint.ticket_id}
                  onToggleExpand={() => setExpandedRow(expandedRow === complaint.ticket_id ? null : complaint.ticket_id)}
                  onStatusChange={handleStatusChange}
                  onEscalate={handleEscalate}
                  updating={updating}
                  escalating={escalating}
                />
              ))}
              <div className="px-4 py-4 text-center text-sm text-navy-500">
                Showing <strong>{filteredComplaints.length}</strong> of <strong>{complaints.length}</strong> complaints
              </div>
            </div>
          ) : isTablet ? (
            // Tablet: Enhanced card layout with more info visible
            <div className="space-y-3" role="list" aria-label="Complaints">
              {filteredComplaints.map((complaint) => (
                <TabletComplaintCard
                  key={complaint.ticket_id}
                  complaint={complaint}
                  isExpanded={expandedRow === complaint.ticket_id}
                  onToggleExpand={() => setExpandedRow(expandedRow === complaint.ticket_id ? null : complaint.ticket_id)}
                  onStatusChange={handleStatusChange}
                  onEscalate={handleEscalate}
                  updating={updating}
                  escalating={escalating}
                />
              ))}
              <div className="px-4 py-4 text-center text-sm text-navy-500">
                Showing <strong>{filteredComplaints.length}</strong> of <strong>{complaints.length}</strong> complaints
              </div>
            </div>
          ) : (
            // Desktop: Clean table layout with proper column management
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[800px]" role="table">
                  <thead className="bg-navy-50 border-b border-gray-100">
                    <tr>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-navy-500 uppercase tracking-wider whitespace-nowrap">Ticket ID</th>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-navy-500 uppercase tracking-wider">Description</th>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-navy-500 uppercase tracking-wider hidden md:table-cell">Location</th>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-navy-500 uppercase tracking-wider hidden lg:table-cell">Dept</th>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-navy-500 uppercase tracking-wider hidden md:table-cell">Category</th>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-navy-500 uppercase tracking-wider hidden lg:table-cell whitespace-nowrap">Urgency</th>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-navy-500 uppercase tracking-wider hidden lg:table-cell whitespace-nowrap">SLA</th>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-navy-500 uppercase tracking-wider hidden xl:table-cell whitespace-nowrap">Escalation</th>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-navy-500 uppercase tracking-wider whitespace-nowrap">Status</th>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-navy-500 uppercase tracking-wider hidden md:table-cell whitespace-nowrap">Submitted</th>
                      <th className="px-4 py-3 text-right text-xs font-semibold text-navy-500 uppercase tracking-wider whitespace-nowrap">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {filteredComplaints.map((complaint) => {
                      const isExpanded = expandedRow === complaint.ticket_id;
                      return (
                        <Fragment key={complaint.ticket_id}>
                          <tr
                            className={`hover:bg-gray-50 transition-colors ${isExpanded ? 'bg-saffron-50/50' : ''}`}
                            onClick={() => setExpandedRow(isExpanded ? null : complaint.ticket_id)}
                          >
                            <td className="px-4 py-3 whitespace-nowrap">
                              <code className="font-mono text-sm text-navy-900">{complaint.ticket_id}</code>
                            </td>
                            <td className="px-4 py-3 max-w-[300px]">
                              <p className="text-sm text-navy-900 truncate block" title={complaint.original_text}>
                                {complaint.original_text}
                              </p>
                            </td>
                            <td className="px-4 py-3 hidden md:table-cell max-w-[150px]">
                              <p className="text-sm text-navy-600 flex items-center gap-1 truncate">
                                <MapPin className="w-3.5 h-3.5 text-gray-400 flex-shrink-0" aria-hidden="true" />
                                {complaint.location_area}
                              </p>
                            </td>
                            <td className="px-4 py-3 hidden lg:table-cell whitespace-nowrap">
                              <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-700">
                                {complaint.department}
                              </span>
                            </td>
                            <td className="px-4 py-3 hidden md:table-cell whitespace-nowrap">
                              {complaint.category && (
                                <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-purple-100 text-purple-700">
                                  {complaint.category}
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-3 hidden lg:table-cell whitespace-nowrap">
                              {complaint.urgency_code && <UrgencyBadge code={complaint.urgency_code} size="sm" />}
                            </td>
                            <td className="px-4 py-3 hidden lg:table-cell whitespace-nowrap">
                              {complaint.sla_hours && (
                                <SLABadge sla_hours={complaint.sla_hours} sla_deadline={complaint.sla_deadline} status={complaint.status} />
                              )}
                            </td>
                            <td className="px-4 py-3 hidden xl:table-cell whitespace-nowrap">
                              {(complaint.escalation_level || 1) > 1 && (
                                <OfficerBadge level={complaint.escalation_level} size="sm" />
                              )}
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap">
                              <StatusBadge status={complaint.status} size="md" />
                            </td>
                            <td className="px-4 py-3 hidden md:table-cell whitespace-nowrap text-sm text-navy-500">
                              {formatDate(complaint.created_at)}
                            </td>
                            <td className="px-4 py-3 text-right whitespace-nowrap">
                              <select
                                value={complaint.status}
                                onChange={(e) => {
                                  e.stopPropagation();
                                  handleStatusChange(complaint.ticket_id, e.target.value);
                                }}
                                disabled={updating === complaint.ticket_id}
                                className="text-sm border-2 border-gray-200 rounded-xl px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-saffron-500 focus:border-transparent cursor-pointer appearance-none"
                              >
                                {STATUS_OPTIONS.map(status => (
                                  <option key={status} value={status}>{status}</option>
                                ))}
                              </select>
                            </td>
                          </tr>

                          {/* Expanded Row */}
                          {isExpanded && (
                            <tr className="bg-saffron-50/30">
                              <td colSpan={11} className="px-4 py-0">
                                <div className="p-4 border-t border-saffron-200">
                                  {/* Duplicate Warning */}
                                  {complaint.is_duplicate && complaint.duplicate_of && (
                                    <DuplicateWarning is_duplicate={complaint.is_duplicate} duplicate_of={complaint.duplicate_of} />
                                  )}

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
                                            <Mic className="w-3 h-3" aria-hidden="true" />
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
                                          <AlertTriangle className="w-5 h-5 text-red-500" aria-hidden="true" />
                                          <div>
                                            <p className="font-medium text-red-800">Manual Escalation Available</p>
                                            <p className="text-sm text-red-600">
                                              Current level: <strong>Level {complaint.escalation_level || 1}</strong> ({complaint.assigned_officer_role || 'Junior Engineer (JE)'}).
                                              Can escalate to <strong>Level {(complaint.escalation_level || 1) + 1}</strong>.
                                            </p>
                                          </div>
                                        </div>
                                        <button
                                          onClick={() => handleEscalate(complaint.ticket_id)}
                                          disabled={escalating === complaint.ticket_id || updating === complaint.ticket_id}
                                          className="px-4 py-2 bg-red-500 text-white font-semibold rounded-xl hover:bg-red-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center gap-2 whitespace-nowrap"
                                        >
                                          {escalating === complaint.ticket_id ? (
                                            <>
                                              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                                              Escalating...
                                            </>
                                          ) : (
                                            <>
                                              <ExternalLink className="w-4 h-4" aria-hidden="true" />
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
                                        <CheckCircle2 className="w-5 h-5 text-saffron-600 mt-0.5 flex-shrink-0" aria-hidden="true" />
                                        <div>
                                          <p className="text-xs text-navy-500 uppercase tracking-wide mb-1">Backend Acknowledgement</p>
                                          <p className="text-navy-900 font-kannada font-devanagari">{complaint.acknowledgement}</p>
                                        </div>
                                      </div>
                                    </div>
                                  )}
                                </div>
                              </td>
                            </tr>
                          )}
                        </Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <div className="px-4 py-4 border-t border-gray-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <p className="text-sm text-navy-500">
                  Showing <strong>{filteredComplaints.length}</strong> of <strong>{complaints.length}</strong> complaints
                </p>
                <button
                  onClick={fetchComplaints}
                  disabled={loading}
                  className="px-4 py-2 text-navy-600 hover:text-navy-900 font-medium flex items-center gap-1 hover:bg-navy-50 rounded-lg transition-colors self-start sm:self-auto"
                >
                  <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
                  Refresh
                </button>
              </div>
            </div>
          )}

          {/* Backend compatibility note */}
          <div className="mt-6 p-4 bg-gray-50 border border-gray-200 rounded-xl">
            <p className="text-xs text-gray-600 text-center">
              <strong className="text-gray-900">Note:</strong> In live API mode, <code className="bg-white px-1.5 py-0.5 rounded text-saffron-700 font-mono">selected_language</code> and <code className="bg-white px-1.5 py-0.5 rounded text-saffron-700 font-mono">input_mode</code> are sent with submissions, but the current backend version stores default values (English/text). Mock mode fully persists these fields.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}

// Tablet-specific complaint card component
function TabletComplaintCard({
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
        aria-controls={`tablet-complaint-details-${complaint.ticket_id}`}
      >
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
          {/* Left side: Ticket ID, Status, Description */}
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-3 mb-2">
              <code className="font-mono text-sm text-navy-900 bg-gray-50 px-2 py-1 rounded">{complaint.ticket_id}</code>
              <StatusBadge status={complaint.status} size="md" />
              {complaint.urgency_code && <UrgencyBadge code={complaint.urgency_code} size="sm" />}
              {complaint.sla_hours && <SLABadge sla_hours={complaint.sla_hours} sla_deadline={complaint.sla_deadline} status={complaint.status} />}
              {(complaint.escalation_level || 1) > 1 && <OfficerBadge level={complaint.escalation_level} size="sm" />}
            </div>

            {/* Description */}
            <p className="text-sm text-navy-900 line-clamp-3" title={complaint.original_text}>
              {complaint.original_text}
            </p>

            {/* Quick Info Row */}
            <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-navy-600">
              <span className="flex items-center gap-1">
                <MapPin className="w-3 h-3" aria-hidden="true" />
                {complaint.location_area}
              </span>
              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-700">
                {complaint.department}
              </span>
              {complaint.category && (
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-purple-100 text-purple-700">
                  {complaint.category}
                </span>
              )}
            </div>

            {/* Submitted Date */}
            <div className="mt-2 flex items-center gap-1 text-xs text-navy-500">
              <Calendar className="w-3 h-3" aria-hidden="true" />
              Submitted: {formatDate(complaint.created_at)}
            </div>
          </div>

          {/* Expand/Collapse Icon */}
          <div className="flex items-center gap-2 text-gray-400 flex-shrink-0">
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
      </button>

      {/* Status Select - Always visible for quick access */}
      <div className="px-4 pb-4 border-t border-gray-100">
        <label htmlFor={`tablet-status-${complaint.ticket_id}`} className="sr-only">
          Update status for {complaint.ticket_id}
        </label>
        <select
          id={`tablet-status-${complaint.ticket_id}`}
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
        <div id={`tablet-complaint-details-${complaint.ticket_id}`} className="p-4 border-t border-saffron-200 bg-saffron-50/30 animate-slide-down overflow-hidden">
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
                    <Mic className="w-3 h-3" aria-hidden="true" />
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
                  <AlertTriangle className="w-5 h-5 text-red-500" aria-hidden="true" />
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
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      Escalating...
                    </>
                  ) : (
                    <>
                      <ExternalLink className="w-4 h-4" aria-hidden="true" />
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
                <CheckCircle2 className="w-5 h-5 text-saffron-600 mt-0.5 flex-shrink-0" aria-hidden="true" />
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