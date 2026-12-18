import { Link, NavLink, useNavigate } from 'react-router-dom';
import { BookOpen, Library, LogIn, LogOut, Shield, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';

export function Navbar() {
  const { user, isAuthenticated, isAdmin, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    toast.info('Signed out successfully');
    navigate('/');
  }

  return (
    <header className="navbar">
      <div className="container navbar-inner">
        <Link to="/" className="brand">
          <BookOpen size={20} className="brand-icon" />
          <span>ZapRead</span>
        </Link>

        <nav className="nav-links" aria-label="Primary">
          <NavLink to="/" end className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
            Browse
          </NavLink>
          <NavLink
            to="/library"
            className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
          >
            <Library size={16} />
            <span>Library</span>
          </NavLink>
          {isAdmin && (
            <NavLink
              to="/admin"
              className={({ isActive }) => `nav-link nav-admin ${isActive ? 'active' : ''}`}
            >
              <Shield size={16} />
              <span>Admin</span>
            </NavLink>
          )}
        </nav>

        <div className="nav-actions">
          {isAuthenticated ? (
            <div className="user-pill">
              <User size={15} />
              <span className="user-name">{user.username}</span>
              {isAdmin && <span className="role-chip">Admin</span>}
              <button
                type="button"
                className="btn-icon"
                onClick={handleLogout}
                title="Sign out"
                aria-label="Sign out"
              >
                <LogOut size={16} />
              </button>
            </div>
          ) : (
            <Link to="/login" className="btn btn-primary btn-sm">
              <LogIn size={15} />
              <span>Sign In</span>
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
