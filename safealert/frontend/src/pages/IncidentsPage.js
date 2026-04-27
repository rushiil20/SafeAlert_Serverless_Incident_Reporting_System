import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { fetchIncidents, deleteIncident } from '../utils/api';
import { format } from 'date-fns';
import './IncidentsPage.css';

const SEVERITIES = ['all', 'critical', 'warning', 'open', 'resolved'];

export default function IncidentsPage() {
  const [incidents, setIncidents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');

  useEffect(() => {
    fetchIncidents()
      .then(setIncidents)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  async function handleDelete(id) {
    if (!window.confirm('Delete this incident?')) return;
    await deleteIncident(id);
    setIncidents((prev) => prev.filter((i) => i.id !== id));
  }

  const filtered = incidents.filter((inc) => {
    const matchFilter =
      filter === 'all' || inc.severity === filter || inc.status === filter;
    const matchSearch =
      !search ||
      inc.title.toLowerCase().includes(search.toLowerCase()) ||
      inc.location?.toLowerCase().includes(search.toLowerCase());
    return matchFilter && matchSearch;
  });

  if (loading) return <div className="loading-screen">Loading incidents...</div>;

  return (
    <div className="incidents-page">
      <div className="page-header">
        <div>
          <h1 className="page-title">Incidents</h1>
          <p className="page-subtitle">{incidents.length} total records</p>
        </div>
        <Link to="/incidents/new" className="btn btn-primary">
          + Report New
        </Link>
      </div>

      <div className="incidents-toolbar">
        <input
          type="search"
          className="search-input"
          placeholder="Search by title or location…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <div className="filter-tabs">
          {SEVERITIES.map((s) => (
            <button
              key={s}
              className={`filter-tab ${filter === s ? 'filter-tab--active' : ''}`}
              onClick={() => setFilter(s)}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="card">
          <p className="empty-state">No incidents match your filters.</p>
        </div>
      ) : (
        <div className="incidents-list">
          {filtered.map((inc) => (
            <div key={inc.id} className="incident-row card">
              <div className="incident-row-main">
                <div className="incident-row-top">
                  <Link to={`/incidents/${inc.id}`} className="incident-row-title">
                    {inc.title}
                  </Link>
                  <span className={`badge badge-${inc.severity}`}>{inc.severity}</span>
                  <span className={`badge badge-${inc.status}`}>{inc.status}</span>
                </div>
                <div className="incident-row-meta">
                  <span>📍 {inc.location || 'Unknown location'}</span>
                  <span>🕐 {format(new Date(inc.createdAt), 'MMM d, yyyy · HH:mm')}</span>
                  {inc.reportedBy && <span>👤 {inc.reportedBy}</span>}
                </div>
                {inc.description && (
                  <p className="incident-row-desc">{inc.description}</p>
                )}
              </div>
              <div className="incident-row-actions">
                <Link to={`/incidents/${inc.id}`} className="btn btn-ghost">
                  View
                </Link>
                <button
                  className="btn btn-danger"
                  onClick={() => handleDelete(inc.id)}
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
