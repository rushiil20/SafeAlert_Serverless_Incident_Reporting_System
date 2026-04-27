import React from 'react';
import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import './Layout.css';

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: '▦', end: true },
  { to: '/incidents', label: 'Incidents', icon: '⚠' },
  { to: '/incidents/new', label: 'Report Incident', icon: '+' },
];

export default function Layout() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();

  async function handleSignOut() {
    await signOut();
    navigate('/login');
  }

  const username =
    user?.attributes?.email ||
    user?.username ||
    'Operator';

  return (
    <div className="layout">
      <aside className="sidebar">
        <div className="sidebar-logo">
          <span className="logo-mark">SA</span>
          <span className="logo-text">SafeAlert</span>
        </div>

        <nav className="sidebar-nav">
          {NAV_ITEMS.map(({ to, label, icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `nav-item ${isActive ? 'nav-item--active' : ''}`
              }
            >
              <span className="nav-icon">{icon}</span>
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="user-info">
            <div className="user-avatar">{username[0].toUpperCase()}</div>
            <div className="user-details">
              <span className="user-name">{username}</span>
              <span className="user-role">Safety Officer</span>
            </div>
          </div>
          <button className="sign-out-btn" onClick={handleSignOut} title="Sign out">
            ⎋
          </button>
        </div>
      </aside>

      <main className="main-content">
        <Outlet />
      </main>
    </div>
  );
}
