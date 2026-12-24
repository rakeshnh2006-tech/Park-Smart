import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { LogOut, ShieldCheck, User } from 'lucide-react';
import brandLogo from '../assets/parksmart-logo.png';
import { useAuth } from '../context/AuthContext';

const appName = import.meta.env.VITE_APP_NAME?.trim() || 'ParkSmart';

function MainLayout() {
  const { user, isAuthenticated, isAdmin, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const navLinkClass = ({ isActive }) =>
    `text-sm font-medium transition ${
      isActive ? 'text-brand-600' : 'text-slate-600 hover:text-slate-900'
    }`;

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5">
            <img
              src={brandLogo}
              alt={`${appName} logo`}
              className="h-9 w-9 rounded-md object-contain"
            />
            <span className="text-lg font-semibold tracking-tight text-slate-900">
              {appName}
            </span>
          </Link>

          <nav className="flex items-center gap-5">
            <NavLink to="/" end className={navLinkClass}>
              Home
            </NavLink>
            <NavLink to="/locations" className={navLinkClass}>
              Locations
            </NavLink>
            {isAuthenticated && (
              <NavLink to="/bookings" className={navLinkClass}>
                My Bookings
              </NavLink>
            )}
            {isAdmin && (
              <>
                <NavLink to="/admin/dashboard" className={navLinkClass}>
                  Dashboard
                </NavLink>
                <NavLink to="/admin/locations" className={navLinkClass}>
                  Admin
                </NavLink>
                <NavLink to="/admin/bookings" className={navLinkClass}>
                  Verify QR
                </NavLink>
              </>
            )}
          </nav>

          <div className="flex items-center gap-2.5">
            {isAuthenticated ? (
              <>
                <div className="hidden items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700 sm:flex">
                  {isAdmin ? (
                    <ShieldCheck className="h-3.5 w-3.5 text-brand-600" />
                  ) : (
                    <User className="h-3.5 w-3.5 text-slate-500" />
                  )}
                  <span>{user.name}</span>
                  <span className="text-slate-400">({user.role})</span>
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Logout
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="rounded-lg px-3 py-1.5 text-sm font-medium text-slate-700 transition hover:bg-slate-100"
                >
                  Log in
                </Link>
                <Link
                  to="/register"
                  className="rounded-lg bg-brand-600 px-3.5 py-1.5 text-sm font-medium text-white transition hover:bg-brand-700"
                >
                  Register
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
        <Outlet />
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-4 text-xs text-slate-500 sm:px-6">
          <span>{appName} — Smart Parking Management System</span>
          <span>Software-only platform &middot; Phase 4</span>
        </div>
      </footer>
    </div>
  );
}

export default MainLayout;
