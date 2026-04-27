import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { fetchIncidents } from '../utils/api';
import { format } from 'date-fns';
import './DashboardPage.css';

const SEVERITY_ORDER = ['critical', 'warning', 'open', 'resolved'];

function StatCard({ label, value, sub, color }) {
  return (
    <div className="stat-card" style={{ '--accent-color': color }}>
      <div className="stat-card-value">{value}</div>
      <div className="stat-card-label">{label}</div>
      {sub && <div className="stat-card-sub">{sub}</div>}
    </div>
  );
}

export default function DashboardPage() {
  const [incidents, setIncidents] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchIncidents()
      .then(setIncidents)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const counts = {
    critical: incidents.filter((i) => i.severity === 'critical').length,
    warning: incidents.filter((i) => i.severity === 'warning').length,
    open: incidents.filter((i) => i.status === 'open').length,
    resolved: incidents.filter((i) => i.status === 'resolved').length,
  };

  const recent = [...incidents]
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .slice(0, 5);

  if (loading) return <div className="loading-screen">Loading dashboard...</div>;

  return (
    <div className="dashboard">
      <div className="page-header">
        <div>
          <h1 className="page-title">Dashboard</h1>
          <p className="page-subtitle">Real-time incident overview</p>
        </div>
        <Link to="/incidents/new" className="btn btn-primary">
          + Report Incident
        </Link>
      </div>

      <div className="stats-grid">
        <StatCard label="Critical Incidents" value={counts.critical} sub="Requires immediate action" color="var(--critical)" />
        <StatCard label="Warnings" value={counts.warning} sub="Under investigation" color="var(--warning)" />
        <StatCard label="Open Cases" value={counts.open} sub="Awaiting resolution" color="var(--accent)" />
        <StatCard label="Resolved" value={counts.resolved} sub="Closed this period" color="var(--resolved)" />
      </div>

      <div className="dashboard-body">
        <section className="card recent-section">
          <div className="section-header">
            <h2>Recent Incidents</h2>
            <Link to="/incidents" className="view-all">View all →</Link>
          </div>
          {recent.length === 0 ? (
            <p className="empty-state">No incidents reported yet.</p>
          ) : (
            <table className="incident-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Title</th>
                  <th>Severity</th>
                  <th>Status</th>
                  <th>Reported</th>
                </tr>
              </thead>
              <tbody>
                {recent.map((inc) => (
                  <tr key={inc.id}>
                    <td>
                      <Link to={`/incidents/${inc.id}`} className="incident-id">
                        #{inc.id.slice(0, 8)}
                      </Link>
                    </td>
                    <td className="incident-title">{inc.title}</td>
                    <td>
                      <span className={`badge badge-${inc.severity}`}>
                        {inc.severity}
                      </span>
                    </td>
                    <td>
                      <span className={`badge badge-${inc.status}`}>
                        {inc.status}
                      </span>
                    </td>
                    <td className="incident-date">
                      {format(new Date(inc.createdAt), 'MMM d, HH:mm')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        <section className="card breakdown-section">
          <h2>Severity Breakdown</h2>
          <div className="breakdown-list">
            {SEVERITY_ORDER.map((sev) => {
              const count = sev === 'open' || sev === 'resolved'
                ? counts[sev]
                : counts[sev];
              const total = incidents.length || 1;
              const pct = Math.round((count / total) * 100);
              return (
                <div key={sev} className="breakdown-item">
                  <div className="breakdown-meta">
                    <span className={`badge badge-${sev}`}>{sev}</span>
                    <span className="breakdown-count">{count}</span>
                  </div>
                  <div className="breakdown-bar-track">
                    <div
                      className={`breakdown-bar breakdown-bar--${sev}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
