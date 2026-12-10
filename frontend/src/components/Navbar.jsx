import { Link, useLocation } from 'react-router-dom';
import { useState } from 'react';
import { Menu, X, Home, Search, Shield, LogOut, Globe } from 'lucide-react';

const NAV_ITEMS = [
  { path: '/', label: 'Report Issue', icon: Home },
  { path: '/track', label: 'Track Ticket', icon: Search },
  { path: '/admin', label: 'Admin Portal', icon: Shield },
];

export default function Navbar({ isAdmin, onLogout }) {
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="bg-navy-900 shadow-lg sticky top-0 z-50">
      <nav className="max-w-7xl mx-auto px-4" aria-label="Main navigation">
        <div className="flex items-center justify-between h-16">
          <Link to="/" className="flex items-center gap-2 text-xl font-bold text-white" aria-label="Civic Helpdesk Home">
            <div className="w-8 h-8 rounded-lg bg-saffron-500 flex items-center justify-center">
              <Shield className="w-5 h-5 text-white" aria-hidden="true" />
            </div>
            <span className="hidden sm:block">Civic Helpdesk</span>
          </Link>

          <div className="hidden md:flex items-center gap-1">
            {NAV_ITEMS.map((item) => {
              const isActive = location.pathname === item.path || (item.path === '/admin' && location.pathname.startsWith('/admin'));
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-saffron-500/20 text-saffron-300'
                      : 'text-navy-200 hover:text-white hover:bg-navy-800'
                  }`}
                >
                  <item.icon className="w-4 h-4" aria-hidden="true" />
                  {item.label}
                </Link>
              );
            })}
            {isAdmin && (
              <button
                onClick={onLogout}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium text-navy-200 hover:text-white hover:bg-navy-800 transition-colors"
              >
                <LogOut className="w-4 h-4" aria-hidden="true" />
                <span className="hidden sm:inline">Logout</span>
              </button>
            )}
          </div>

          <div className="md:hidden flex items-center">
            <button
              onClick={() => setMobileOpen(!mobileOpen)}
              className="p-2 rounded-lg text-navy-200 hover:text-white hover:bg-navy-800 transition-colors"
              aria-expanded={mobileOpen}
              aria-controls="mobile-nav"
              aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
            >
              {mobileOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>

        <div
          id="mobile-nav"
          className={`md:hidden overflow-hidden transition-all duration-300 ${mobileOpen ? 'max-h-64 opacity-100' : 'max-h-0 opacity-0'}`}
        >
          <div className="py-4 space-y-1 border-t border-navy-800">
            {NAV_ITEMS.map((item) => {
              const isActive = location.pathname === item.path || (item.path === '/admin' && location.pathname.startsWith('/admin'));
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  onClick={() => setMobileOpen(false)}
                  className={`flex items-center gap-3 px-3 py-3 rounded-xl text-base font-medium ${
                    isActive
                      ? 'bg-saffron-500/20 text-saffron-300'
                      : 'text-navy-200 hover:text-white hover:bg-navy-800'
                  }`}
                >
                  <item.icon className="w-5 h-5" aria-hidden="true" />
                  {item.label}
                </Link>
              );
            })}
            {isAdmin && (
              <button
                onClick={() => { onLogout(); setMobileOpen(false); }}
                className="w-full flex items-center gap-3 px-3 py-3 rounded-xl text-base font-medium text-navy-200 hover:text-white hover:bg-navy-800"
              >
                <LogOut className="w-5 h-5" aria-hidden="true" />
                Logout
              </button>
            )}
          </div>
        </div>
      </nav>
    </header>
  );
}