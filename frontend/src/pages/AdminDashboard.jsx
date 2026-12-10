import { useState, useEffect, useCallback, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  ShieldCheck,
  Lock,
  Eye,
  EyeOff,
  Loader2,
  AlertCircle,
  LayoutDashboard,
  ListFilter,
  ArrowLeft,
  LogOut,
  RefreshCw,
  Zap,
  Download,
  Search,
  X,
  FileText,
  Clock,
  AlertOctagon,
  AlertTriangle,
  CopyCheck,
  ChevronLeft,
  ChevronRight,
  Menu,
  CheckCircle2,
  Eye as ViewIcon,
} from 'lucide-react';
import {
  adminLogin,
  getAdminStats,
  getAdminComplaints,
  getDepartments,
  updateComplaintStatus,
  runEscalationCheck,
  simulateSlaBreach,
  getStoredAdminPasscode,
  setStoredAdminPasscode,
  clearStoredAdminPasscode,
} from '../api';
import { downloadComplaintsCsv } from '../utils/csvExport';
import PriorityBadge from '../components/PriorityBadge';
import StatusBadge from '../components/StatusBadge';
import { formatLocalDateTime } from '../components/SLABadge';
import AdminAnalytics from '../components/admin/AdminAnalytics';
import TicketDetailModal from '../components/admin/TicketDetailModal';
import BreachConfirmModal from '../components/admin/BreachConfirmModal';

const PAGE_SIZE = 15;
const DEPARTMENTS_FILTER = ['BBMP', 'BESCOM', 'BWSSB', 'BTP', 'GENERAL'];
const URGENCY_FILTER = [
  { code: 'E', label: 'E · Critical' },
  { code: 'A1', label: 'A1 · High' },
  { code: 'A2', label: 'A2 · Medium' },
  { code: 'A3', label: 'A3 · Low' },
];
const STATUS_OPTIONS = ['Open', 'In Progress', 'Resolved'];

function PaginationControls({ page, totalPages, totalItems, onPageChange }) {
  if (totalItems === 0) return null;
  const start = (page - 1) * PAGE_SIZE + 1;
  const end = Math.min(page * PAGE_SIZE, totalItems);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 bg-slate-50/80 border-y border-slate-200/80 text-xs">
      <p className="text-slate-600 font-medium">
        Showing <strong className="text-slate-900">{start}–{end}</strong> of{' '}
        <strong className="text-slate-900">{totalItems}</strong> matching complaints
      </p>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => onPageChange(page - 1)}
          disabled={page <= 1}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 font-semibold hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        >
          <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
          Prev
        </button>
        <span className="px-3 py-1.5 font-mono font-bold text-slate-700">
          Page {page} / {totalPages}
        </span>
        <button
          type="button"
          onClick={() => onPageChange(page + 1)}
          disabled={page >= totalPages}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 font-semibold hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        >
          Next
          <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

export default function AdminDashboard() {
  const [isAuthenticated, setIsAuthenticated] = useState(() => Boolean(getStoredAdminPasscode()));
  const [passcodeInput, setPasscodeInput] = useState('');
  const [showPasscode, setShowPasscode] = useState(false);
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState('');

  const [activeTab, setActiveTab] = useState('overview'); // 'overview' | 'queue'
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  // Dashboard data
  const [stats, setStats] = useState(null);
  const [departments, setDepartments] = useState([]);
  const [complaints, setComplaints] = useState([]);
  const [dataLoading, setDataLoading] = useState(false);
  const [queueLoading, setQueueLoading] = useState(false);

  // Filters
  const [searchInput, setSearchInput] = useState('');
  const [filters, setFilters] = useState({
    q: '',
    department: '',
    urgency_code: '',
    status: '',
  });
  const [page, setPage] = useState(1);

  // Actions & Modals
  const [updatingId, setUpdatingId] = useState(null);
  const [runningSlaCheck, setRunningSlaCheck] = useState(false);
  const [breachTarget, setBreachTarget] = useState(null);
  const [breachLoading, setBreachLoading] = useState(false);
  const [selectedTicket, setSelectedTicket] = useState(null);
  const [toast, setToast] = useState(null); // { type: 'success' | 'warning' | 'error', text: string }

  const toastTimerRef = useRef(null);

  const showToast = useCallback((type, text) => {
    setToast({ type, text });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 5000);
  }, []);

  const handleUnauthorized = useCallback(() => {
    clearStoredAdminPasscode();
    setIsAuthenticated(false);
    setStats(null);
    setComplaints([]);
    setLoginError('Session expired or passcode rejected. Please sign in again.');
  }, []);

  const fetchAllData = useCallback(
    async (activeFilters = filters) => {
      if (!getStoredAdminPasscode()) return;
      setDataLoading(true);
      try {
        const [statsRes, complaintsRes, deptsRes] = await Promise.all([
          getAdminStats(),
          getAdminComplaints(activeFilters),
          getDepartments().catch(() => []),
        ]);
        setStats(statsRes);
        setComplaints(Array.isArray(complaintsRes) ? complaintsRes : []);
        setDepartments(Array.isArray(deptsRes) ? deptsRes : []);
      } catch (err) {
        if (err.status === 401) {
          handleUnauthorized();
        } else {
          showToast('error', err.message || 'Failed to load dashboard data.');
        }
      } finally {
        setDataLoading(false);
      }
    },
    [filters, handleUnauthorized, showToast]
  );

  const fetchFilteredComplaints = useCallback(
    async (activeFilters) => {
      if (!getStoredAdminPasscode()) return;
      setQueueLoading(true);
      try {
        const complaintsRes = await getAdminComplaints(activeFilters);
        setComplaints(Array.isArray(complaintsRes) ? complaintsRes : []);
        setPage(1);
      } catch (err) {
        if (err.status === 401) {
          handleUnauthorized();
        } else {
          showToast('error', err.message || 'Failed to filter complaints.');
        }
      } finally {
        setQueueLoading(false);
      }
    },
    [handleUnauthorized, showToast]
  );

  // Initial mount fetch if already authenticated in sessionStorage
  useEffect(() => {
    if (isAuthenticated) {
      fetchAllData({ q: '', department: '', urgency_code: '', status: '' });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated]);

  // Debounce search input -> filters.q
  useEffect(() => {
    const timer = setTimeout(() => {
      setFilters((prev) => (prev.q === searchInput ? prev : { ...prev, q: searchInput }));
    }, 260);
    return () => clearTimeout(timer);
  }, [searchInput]);

  // Re-fetch complaints when filters change (skip initial mount handled above)
  const mountedRef = useRef(false);
  useEffect(() => {
    if (!mountedRef.current) {
      mountedRef.current = true;
      return;
    }
    if (isAuthenticated) {
      fetchFilteredComplaints(filters);
    }
  }, [filters, isAuthenticated, fetchFilteredComplaints]);

  const handleLogin = async (e) => {
    e.preventDefault();
    const clean = passcodeInput.trim();
    if (!clean) {
      setLoginError('Please enter the admin passcode.');
      return;
    }
    setLoginLoading(true);
    setLoginError('');
    try {
      await adminLogin(clean);
      setStoredAdminPasscode(clean);
      setPasscodeInput('');
      setIsAuthenticated(true);
      // Immediately load stats, complaints, and departments
      await fetchAllData({ q: '', department: '', urgency_code: '', status: '' });
    } catch (err) {
      setLoginError(err.message || 'Invalid admin passcode.');
    } finally {
      setLoginLoading(false);
    }
  };

  const handleLogout = () => {
    clearStoredAdminPasscode();
    setIsAuthenticated(false);
    setStats(null);
    setComplaints([]);
    setDepartments([]);
    setSelectedTicket(null);
    setBreachTarget(null);
    setSearchInput('');
    setFilters({ q: '', department: '', urgency_code: '', status: '' });
  };

  const handleStatusChange = async (ticketId, newStatus) => {
    setUpdatingId(ticketId);
    try {
      const res = await updateComplaintStatus(ticketId, newStatus);
      const updatedTicket = res?.ticket;
      if (updatedTicket) {
        setComplaints((prev) =>
          prev.map((c) => (c.ticket_id === ticketId ? updatedTicket : c))
        );
        if (selectedTicket?.ticket_id === ticketId) {
          setSelectedTicket(updatedTicket);
        }
      }
      // Refresh stats + filtered list to reflect changes accurately
      await fetchAllData(filters);
      showToast('success', `${ticketId} status updated to ${newStatus}.`);
    } catch (err) {
      if (err.status === 401) {
        handleUnauthorized();
      } else {
        showToast('error', err.message || 'Failed to update ticket status.');
      }
    } finally {
      setUpdatingId(null);
    }
  };

  const handleRunSlaCheck = async () => {
    setRunningSlaCheck(true);
    try {
      const res = await runEscalationCheck();
      const count = res?.escalated_count ?? 0;
      const ids = Array.isArray(res?.ticket_ids) ? res.ticket_ids : [];
      if (count > 0) {
        showToast(
          'success',
          `SLA check escalated ${count} ticket${count === 1 ? '' : 's'}: ${ids.slice(0, 5).join(', ')}${ids.length > 5 ? '...' : ''}`
        );
      } else {
        showToast('success', 'SLA check completed — no new overdue tickets required escalation.');
      }
      await fetchAllData(filters);
    } catch (err) {
      if (err.status === 401) {
        handleUnauthorized();
      } else {
        showToast('error', err.message || 'Failed to run SLA escalation check.');
      }
    } finally {
      setRunningSlaCheck(false);
    }
  };

  const handleConfirmBreach = async () => {
    if (!breachTarget) return;
    setBreachLoading(true);
    try {
      const res = await simulateSlaBreach(breachTarget.ticket_id);
      const updated = res?.ticket;
      setBreachTarget(null);
      if (updated) {
        showToast(
          'success',
          `${updated.ticket_id} breached SLA and escalated to Level ${updated.escalation_level} (${updated.assigned_officer_role}).`
        );
      }
      await fetchAllData(filters);
    } catch (err) {
      if (err.status === 401) {
        handleUnauthorized();
      } else {
        showToast('error', err.message || 'Could not simulate SLA breach.');
      }
    } finally {
      setBreachLoading(false);
    }
  };

  const handleDownloadCsv = () => {
    if (!complaints || complaints.length === 0) {
      showToast(
        'warning',
        'No complaints match the current filters. Adjust filters before downloading a CSV report.'
      );
      return;
    }
    const result = downloadComplaintsCsv(complaints);
    if (result.exported) {
      showToast('success', `Downloaded ${result.filename} (${result.count} filtered rows).`);
    }
  };

  const hasActiveFilters = Boolean(
    filters.q || filters.department || filters.urgency_code || filters.status
  );

  const handleClearFilters = () => {
    setSearchInput('');
    setFilters({ q: '', department: '', urgency_code: '', status: '' });
  };

  // Pagination slice
  const totalPages = Math.max(1, Math.ceil(complaints.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedComplaints = complaints.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  // ==================== LOGIN SCREEN ====================
  if (!isAuthenticated) {
    return (
      <div className="min-h-screen w-full bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950 flex items-center justify-center p-4">
        <div className="w-full max-w-md space-y-6 animate-fade-in">
          <div className="text-center">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-orange-500 to-orange-600 text-white flex items-center justify-center mx-auto shadow-lg shadow-orange-600/30 ring-1 ring-white/20">
              <ShieldCheck className="w-7 h-7" aria-hidden="true" />
            </div>
            <h1 className="mt-4 text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
              Bengaluru Civic <span className="text-orange-400">Helpdesk</span>
            </h1>
            <p className="mt-1.5 text-sm text-slate-400">
              Municipal Command Center · Bengaluru Civic Operations
            </p>
          </div>

          <div className="rounded-2xl bg-white border border-slate-200/80 shadow-2xl p-6 sm:p-8 space-y-5">
            {loginError && (
              <div
                className="rounded-xl bg-rose-50 border border-rose-200 p-3.5 flex items-start gap-2.5 text-xs font-medium text-rose-800"
                role="alert"
              >
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{loginError}</span>
              </div>
            )}

            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label htmlFor="admin-passcode" className="block text-sm font-bold text-slate-800 mb-2">
                  Administrator Passcode
                </label>
                <div className="relative">
                  <Lock
                    className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="admin-passcode"
                    type={showPasscode ? 'text' : 'password'}
                    value={passcodeInput}
                    onChange={(e) => {
                      setPasscodeInput(e.target.value);
                      if (loginError) setLoginError('');
                    }}
                    placeholder="Enter municipal admin passcode"
                    autoFocus
                    autoComplete="current-password"
                    className="w-full pl-10 pr-11 py-3 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-orange-500/30 focus:border-orange-500 transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPasscode((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-1"
                    aria-label={showPasscode ? 'Hide passcode' : 'Show passcode'}
                  >
                    {showPasscode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loginLoading}
                className="w-full py-3 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-sm font-bold shadow-sm shadow-orange-600/25 disabled:opacity-60 transition-all flex items-center justify-center gap-2"
              >
                {loginLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    <span>Verifying Passcode...</span>
                  </>
                ) : (
                  <>
                    <Lock className="w-4 h-4" aria-hidden="true" />
                    <span>Sign In to Command Dashboard</span>
                  </>
                )}
              </button>
            </form>

            <p className="text-[11px] text-slate-500 text-center bg-slate-50 border border-slate-200/70 rounded-xl px-3 py-2.5">
              Authorized Bengaluru municipal staff only. Passcode is verified live against the server and stored only for this browser session.
            </p>
          </div>

          <div className="text-center">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-300 hover:text-white transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              Back to Citizen Portal
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // ==================== AUTHENTICATED FULL-VIEWPORT SHELL ====================
  const kpiCards = [
    {
      label: 'Total Complaints',
      value: stats?.total_tickets ?? 0,
      icon: FileText,
      tone: 'bg-slate-900 text-white',
      accent: 'text-slate-900',
    },
    {
      label: 'Open Tickets',
      value: stats?.open_tickets ?? 0,
      icon: Clock,
      tone: 'bg-amber-100 text-amber-700',
      accent: 'text-amber-700',
    },
    {
      label: 'Critical (E) Pending',
      value: stats?.critical_open_count ?? 0,
      icon: AlertOctagon,
      tone: 'bg-rose-100 text-rose-700',
      accent: 'text-rose-700',
    },
    {
      label: 'Escalated Tickets',
      value: stats?.escalated_count ?? 0,
      icon: AlertTriangle,
      tone: 'bg-orange-100 text-orange-700',
      accent: 'text-orange-700',
    },
    {
      label: 'Duplicates Linked',
      value: stats?.duplicate_count ?? 0,
      icon: CopyCheck,
      tone: 'bg-indigo-100 text-indigo-700',
      accent: 'text-indigo-700',
    },
  ];

  const SidebarContent = (
    <div className="flex flex-col h-full">
      {/* Brand */}
      <div className="px-5 h-16 flex items-center justify-between border-b border-slate-800/90 shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-orange-500 to-orange-600 flex items-center justify-center shadow-sm">
            <ShieldCheck className="w-4 h-4 text-white" aria-hidden="true" />
          </div>
          <div className="leading-tight">
            <span className="block text-sm font-extrabold text-white tracking-tight">
              Bengaluru Civic <span className="text-orange-400">Helpdesk</span>
            </span>
            <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Admin Command
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileSidebarOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
          aria-label="Close sidebar"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Nav Links */}
      <nav className="flex-1 px-3 py-5 space-y-1.5" aria-label="Admin sections">
        <p className="px-3 text-[10px] font-bold uppercase tracking-widest text-slate-500 mb-2">
          Workspace
        </p>
        <button
          type="button"
          onClick={() => {
            setActiveTab('overview');
            setMobileSidebarOpen(false);
          }}
          className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all ${
            activeTab === 'overview'
              ? 'bg-orange-600 text-white shadow-sm shadow-orange-600/25'
              : 'text-slate-300 hover:text-white hover:bg-slate-800/80'
          }`}
        >
          <LayoutDashboard className="w-4 h-4" aria-hidden="true" />
          <span>Overview & Analytics</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab('queue');
            setMobileSidebarOpen(false);
          }}
          className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all ${
            activeTab === 'queue'
              ? 'bg-orange-600 text-white shadow-sm shadow-orange-600/25'
              : 'text-slate-300 hover:text-white hover:bg-slate-800/80'
          }`}
        >
          <span className="flex items-center gap-3">
            <ListFilter className="w-4 h-4" aria-hidden="true" />
            <span>Complaints Queue</span>
          </span>
          <span
            className={`px-2 py-0.5 rounded-full text-[11px] font-mono font-bold ${
              activeTab === 'queue'
                ? 'bg-white/20 text-white'
                : 'bg-slate-800 text-slate-300'
            }`}
          >
            {complaints.length}
          </span>
        </button>
      </nav>

      {/* Bottom Actions */}
      <div className="p-3 border-t border-slate-800/90 space-y-1.5 shrink-0">
        <Link
          to="/"
          className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-slate-300 hover:text-white hover:bg-slate-800/80 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Back to Citizen Portal</span>
        </Link>
        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-rose-300 hover:text-white hover:bg-rose-600/80 transition-colors"
        >
          <LogOut className="w-4 h-4" aria-hidden="true" />
          <span>Logout</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen w-full bg-slate-50">
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:flex lg:flex-col w-64 shrink-0 bg-slate-950 text-slate-200 border-r border-slate-800/80 sticky top-0 h-screen">
        {SidebarContent}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileSidebarOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex bg-slate-950/60 backdrop-blur-xs"
          onClick={() => setMobileSidebarOpen(false)}
        >
          <aside
            className="w-64 max-w-[80vw] bg-slate-950 text-slate-200 h-full shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {SidebarContent}
          </aside>
        </div>
      )}

      {/* Fluid Right Workspace */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Sticky Action Bar */}
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200/90 px-4 sm:px-6 lg:px-8 py-3.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileSidebarOpen(true)}
                className="lg:hidden p-2 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-100"
                aria-label="Open admin menu"
              >
                <Menu className="w-4 h-4" />
              </button>
              <div className="min-w-0">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h1 className="text-lg sm:text-xl font-extrabold text-slate-900 tracking-tight truncate">
                    {activeTab === 'overview' ? 'Municipal Operations Overview' : 'Complaints Queue'}
                  </h1>
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-slate-100 text-slate-700 border border-slate-200">
                    {stats?.total_tickets ?? complaints.length} tickets
                  </span>
                </div>
              </div>
            </div>

            {/* Always-Accessible Action Buttons */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => fetchAllData(filters)}
                disabled={dataLoading || queueLoading}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold transition-colors disabled:opacity-50"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${dataLoading || queueLoading ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>Refresh Data</span>
              </button>

              <button
                type="button"
                onClick={handleRunSlaCheck}
                disabled={runningSlaCheck}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-xs font-bold shadow-sm shadow-orange-600/20 transition-colors disabled:opacity-50"
              >
                {runningSlaCheck ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Zap className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>Run SLA Check</span>
              </button>

              <button
                type="button"
                onClick={handleDownloadCsv}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold shadow-sm transition-colors"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Download CSV Report</span>
              </button>
            </div>
          </div>
        </header>

        {/* Main Content */}
        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 space-y-6">
          {/* Toast Feedback Banner */}
          {toast && (
            <div
              role="status"
              className={`rounded-2xl p-4 border flex items-center justify-between gap-3 text-sm font-semibold animate-fade-in ${
                toast.type === 'error'
                  ? 'bg-rose-50 border-rose-200 text-rose-800'
                  : toast.type === 'warning'
                  ? 'bg-amber-50 border-amber-200 text-amber-900'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-800'
              }`}
            >
              <div className="flex items-center gap-2.5">
                {toast.type === 'error' ? (
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" aria-hidden="true" />
                ) : toast.type === 'warning' ? (
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" aria-hidden="true" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />
                )}
                <span>{toast.text}</span>
              </div>
              <button
                type="button"
                onClick={() => setToast(null)}
                className="p-1 rounded-lg hover:bg-black/5"
                aria-label="Dismiss notification"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Overview Section: 5 KPI Cards + Recharts Analytics */}
          {activeTab === 'overview' && (
            <>
              <section aria-label="Key performance indicators">
                <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-4">
                  {kpiCards.map((card) => {
                    const Icon = card.icon;
                    return (
                      <div
                        key={card.label}
                        className="rounded-2xl bg-white border border-slate-200/80 shadow-sm p-5 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-slate-500 truncate">{card.label}</p>
                          <p className={`mt-1.5 text-2xl sm:text-3xl font-extrabold font-mono tracking-tight ${card.accent}`}>
                            {dataLoading && !stats ? '—' : card.value}
                          </p>
                        </div>
                        <div
                          className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${card.tone}`}
                        >
                          <Icon className="w-5 h-5" aria-hidden="true" />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              <section aria-label="Analytics charts">
                <AdminAnalytics stats={stats} departments={departments} />
              </section>
            </>
          )}

          {/* Complaints Queue Section (visible on both Overview and Queue tabs) */}
          <section
            aria-label="Complaints queue"
            className="rounded-2xl bg-white border border-slate-200/80 shadow-sm overflow-hidden"
          >
            {/* Filter Bar */}
            <div className="p-4 sm:p-5 border-b border-slate-200/80 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-extrabold text-slate-900">
                    Complaints Queue
                  </h2>
                  <p className="text-xs text-slate-500">
                    Server-side filtered directly from MongoDB Atlas · Click any row to inspect full regional text
                  </p>
                </div>
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={handleClearFilters}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                    Clear Filters
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3">
                {/* Search input */}
                <div className="relative lg:col-span-5">
                  <Search
                    className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    placeholder="Search ticket ID, area, summary, or original text..."
                    className="w-full pl-10 pr-8 py-2.5 rounded-xl border border-slate-200 bg-slate-50/60 focus:bg-white text-xs sm:text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-orange-500/30 focus:border-orange-500"
                    aria-label="Search complaints"
                  />
                  {searchInput && (
                    <button
                      type="button"
                      onClick={() => setSearchInput('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600"
                      aria-label="Clear search"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {/* Department Select */}
                <div className="lg:col-span-2">
                  <select
                    value={filters.department}
                    onChange={(e) =>
                      setFilters((prev) => ({ ...prev, department: e.target.value }))
                    }
                    aria-label="Filter by department"
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50/60 focus:bg-white text-xs sm:text-sm text-slate-800 font-medium focus:outline-none focus:ring-2 focus:ring-orange-500/30 focus:border-orange-500"
                  >
                    <option value="">All Departments</option>
                    {DEPARTMENTS_FILTER.map((dept) => (
                      <option key={dept} value={dept}>
                        {dept}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Urgency Select */}
                <div className="lg:col-span-2">
                  <select
                    value={filters.urgency_code}
                    onChange={(e) =>
                      setFilters((prev) => ({ ...prev, urgency_code: e.target.value }))
                    }
                    aria-label="Filter by urgency"
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50/60 focus:bg-white text-xs sm:text-sm text-slate-800 font-medium focus:outline-none focus:ring-2 focus:ring-orange-500/30 focus:border-orange-500"
                  >
                    <option value="">All Urgencies</option>
                    {URGENCY_FILTER.map((u) => (
                      <option key={u.code} value={u.code}>
                        {u.label}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Status Select */}
                <div className="lg:col-span-3">
                  <select
                    value={filters.status}
                    onChange={(e) =>
                      setFilters((prev) => ({ ...prev, status: e.target.value }))
                    }
                    aria-label="Filter by status"
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50/60 focus:bg-white text-xs sm:text-sm text-slate-800 font-medium focus:outline-none focus:ring-2 focus:ring-orange-500/30 focus:border-orange-500"
                  >
                    <option value="">All Statuses</option>
                    {STATUS_OPTIONS.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* TOP Pagination */}
            <PaginationControls
              page={safePage}
              totalPages={totalPages}
              totalItems={complaints.length}
              onPageChange={setPage}
            />

            {/* Loading / Empty / Table */}
            {dataLoading && complaints.length === 0 ? (
              <div className="py-16 text-center">
                <Loader2 className="w-8 h-8 animate-spin text-orange-600 mx-auto" aria-hidden="true" />
                <p className="mt-3 text-sm font-semibold text-slate-500">Loading municipal queue...</p>
              </div>
            ) : complaints.length === 0 ? (
              <div className="py-16 px-4 text-center">
                <FileText className="w-12 h-12 text-slate-300 mx-auto mb-3" aria-hidden="true" />
                <h3 className="text-base font-bold text-slate-900">
                  {hasActiveFilters ? 'No complaints match your filters' : 'No complaints recorded yet'}
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  {hasActiveFilters
                    ? 'Try clearing or broadening your search and filter criteria.'
                    : 'Submitted citizen complaints will appear here automatically.'}
                </p>
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={handleClearFilters}
                    className="mt-4 px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 transition-colors"
                  >
                    Reset Filters
                  </button>
                )}
              </div>
            ) : (
              <>
                {/* Desktop Compact 5-Column Table (no forced horizontal scroll) */}
                <div className="hidden md:block w-full">
                  <table className="w-full table-fixed border-collapse">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-left text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        <th className="py-3 pl-5 pr-3 w-[17%]">Ticket & Meta</th>
                        <th className="py-3 px-3 w-[32%]">Summary & Area</th>
                        <th className="py-3 px-3 w-[17%]">Dept & Priority</th>
                        <th className="py-3 px-3 w-[16%]">Officer / SLA</th>
                        <th className="py-3 pl-3 pr-5 w-[18%]">Status & Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-xs">
                      {paginatedComplaints.map((ticket) => {
                        const canBreach =
                          ticket.status !== 'Resolved' && (ticket.escalation_level || 1) < 3;
                        const summaryText = ticket.english_summary || ticket.original_text || '—';

                        return (
                          <tr
                            key={ticket.ticket_id}
                            onClick={() => setSelectedTicket(ticket)}
                            className="hover:bg-slate-50/90 transition-colors cursor-pointer align-top"
                          >
                            {/* 1. Ticket & Meta */}
                            <td className="py-3.5 pl-5 pr-3">
                              <div className="font-mono font-extrabold text-slate-900 text-xs">
                                {ticket.ticket_id}
                              </div>
                              <div className="text-[11px] text-slate-400 mt-0.5">
                                {formatLocalDateTime(ticket.created_at)}
                              </div>
                              {ticket.is_duplicate === true && ticket.duplicate_of && (
                                <Link
                                  to={`/track?id=${encodeURIComponent(ticket.duplicate_of)}`}
                                  onClick={(e) => e.stopPropagation()}
                                  className="mt-1.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200 hover:bg-amber-200 transition-colors"
                                  title={`Duplicate of ${ticket.duplicate_of}`}
                                >
                                  <CopyCheck className="w-3 h-3 shrink-0" aria-hidden="true" />
                                  <span className="truncate">Dup: {ticket.duplicate_of}</span>
                                </Link>
                              )}
                            </td>

                            {/* 2. Summary & Area */}
                            <td className="py-3.5 px-3">
                              <p className="text-slate-800 font-medium leading-snug line-clamp-2 font-multilingual">
                                {summaryText}
                              </p>
                              <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                                <span className="text-[11px] text-slate-500 font-medium truncate max-w-[180px]">
                                  {ticket.location_area || 'Bengaluru'}
                                </span>
                                <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[10px] font-semibold">
                                  {ticket.detected_language || ticket.selected_language || 'English'}
                                </span>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setSelectedTicket(ticket);
                                  }}
                                  className="inline-flex items-center gap-1 text-[11px] font-bold text-orange-600 hover:text-orange-700"
                                >
                                  <ViewIcon className="w-3 h-3" aria-hidden="true" />
                                  View
                                </button>
                              </div>
                            </td>

                            {/* 3. Dept & Priority */}
                            <td className="py-3.5 px-3 space-y-1.5">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="px-2 py-0.5 rounded-md bg-slate-900 text-white text-[11px] font-bold">
                                  {ticket.department}
                                </span>
                              </div>
                              {ticket.category && (
                                <p className="text-[11px] text-slate-500 truncate" title={ticket.category}>
                                  {ticket.category}
                                </p>
                              )}
                              <div>
                                <PriorityBadge code={ticket.urgency_code} size="xs" />
                              </div>
                            </td>

                            {/* 4. Officer / SLA */}
                            <td className="py-3.5 px-3 space-y-1.5">
                              <p className="text-xs font-semibold text-slate-800 leading-snug">
                                {ticket.assigned_officer_role || 'Junior Engineer (JE)'}
                              </p>
                              {ticket.escalated === true && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-700 border border-rose-200">
                                  <AlertTriangle className="w-3 h-3" aria-hidden="true" />
                                  Level {ticket.escalation_level} Escalated
                                </span>
                              )}
                              {ticket.sla_hours && (
                                <p className="text-[11px] text-slate-400">
                                  {ticket.sla_hours}h SLA
                                </p>
                              )}
                            </td>

                            {/* 5. Status & Actions */}
                            <td
                              className="py-3.5 pl-3 pr-5 space-y-2"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <div className="flex items-center gap-1.5">
                                <select
                                  value={ticket.status}
                                  disabled={updatingId === ticket.ticket_id}
                                  onChange={(e) =>
                                    handleStatusChange(ticket.ticket_id, e.target.value)
                                  }
                                  aria-label={`Change status for ${ticket.ticket_id}`}
                                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-orange-500/30 focus:border-orange-500 disabled:opacity-50"
                                >
                                  {STATUS_OPTIONS.map((st) => (
                                    <option key={st} value={st}>
                                      {st}
                                    </option>
                                  ))}
                                </select>
                              </div>
                              {canBreach && (
                                <button
                                  type="button"
                                  onClick={() => setBreachTarget(ticket)}
                                  className="w-full inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-[11px] font-bold transition-colors"
                                >
                                  <Zap className="w-3 h-3 text-amber-600" aria-hidden="true" />
                                  <span>Breach SLA</span>
                                </button>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Card List */}
                <div className="md:hidden divide-y divide-slate-100">
                  {paginatedComplaints.map((ticket) => {
                    const canBreach =
                      ticket.status !== 'Resolved' && (ticket.escalation_level || 1) < 3;
                    return (
                      <div key={ticket.ticket_id} className="p-4 space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <button
                              type="button"
                              onClick={() => setSelectedTicket(ticket)}
                              className="font-mono font-extrabold text-sm text-slate-900 hover:text-orange-600"
                            >
                              {ticket.ticket_id}
                            </button>
                            <p className="text-[11px] text-slate-400">
                              {formatLocalDateTime(ticket.created_at)}
                            </p>
                          </div>
                          <StatusBadge status={ticket.status} size="sm" />
                        </div>

                        <p className="text-xs text-slate-700 line-clamp-2 font-multilingual">
                          {ticket.english_summary || ticket.original_text}
                        </p>

                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="px-2 py-0.5 rounded bg-slate-900 text-white text-[10px] font-bold">
                            {ticket.department}
                          </span>
                          <PriorityBadge code={ticket.urgency_code} size="xs" />
                          {ticket.escalated === true && (
                            <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 text-[10px] font-bold">
                              Level {ticket.escalation_level}
                            </span>
                          )}
                          {ticket.is_duplicate === true && ticket.duplicate_of && (
                            <Link
                              to={`/track?id=${encodeURIComponent(ticket.duplicate_of)}`}
                              className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold"
                            >
                              Dup: {ticket.duplicate_of}
                            </Link>
                          )}
                        </div>

                        <div className="flex items-center gap-2 pt-1">
                          <select
                            value={ticket.status}
                            disabled={updatingId === ticket.ticket_id}
                            onChange={(e) => handleStatusChange(ticket.ticket_id, e.target.value)}
                            className="flex-1 px-2.5 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-800"
                          >
                            {STATUS_OPTIONS.map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => setSelectedTicket(ticket)}
                            className="px-3 py-2 rounded-lg border border-slate-200 text-xs font-bold text-slate-700"
                          >
                            View
                          </button>
                          {canBreach && (
                            <button
                              type="button"
                              onClick={() => setBreachTarget(ticket)}
                              className="px-3 py-2 rounded-lg bg-amber-50 border border-amber-200 text-xs font-bold text-amber-800"
                            >
                              ⚡ SLA
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* BOTTOM Pagination */}
                <PaginationControls
                  page={safePage}
                  totalPages={totalPages}
                  totalItems={complaints.length}
                  onPageChange={setPage}
                />
              </>
            )}
          </section>
        </main>
      </div>

      {/* Ticket Detail Drawer */}
      <TicketDetailModal
        ticket={selectedTicket}
        onClose={() => setSelectedTicket(null)}
      />

      {/* Breach SLA Confirmation Modal */}
      <BreachConfirmModal
        ticket={breachTarget}
        loading={breachLoading}
        onCancel={() => !breachLoading && setBreachTarget(null)}
        onConfirm={handleConfirmBreach}
      />
    </div>
  );
}
