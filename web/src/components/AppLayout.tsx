import { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../context/useAuth';
import { useSettings } from '../context/useSettings';

const navItems = [
  { to: '/', label: 'Dashboard', end: true },
  { to: '/shipments/new', label: 'New Shipment', end: false },
  { to: '/analytics', label: 'Analytics', end: false },
  { to: '/about', label: 'Tech & Team', end: false },
  { to: '/settings', label: 'Settings', end: false },
];

export function AppLayout() {
  const { user, logout } = useAuth();
  const { darkMode, toggleDarkMode } = useSettings();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleSignOut = async () => {
    await logout();
  };

  return (
    <div className="flex h-screen overflow-hidden bg-[#F5F2FF] text-[#1B1B24]">
      {mobileMenuOpen && (
        <button
          type="button"
          aria-label="Close navigation menu"
          onClick={() => setMobileMenuOpen(false)}
          className="fixed inset-0 z-20 bg-slate-900/40 md:hidden"
        />
      )}

      {/* Left sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-30 flex w-60 flex-col overflow-y-auto border-r border-[#E4E1EE] bg-white transition-transform duration-200 md:static md:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-18 items-center justify-between px-5">
          <Link to="/" className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#3525CD] text-sm font-bold text-white shadow-xs">
              TW
            </span>
            <div>
              <span className="block text-base leading-tight font-bold tracking-tight text-[#1B1B24]">
                TrackWise
              </span>
              <span className="block text-xs text-[#777587]">Control Tower</span>
            </div>
          </Link>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 md:hidden"
            aria-label="Close sidebar"
          >
            ✕
          </button>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-2 overflow-y-auto">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setMobileMenuOpen(false)}
              className={({ isActive }) =>
                `block rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-[#E2DFFF]/70 font-semibold text-[#3525CD]'
                    : 'text-[#464555] hover:bg-[#F5F2FF] hover:text-[#1B1B24]'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="space-y-3 border-t border-[#E4E1EE] p-4">
          <button
            type="button"
            onClick={toggleDarkMode}
            className="flex w-full items-center justify-between rounded-xl border border-[#E4E1EE] bg-[#FCF8FF] px-3 py-2 text-xs font-medium text-[#464555] transition-colors hover:bg-[#F5F2FF]"
          >
            <span>{darkMode ? 'Dark mode: On' : 'Dark mode: Off'}</span>
            <span>{darkMode ? '☾' : '☀'}</span>
          </button>

          {user ? (
            <>
              <div className="flex items-center gap-3">
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName ?? 'User'}
                    className="h-9 w-9 rounded-full border border-[#E4E1EE] object-cover"
                  />
                ) : (
                  <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#E2DFFF] text-xs font-semibold text-[#3525CD]">
                    {(user.displayName ?? user.email ?? 'U').slice(0, 2).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-[#1B1B24]">
                    {user.displayName ?? 'Signed in'}
                  </p>
                  <p className="truncate text-xs text-[#777587]">{user.email}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleSignOut}
                className="w-full rounded-xl border border-[#E4E1EE] bg-white px-3 py-2 text-xs font-medium text-[#464555] transition-colors hover:bg-[#F5F2FF]"
              >
                Sign out
              </button>
            </>
          ) : (
            <Link
              to="/login"
              className="block w-full rounded-xl border border-[#E4E1EE] bg-white px-3 py-2 text-center text-xs font-medium text-[#3525CD] transition-colors hover:bg-[#F5F2FF]"
            >
              Sign in (Guest mode)
            </Link>
          )}
        </div>
      </aside>

      {/* Main content */}
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <header className="flex h-16 items-center justify-between border-b border-[#E4E1EE] bg-white px-4 md:hidden">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className="rounded-lg border border-[#E4E1EE] px-3 py-1.5 text-sm font-medium text-[#464555] hover:bg-[#F5F2FF]"
          >
            Menu
          </button>
          <span className="text-base font-bold text-[#1B1B24]">TrackWise</span>
          <button
            type="button"
            onClick={toggleDarkMode}
            aria-label="Toggle dark mode"
            className="rounded-lg border border-[#E4E1EE] px-2.5 py-1 text-xs font-medium text-[#464555]"
          >
            {darkMode ? '☾' : '☀'}
          </button>
        </header>

        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
          <div className="mx-auto max-w-6xl">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
