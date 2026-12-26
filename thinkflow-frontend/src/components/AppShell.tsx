import { useEffect, useRef, useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  AudioLines,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Menu,
  Mic,
  Sparkles,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { initialsOf } from '../lib/format';
import Logo from './Logo';

interface NavItem {
  to: string;
  label: string;
  icon: typeof LayoutDashboard;
}

const NAV_ITEMS: NavItem[] = [
  { to: '/dashboard', label: 'Overview', icon: LayoutDashboard },
  { to: '/record', label: 'Record', icon: Mic },
  { to: '/results', label: 'AI results', icon: Sparkles },
  { to: '/tasks', label: 'Tasks', icon: ListChecks },
];

const isNavActive = (pathname: string, to: string): boolean => {
  if (to === '/results') {
    return pathname === '/results' || pathname.startsWith('/recordings');
  }
  return pathname === to || pathname.startsWith(`${to}/`);
};

const AppShell = () => {
  const { username, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const closeRef = useRef<HTMLButtonElement | null>(null);

  const displayName = username?.trim() || 'Member';
  const initials = initialsOf(displayName);

  useEffect(() => {
    setDrawerOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!drawerOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const focusTimer = window.setTimeout(() => closeRef.current?.focus(), 80);

    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setDrawerOpen(false);
      }
    };
    window.addEventListener('keydown', handleKey);

    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', handleKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [drawerOpen]);

  const handleLogout = () => {
    setDrawerOpen(false);
    logout();
    navigate('/login', { replace: true });
  };

  const renderNav = () => (
    <nav className="sidebar-nav" aria-label="Workspace">
      {NAV_ITEMS.map((item) => {
        const active = isNavActive(location.pathname, item.to);
        const Icon = item.icon;
        return (
          <Link
            key={item.to}
            to={item.to}
            className={`nav-item${active ? ' active' : ''}`}
            aria-current={active ? 'page' : undefined}
            onClick={() => setDrawerOpen(false)}
          >
            <span className="nav-dot" aria-hidden="true" />
            <Icon size={18} className="nav-icon" aria-hidden="true" />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );

  const renderUser = () => (
    <div className="user-chip">
      <span className="user-avatar" aria-hidden="true">
        {initials}
      </span>
      <span className="user-meta">
        <span className="user-name">{displayName}</span>
        <span className="user-role" style={{ display: 'block' }}>
          Workspace
        </span>
      </span>
    </div>
  );

  return (
    <div className="shell">
      <a className="skip-link" href="#main">
        Skip to content
      </a>

      <aside className="sidebar" aria-label="Sidebar">
        <div className="sidebar-top">
          <Link to="/dashboard" aria-label="ThinkFlow dashboard">
            <Logo />
          </Link>
        </div>

        <div className="sidebar-label">Workspace</div>
        {renderNav()}

        <div className="sidebar-cta">
          <p>A thought worth keeping?</p>
          <Link to="/record" className="btn btn-accent btn-sm">
            <Mic size={15} aria-hidden="true" />
            Start recording
          </Link>
        </div>

        <div className="sidebar-spacer" />

        <div className="sidebar-foot">
          {renderUser()}
          <button
            type="button"
            className="logout-btn"
            onClick={handleLogout}
            aria-label="Sign out"
            title="Sign out"
          >
            <LogOut size={17} aria-hidden="true" />
          </button>
        </div>
      </aside>

      <header className="topbar">
        <Link to="/dashboard" aria-label="ThinkFlow dashboard">
          <Logo />
        </Link>
        <div className="topbar-actions">
          <button
            type="button"
            className="menu-btn"
            onClick={() => setDrawerOpen(true)}
            aria-label="Open navigation menu"
            aria-expanded={drawerOpen}
            aria-controls="mobile-drawer"
          >
            <Menu size={19} aria-hidden="true" />
          </button>
        </div>
      </header>

      <main id="main" className="shell-main">
        <div key={location.pathname} className="shell-content page-enter">
          <Outlet />
        </div>
      </main>

      <div
        id="mobile-drawer"
        className={`drawer${drawerOpen ? ' is-open' : ''}`}
        aria-hidden={!drawerOpen}
      >
        <button
          type="button"
          className="drawer-backdrop"
          aria-label="Close navigation menu"
          tabIndex={drawerOpen ? 0 : -1}
          onClick={() => setDrawerOpen(false)}
        />
        <div className="drawer-panel" role="dialog" aria-modal="true" aria-label="Navigation">
          <div className="drawer-head">
            <Link to="/dashboard" aria-label="ThinkFlow dashboard" onClick={() => setDrawerOpen(false)}>
              <Logo />
            </Link>
            <button
              ref={closeRef}
              type="button"
              className="drawer-close"
              onClick={() => setDrawerOpen(false)}
              aria-label="Close navigation menu"
            >
              <X size={17} aria-hidden="true" />
            </button>
          </div>

          <div className="sidebar-label">Workspace</div>
          {renderNav()}

          <div className="sidebar-cta">
            <p>A thought worth keeping?</p>
            <Link to="/record" className="btn btn-accent btn-sm" onClick={() => setDrawerOpen(false)}>
              <AudioLines size={15} aria-hidden="true" />
              Start recording
              <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </div>

          <div className="drawer-foot">
            <div className="sidebar-foot" style={{ marginTop: 0, paddingTop: 0, borderTop: 0 }}>
              {renderUser()}
              <button
                type="button"
                className="logout-btn"
                onClick={handleLogout}
                aria-label="Sign out"
                title="Sign out"
              >
                <LogOut size={17} aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AppShell;
