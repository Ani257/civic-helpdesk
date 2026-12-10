import { Link, useLocation } from 'react-router-dom';
import { LayoutDashboard, FileText, LogOut, ChevronLeft, ChevronRight, Shield } from 'lucide-react';

const NAV_ITEMS = [
  { path: '/admin', label: 'Dashboard', icon: LayoutDashboard },
  { path: '/admin/complaints', label: 'Complaints', icon: FileText },
];

export default function Sidebar({ collapsed = false, onToggle, isLoggedIn, onLogout }) {
  const location = useLocation();

  if (!isLoggedIn) return null;

  return (
    <aside className={`
      fixed left-0 top-16 bottom-0 z-40 bg-white border-r border-gray-200 transition-all duration-300 ease-in-out
      ${collapsed ? 'w-20' : 'w-64'}
      lg:static lg:h-auto lg:bottom-auto lg:top-0
    `} aria-label="Admin sidebar">
      <div className="flex flex-col h-full lg:h-auto">
        {/* Logo/Brand */}
        <div className={`
          flex items-center justify-between h-16 px-4 border-b border-gray-200
          ${collapsed ? 'justify-center' : ''}
          lg:flex lg:items-center lg:justify-between lg:h-auto lg:p-4 lg:border-b-0 lg:border-r
        `}>
          {!collapsed && (
            <Link to="/admin" className="flex items-center gap-2 text-lg font-semibold text-navy-900">
              <Shield className="w-6 h-6 text-saffron-500" aria-hidden="true" />
              <span>Admin Portal</span>
            </Link>
          )}
          {collapsed && (
            <Link to="/admin" className="text-lg font-semibold text-navy-900" aria-label="Admin Portal">
              <Shield className="w-6 h-6 text-saffron-500 mx-auto" aria-hidden="true" />
            </Link>
          )}
          <button
            onClick={onToggle}
            className={`
              p-1.5 rounded-lg text-gray-500 hover:text-gray-700 hover:bg-gray-100 transition-colors
              ${collapsed ? 'ml-auto' : 'ml-2'}
              lg:hidden
            `}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-expanded={!collapsed}
          >
            {collapsed ? <ChevronRight className="w-5 h-5" /> : <ChevronLeft className="w-5 h-5" />}
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto lg:overflow-visible lg:p-4" aria-label="Admin navigation">
          {NAV_ITEMS.map((item) => {
            const isActive = location.pathname === item.path ||
              (item.path === '/admin/complaints' && location.pathname.startsWith('/admin') && location.pathname !== '/admin');
            return (
              <Link
                key={item.path}
                to={item.path}
                className={`
                  flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors
                  ${isActive
                    ? 'bg-saffron-50 text-saffron-700'
                    : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'
                  }
                  ${collapsed ? 'justify-center' : ''}
                `}
                title={collapsed ? item.label : undefined}
                aria-current={isActive ? 'page' : undefined}
              >
                <item.icon className="w-5 h-5 flex-shrink-0" aria-hidden="true" />
                {!collapsed && <span>{item.label}</span>}
              </Link>
            );
          })}
        </nav>

        {/* Logout */}
        <div className="p-3 border-t border-gray-200 lg:border-t-0 lg:border-r lg:p-4">
          <button
            onClick={onLogout}
            className={`
              flex items-center gap-3 w-full px-3 py-2.5 rounded-lg text-sm font-medium text-red-600 hover:text-red-700 hover:bg-red-50 transition-colors
              ${collapsed ? 'justify-center' : ''}
            `}
            title={collapsed ? 'Logout' : undefined}
          >
            <LogOut className="w-5 h-5 flex-shrink-0" aria-hidden="true" />
            {!collapsed && <span>Logout</span>}
          </button>
        </div>
      </div>
    </aside>
  );
}