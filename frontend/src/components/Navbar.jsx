import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, X, FilePlus2, Search, ShieldCheck, Activity } from 'lucide-react';
import { getHealth } from '../api';

const NAV_ITEMS = [
  { path: '/', label: 'Report Issue', icon: FilePlus2 },
  { path: '/track', label: 'Track Ticket', icon: Search },
  { path: '/admin', label: 'Admin Portal', icon: ShieldCheck },
];

export default function Navbar() {
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [health, setHealth] = useState({ state: 'checking', label: 'Connecting...' });

  useEffect(() => {
    let active = true;
    const checkHealth = async () => {
      try {
        const res = await getHealth();
        if (!active) return;
        if (res?.status === 'ok') {
          setHealth({ state: 'online', label: 'API Live' });
        } else {
          setHealth({ state: 'degraded', label: 'Degraded' });
        }
      } catch {
        if (!active) return;
        setHealth({ state: 'offline', label: 'API Offline' });
      }
    };
    checkHealth();
    const timer = setInterval(checkHealth, 60000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  const statusStyles = {
    online: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    checking: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    degraded: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    offline: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  }[health.state];

  const dotStyles = {
    online: 'bg-emerald-400',
    checking: 'bg-amber-400 animate-pulse',
    degraded: 'bg-amber-400',
    offline: 'bg-rose-400',
  }[health.state];

  return (
    <header className="sticky top-0 z-50 w-full bg-slate-950/95 backdrop-blur-md border-b border-slate-800/90">
      <nav
        className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10"
        aria-label="Primary navigation"
      >
        <div className="flex items-center justify-between h-16">
          {/* Brand */}
          <Link
            to="/"
            className="flex items-center gap-3 group focus:outline-none"
            aria-label="Bengaluru Civic Helpdesk Home"
          >
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-orange-500 to-orange-600 flex items-center justify-center shadow-sm shadow-orange-600/30 ring-1 ring-white/15">
              <ShieldCheck className="w-5 h-5 text-white" aria-hidden="true" />
            </div>
            <div className="leading-tight">
              <span className="block text-base sm:text-lg font-extrabold tracking-tight text-white">
                Bengaluru Civic <span className="text-orange-400">Helpdesk</span>
              </span>
              <span className="hidden sm:block text-[11px] font-medium text-slate-400 tracking-wide">
                Multilingual AI Portal
              </span>
            </div>
          </Link>

          {/* Desktop Links */}
          <div className="hidden md:flex items-center gap-1.5">
            {NAV_ITEMS.map((item) => {
              const isActive =
                item.path === '/'
                  ? location.pathname === '/'
                  : location.pathname.startsWith(item.path);
              const Icon = item.icon;
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all ${
                    isActive
                      ? 'bg-orange-600 text-white shadow-sm shadow-orange-600/30'
                      : 'text-slate-300 hover:text-white hover:bg-slate-800/80'
                  }`}
                >
                  <Icon className="w-4 h-4" aria-hidden="true" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </div>

          {/* Right Status Pill + Mobile Toggle */}
          <div className="flex items-center gap-3">
            <div
              className={`hidden sm:inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold border ${statusStyles}`}
              title="Live backend API health status"
            >
              <span className={`w-2 h-2 rounded-full ${dotStyles}`} aria-hidden="true" />
              <Activity className="w-3.5 h-3.5 opacity-80" aria-hidden="true" />
              <span>{health.label}</span>
            </div>

            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              className="md:hidden p-2 rounded-xl text-slate-300 hover:text-white hover:bg-slate-800 transition-colors"
              aria-expanded={mobileOpen}
              aria-controls="citizen-mobile-nav"
              aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <div
            id="citizen-mobile-nav"
            className="md:hidden pb-4 pt-2 border-t border-slate-800 space-y-1 animate-fade-in"
          >
            {NAV_ITEMS.map((item) => {
              const isActive =
                item.path === '/'
                  ? location.pathname === '/'
                  : location.pathname.startsWith(item.path);
              const Icon = item.icon;
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  onClick={() => setMobileOpen(false)}
                  className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors ${
                    isActive
                      ? 'bg-orange-600 text-white'
                      : 'text-slate-300 hover:text-white hover:bg-slate-800'
                  }`}
                >
                  <Icon className="w-4 h-4" aria-hidden="true" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
            <div className="pt-2 px-3.5">
              <span
                className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold border ${statusStyles}`}
              >
                <span className={`w-2 h-2 rounded-full ${dotStyles}`} aria-hidden="true" />
                <span>{health.label}</span>
              </span>
            </div>
          </div>
        )}
      </nav>
    </header>
  );
}
