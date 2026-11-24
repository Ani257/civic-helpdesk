import { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Lock, Loader2, AlertCircle, Shield, Eye, EyeOff, Search, Filter, ChevronDown, Clock, CheckCircle2, Loader2 as LoaderIcon, FileText, MapPin, Building2, User, RefreshCw, LogOut } from 'lucide-react';
import api from '../api';
import StatusBadge from '../components/StatusBadge';
import Navbar from '../components/Navbar';

const STATUS_OPTIONS = ['Open', 'In Progress', 'Resolved'];

export default function AdminDashboard() {
  const navigate = useNavigate();
  const location = useLocation();
  const [isLoggedIn, setIsLoggedIn] = useState(() => !!sessionStorage.getItem('adminPasscode'));
  const [adminPasscode, setAdminPasscode] = useState(() => sessionStorage.getItem('adminPasscode') || '');
  const [showPasscode, setShowPasscode] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);
  const [complaints, setComplaints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [updating, setUpdating] = useState(null);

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

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoginError('');
    setLoginLoading(true);

    try {
      await api.adminLogin(adminPasscode);
      sessionStorage.setItem('adminPasscode', adminPasscode);
      setIsLoggedIn(true);
      await fetchComplaints();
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

  useEffect(() => {
    if (isLoggedIn && adminPasscode) {
      fetchComplaints();
    }
  }, [isLoggedIn, adminPasscode]);

  // If not logged in, show login form
  if (!isLoggedIn) {
    return (
      <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center py-12 px-4">
        <Navbar isAdmin={false} onLogout={() => {}} />
        <div className="w-full max-w-md">
          <div className="text-center mb-8">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-blue-100 mb-4">
              <Shield className="w-8 h-8 text-blue-600" aria-hidden="true" />
            </div>
            <h1 className="text-2xl font-bold text-gray-900">Admin Portal</h1>
            <p className="text-gray-600 mt-1">Enter the admin passcode to access the dashboard</p>
          </div>

          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
            {loginError && (
              <div className="mb-6 bg-red-50 border border-red-200 rounded-lg p-4 flex items-start gap-3" role="alert">
                <AlertCircle className="w-5 h-5 text-red-600 mt-0.5 flex-shrink-0" aria-hidden="true" />
                <p className="text-red-800">{loginError}</p>
              </div>
            )}

            <form onSubmit={handleLogin} className="space-y-5">
              <div>
                <label htmlFor="passcode" className="block text-sm font-medium text-gray-700 mb-2">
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
                    className="w-full px-4 py-3 pr-12 border border-gray-300 rounded-lg text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition"
                    autoFocus
                    autoComplete="off"
                  />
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
                className="w-full py-3 bg-blue-600 text-white font-medium rounded-lg hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed transition flex items-center justify-center gap-2"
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

            <div className="mt-6 p-4 bg-gray-50 rounded-lg">
              <p className="text-xs text-gray-600 text-center">
                <strong className="text-gray-900">Demo:</strong> Use passcode <code className="bg-white px-1.5 py-0.5 rounded text-blue-700 font-mono">admin123</code> in mock mode
              </p>
            </div>
          </div>

          <p className="text-center text-sm text-gray-500 mt-6">
            <a href="/" className="text-blue-600 hover:text-blue-700 font-medium">
              ← Back to Citizen Portal
            </a>
          </p>
        </div>
      </div>
    );
  }

  // Logged in - show dashboard
  const filteredComplaints = complaints.filter(c => {
    const matchesSearch = !search ||
      c.ticket_id.toLowerCase().includes(search.toLowerCase()) ||
      c.original_text.toLowerCase().includes(search.toLowerCase()) ||
      c.location_area.toLowerCase().includes(search.toLowerCase());
    const matchesStatus = statusFilter === 'all' || c.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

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

  const getStatusCounts = () => {
    const counts = { Open: 0, 'In Progress': 0, Resolved: 0 };
    complaints.forEach(c => {
      if (counts[c.status] !== undefined) counts[c.status]++;
    });
    return counts;
  };

  const counts = getStatusCounts();

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar isAdmin={true} onLogout={logout} />
      <main className="max-w-6xl mx-auto px-4 py-8">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Admin Dashboard</h1>
            <p className="text-gray-600">Manage and update complaint statuses</p>
          </div>
          <button
            onClick={fetchComplaints}
            disabled={loading}
            className="px-4 py-2 text-gray-600 hover:text-gray-900 font-medium flex items-center gap-1"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            Refresh
          </button>
        </div>

        {error && (
          <div className="mb-6 bg-red-50 border border-red-200 rounded-lg p-4 flex items-start gap-3" role="alert">
            <AlertCircle className="w-5 h-5 text-red-600 mt-0.5 flex-shrink-0" aria-hidden="true" />
            <p className="text-red-800">{error}</p>
          </div>
        )}

        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 mb-6">
          <div className="grid grid-cols-3 gap-4 mb-6">
            <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 text-center">
              <p className="text-2xl font-bold text-yellow-700">{counts.Open}</p>
              <p className="text-sm text-yellow-600">Open</p>
            </div>
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 text-center">
              <p className="text-2xl font-bold text-blue-700">{counts['In Progress']}</p>
              <p className="text-sm text-blue-600">In Progress</p>
            </div>
            <div className="bg-green-50 border border-green-200 rounded-lg p-4 text-center">
              <p className="text-2xl font-bold text-green-700">{counts.Resolved}</p>
              <p className="text-sm text-green-600">Resolved</p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" aria-hidden="true" />
              <input
                type="text"
                placeholder="Search by ticket ID, description, or location..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 border border-gray-300 rounded-lg text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
            <div className="relative">
              <Filter className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" aria-hidden="true" />
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="pl-10 pr-10 py-2.5 border border-gray-300 rounded-lg text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent appearance-none bg-white"
              >
                <option value="all">All Statuses</option>
                <option value="Open">Open</option>
                <option value="In Progress">In Progress</option>
                <option value="Resolved">Resolved</option>
              </select>
              <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" aria-hidden="true" />
            </div>
          </div>
        </div>

        {loading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="w-8 h-8 animate-spin text-blue-600" aria-hidden="true" />
          </div>
        ) : filteredComplaints.length === 0 ? (
          <div className="text-center py-12">
            <FileText className="w-16 h-16 text-gray-300 mx-auto mb-4" aria-hidden="true" />
            <p className="text-gray-600">{search || statusFilter !== 'all' ? 'No complaints match your filters' : 'No complaints yet'}</p>
          </div>
        ) : (
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full" role="table">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Ticket ID</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Description</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider hidden md:table-cell">Location</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider hidden lg:table-cell">Department</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Status</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider hidden md:table-cell">Submitted</th>
                    <th className="px-4 py-3 text-right text-xs font-semibold text-gray-500 uppercase tracking-wider">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {filteredComplaints.map((complaint) => (
                    <tr key={complaint.ticket_id} className="hover:bg-gray-50 transition">
                      <td className="px-4 py-3">
                        <code className="font-mono text-sm text-gray-900">{complaint.ticket_id}</code>
                      </td>
                      <td className="px-4 py-3 max-w-xs">
                        <p className="text-sm text-gray-900 truncate" title={complaint.original_text}>
                          {complaint.original_text}
                        </p>
                      </td>
                      <td className="px-4 py-3 hidden md:table-cell">
                        <p className="text-sm text-gray-600 flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-gray-400" aria-hidden="true" />
                          {complaint.location_area}
                        </p>
                      </td>
                      <td className="px-4 py-3 hidden lg:table-cell">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-700">
                          {complaint.department}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={complaint.status} />
                      </td>
                      <td className="px-4 py-3 hidden md:table-cell text-sm text-gray-500">
                        {formatDate(complaint.created_at)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <select
                          value={complaint.status}
                          onChange={(e) => handleStatusChange(complaint.ticket_id, e.target.value)}
                          disabled={updating === complaint.ticket_id}
                          className="text-sm border border-gray-300 rounded-lg px-3 py-1.5 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent cursor-pointer"
                        >
                          {STATUS_OPTIONS.map(status => (
                            <option key={status} value={status}>{status}</option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="px-4 py-3 border-t border-gray-200 text-sm text-gray-500 text-center">
              Showing {filteredComplaints.length} of {complaints.length} complaints
            </div>
          </div>
        )}
      </main>
    </div>
  );
}