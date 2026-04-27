import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { createIncident, getUploadUrl, uploadFileToS3 } from '../utils/api';
import './NewIncidentPage.css';

const SEVERITIES = ['critical', 'warning', 'low'];
const CATEGORIES = ['equipment_failure', 'chemical_spill', 'fire', 'injury', 'near_miss', 'security', 'environmental', 'other'];

export default function NewIncidentPage() {
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [attachment, setAttachment] = useState(null);

  const [form, setForm] = useState({
    title: '',
    description: '',
    severity: 'warning',
    category: 'other',
    location: '',
    injuriesReported: false,
    immediateActionTaken: '',
  });

  function set(field) {
    return (e) =>
      setForm((prev) => ({
        ...prev,
        [field]: e.target.type === 'checkbox' ? e.target.checked : e.target.value,
      }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      const incident = await createIncident({
        ...form,
        status: 'open',
        createdAt: new Date().toISOString(),
      });

      // Upload attachment if provided
      if (attachment && incident.id) {
        const { uploadUrl } = await getUploadUrl(incident.id, attachment.name, attachment.type);
        await uploadFileToS3(uploadUrl, attachment);
      }

      navigate(`/incidents/${incident.id}`);
    } catch (err) {
      setError(err.message || 'Failed to submit incident report.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="new-incident-page">
      <div className="page-header">
        <div>
          <h1 className="page-title">Report Incident</h1>
          <p className="page-subtitle">Submit a new safety incident report</p>
        </div>
      </div>

      {error && <div className="error-message" style={{ marginBottom: 20 }}>{error}</div>}

      <form onSubmit={handleSubmit} className="incident-form">
        <div className="form-section card">
          <h3 className="form-section-title">Incident Details</h3>

          <div className="form-group">
            <label>Title *</label>
            <input
              type="text"
              value={form.title}
              onChange={set('title')}
              placeholder="Brief description of the incident"
              required
            />
          </div>

          <div className="form-row">
            <div className="form-group">
              <label>Severity *</label>
              <select value={form.severity} onChange={set('severity')} required>
                {SEVERITIES.map((s) => (
                  <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label>Category *</label>
              <select value={form.category} onChange={set('category')} required>
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c.replace(/_/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase())}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="form-group">
            <label>Location *</label>
            <input
              type="text"
              value={form.location}
              onChange={set('location')}
              placeholder="Building, floor, or zone"
              required
            />
          </div>

          <div className="form-group">
            <label>Description</label>
            <textarea
              value={form.description}
              onChange={set('description')}
              rows={5}
              placeholder="Describe what happened in detail..."
            />
          </div>
        </div>

        <div className="form-section card">
          <h3 className="form-section-title">Response &amp; Actions</h3>

          <div className="form-group checkbox-group">
            <label className="checkbox-label">
              <input
                type="checkbox"
                checked={form.injuriesReported}
                onChange={set('injuriesReported')}
              />
              <span>Injuries have been reported</span>
            </label>
          </div>

          <div className="form-group">
            <label>Immediate Action Taken</label>
            <textarea
              value={form.immediateActionTaken}
              onChange={set('immediateActionTaken')}
              rows={3}
              placeholder="Describe any immediate steps already taken..."
            />
          </div>

          <div className="form-group">
            <label>Attach Evidence (Photo / Document)</label>
            <input
              type="file"
              accept="image/*,.pdf,.doc,.docx"
              onChange={(e) => setAttachment(e.target.files[0] || null)}
              className="file-input"
            />
            {attachment && (
              <span className="file-name">📎 {attachment.name}</span>
            )}
          </div>
        </div>

        <div className="form-actions">
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => navigate('/incidents')}
          >
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting ? 'Submitting...' : 'Submit Report'}
          </button>
        </div>
      </form>
    </div>
  );
}
