import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Plane, LogOut, User, ShieldCheck, Ticket, SlidersHorizontal } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export function Navbar() {
  const { user, isAuthenticated, isAdmin, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <header className="navbar">
      <div className="container navbar-inner">
        <Link to="/" className="brand">
          <span className="brand-badge">
            <Plane size={18} color="#fff" />
          </span>
          <span>SkySense AI</span>
        </Link>

        <nav className="nav-links">
          <NavLink to="/" end className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
            Search & AI Picks
          </NavLink>
          {isAuthenticated && (
            <>
              <NavLink
                to="/bookings"
                className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <Ticket size={15} /> My Bookings
                </span>
              </NavLink>
              <NavLink
                to="/preferences"
                className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <SlidersHorizontal size={15} /> Preferences
                </span>
              </NavLink>
            </>
          )}
          {isAdmin && (
            <NavLink
              to="/admin"
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <ShieldCheck size={15} /> Admin
              </span>
            </NavLink>
          )}
        </nav>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          {isAuthenticated ? (
            <>
              <span style={{ fontSize: '0.86rem', color: '#cbd5e1', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <User size={15} /> {user.name}
                {isAdmin && <span className="badge badge-blue">Admin</span>}
              </span>
              <button type="button" className="btn btn-ghost btn-sm" onClick={handleLogout}>
                <LogOut size={14} /> Logout
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="btn btn-ghost btn-sm">
                Sign In
              </Link>
              <Link to="/register" className="btn btn-primary btn-sm">
                Create Account
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
