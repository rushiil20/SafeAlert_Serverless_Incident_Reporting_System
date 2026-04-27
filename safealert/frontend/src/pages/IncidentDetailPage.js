import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { fetchIncidentById, updateIncident, deleteIncident } from '../utils/api';
import { format } from 'date-fns';
import './IncidentDetailPage.css';

const STATUS_OPTIONS = ['open', 'in_progress', 'resolved', 'closed'];

export default function IncidentDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [incident, setIncident] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState('');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    fetchIncidentById(id)
      .then((data) => {
        setIncident(data);
        setStatus(data.status);
        setNotes(data.resolutionNotes || '');
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [id]);

  async function handleSave() {
    setSaving(true);
    try {
      const updated = await updateIncident(id, { status, resolutionNotes: notes });
      setIncident(updated);
    } catch (err) {
      console.error(err);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!window.confirm('Permanently delete this incident?')) return;
    await deleteIncident(id);
    navigate('/incidents');
  }

  if (loading) return <div className="loading-screen">Loading incident...</div>;
  if (!incident) return <div className="loading-screen">Incident not found.</div>;

  return (
    <div className="detail-page">
      <div className="detail-header">
        <button className="btn btn-ghost back-btn" onClick={() => navigate(-1)}>
          ← Back
        </button>
        <div className="detail-badges">
          <span className={`badge badge-${incident.severity}`}>{incident.severity}</span>
          <span className={`badge badge-${incident.status}`}>{incident.status}</span>
        </div>
        <button className="btn btn-danger" onClick={handleDelete}>Delete</button>
      </div>

      <div className="detail-body">
        <div className="detail-main">
          <div className="card detail-card">
            <h1 className="detail-title">{incident.title}</h1>
            <div className="detail-meta">
              <span>📍 {incident.location || '—'}</span>
              <span>📁 {incident.category?.replace(/_/g, ' ')}</span>
              <span>🕐 {format(new Date(incident.createdAt), 'MMMM d, yyyy at HH:mm')}</span>
              {incident.reportedBy && <span>👤 {incident.reportedBy}</span>}
            </div>

            {incident.injuriesReported && (
              <div className="injury-alert">
                ⚠ Injuries have been reported for this incident
              </div>
            )}

            {incident.description && (
              <div className="detail-section">
                <h3>Description</h3>
                <p>{incident.description}</p>
              </div>
            )}

            {incident.immediateActionTaken && (
              <div className="detail-section">
                <h3>Immediate Action Taken</h3>
                <p>{incident.immediateActionTaken}</p>
              </div>
            )}

            {incident.attachments && incident.attachments.length > 0 && (
              <div className="detail-section">
                <h3>Attachments</h3>
                <div className="attachment-list">
                  {incident.attachments.map((att) => (
                    <a key={att.key} href={att.url} className="attachment-link" target="_blank" rel="noreferrer">
                      📎 {att.fileName}
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        <aside className="detail-sidebar">
          <div className="card">
            <h3 className="sidebar-section-title">Update Status</h3>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              style={{ marginBottom: 12 }}
            >
              {STATUS_OPTIONS.map((s) => (
                <option key={s} value={s}>
                  {s.replace('_', ' ').replace(/\b\w/g, (l) => l.toUpperCase())}
                </option>
              ))}
            </select>

            <label className="form-group" style={{ gap: 6 }}>
              <span style={{ fontSize: 11, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', textTransform: 'uppercase', letterSpacing: '0.07em' }}>
                Resolution Notes
              </span>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={4}
                placeholder="Add resolution details..."
              />
            </label>

            <button
              className="btn btn-primary"
              onClick={handleSave}
              disabled={saving}
              style={{ width: '100%', justifyContent: 'center', marginTop: 4 }}
            >
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>

          <div className="card incident-id-card">
            <span className="sidebar-section-title">Incident ID</span>
            <code className="incident-id-code">{incident.id}</code>
          </div>
        </aside>
      </div>
    </div>
  );
}
