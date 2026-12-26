import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';

export default function StudentMedical({ user, onLogout }) {
  const navigate = useNavigate();

  const [medicalAlerts, setMedicalAlerts] = useState([]);
  const [campusLocation, setCampusLocation] = useState('Main Academic Block');
  const [description, setDescription] = useState('');

  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function loadAlerts() {
    try {
      const res = await fetch('/api/student/medical', { credentials: 'include' });
      if (res.ok) {
        const data = await res.json();
        setMedicalAlerts(data.medicalAlerts || []);
      }
    } catch (e) {}
  }

  // Load on mount + HTTP polling every 10 seconds (NO Socket.IO)
  useEffect(() => {
    loadAlerts();
    const timer = setInterval(loadAlerts, 10000);
    return () => clearInterval(timer);
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    setMessage('');
    setError('');
    setSubmitting(true);

    try {
      const res = await fetch('/api/medical/alert', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ campus_location: campusLocation, description })
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error || 'Failed to send emergency alert.');
      } else {
        setMessage(data.message);
        setDescription('');
        await loadAlerts();
      }
    } catch (err) {
      setError('Failed to send emergency alert.');
    }
    setSubmitting(false);
  }

  async function logoutClick() {
    await onLogout();
    navigate('/login');
  }

  return (
    <div>
      <nav className="navbar navbar-dark nex-nav-medical px-4 py-3 sticky-top">
        <div className="d-flex align-items-center gap-3">
          <Link to="/student" className="btn btn-light btn-sm fw-bold rounded-pill px-3">
            <i className="bi bi-arrow-left me-1" /> All Services
          </Link>
          <span className="navbar-brand fw-bold mb-0">
            <i className="bi bi-heart-pulse-fill me-2" />
            NexPick — Campus Medical SOS
          </span>
        </div>
        <div className="d-flex align-items-center gap-3 text-white">
          <span className="small d-none d-sm-inline">
            Hi, <strong>{user.name}</strong>
          </span>
          <button onClick={logoutClick} className="btn btn-outline-light btn-sm rounded-pill px-3">
            Logout
          </button>
        </div>
      </nav>

      <div className="container my-4">
        {message && (
          <div className="alert alert-success alert-dismissible fade show rounded-4 fw-semibold">
            <i className="bi bi-check-circle-fill me-1" /> {message}
            <button type="button" className="btn-close" onClick={() => setMessage('')} />
          </div>
        )}
        {error && (
          <div className="alert alert-danger alert-dismissible fade show rounded-4 fw-semibold">
            <i className="bi bi-exclamation-octagon-fill me-1" /> {error}
            <button type="button" className="btn-close" onClick={() => setError('')} />
          </div>
        )}

        <div className="row g-4">
          {/* Trigger SOS Alert */}
          <div className="col-lg-5">
            <div className="bento-card border-danger border-2 p-4 h-100">
              <div className="d-flex align-items-center gap-3 mb-3">
                <span
                  className="bg-danger text-white rounded-circle d-inline-flex align-items-center justify-content-center sos-pulse"
                  style={{ width: '48px', height: '48px', fontSize: '1.3rem' }}
                >
                  <i className="bi bi-exclamation-triangle-fill" />
                </span>
                <div>
                  <h5 className="fw-bold text-danger mb-0">Trigger Emergency Alert</h5>
                  <small className="text-muted">Notifies Campus Health Staff immediately</small>
                </div>
              </div>

              <form onSubmit={handleSubmit}>
                <div className="mb-3">
                  <label className="form-label small fw-bold">Your Current Campus Block</label>
                  <select
                    className="form-select rounded-3 border-danger"
                    value={campusLocation}
                    onChange={(e) => setCampusLocation(e.target.value)}
                    required
                  >
                    <option value="Main Academic Block">Main Academic Block</option>
                    <option value="CSE & AI Lab Complex">CSE &amp; AI Lab Complex</option>
                    <option value="Central Library">Central Library</option>
                    <option value="College Canteen Area">College Canteen Area</option>
                    <option value="Sports Complex / Ground">Sports Complex / Ground</option>
                    <option value="Hostel Block">Hostel Block</option>
                  </select>
                </div>

                <div className="mb-4">
                  <label className="form-label small fw-bold">Symptoms / Emergency Note (Optional)</label>
                  <textarea
                    rows="3"
                    className="form-control rounded-3"
                    placeholder="e.g. Dizziness, sprain, high fever — need first aid kit"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                  />
                </div>

                <button type="submit" className="btn btn-danger w-100 fw-bold py-2 rounded-3 sos-pulse" disabled={submitting}>
                  <i className="bi bi-broadcast me-1" /> {submitting ? 'SENDING ALERT...' : 'SEND EMERGENCY SOS ALERT'}
                </button>
              </form>
            </div>
          </div>

          {/* Alert History */}
          <div className="col-lg-7">
            <div className="bento-card p-4 h-100">
              <div className="d-flex justify-content-between align-items-center mb-3">
                <h5 className="fw-bold mb-0">My Emergency Alert History</h5>
                <span className="badge bg-danger rounded-pill px-3">{medicalAlerts.length} Alerts</span>
              </div>

              {medicalAlerts.length === 0 ? (
                <div className="text-center py-5 text-muted">
                  <i className="bi bi-shield-plus display-4 text-danger opacity-50" />
                  <p className="mt-2 mb-0">
                    No emergency alerts sent. Use the panel on the left if you need urgent medical help.
                  </p>
                </div>
              ) : (
                <div className="table-responsive">
                  <table className="table align-middle mb-0">
                    <thead className="table-light small">
                      <tr>
                        <th>#ID</th>
                        <th>Location</th>
                        <th>Details</th>
                        <th>Time</th>
                        <th>Medical Response</th>
                      </tr>
                    </thead>
                    <tbody>
                      {medicalAlerts.map((a) => (
                        <tr key={a.alert_id} className={a.status === 'Active' ? 'table-danger' : ''}>
                          <td className="fw-bold">#{a.alert_id}</td>
                          <td>
                            <span className="badge bg-dark rounded-pill px-3">{a.campus_location}</span>
                          </td>
                          <td className="small">{a.description}</td>
                          <td className="small">{new Date(a.created_at).toLocaleTimeString()}</td>
                          <td>
                            {a.status === 'Active' ? (
                              <span className="badge bg-danger rounded-pill">Alert Sent (Standby)</span>
                            ) : a.status === 'Dispatched' ? (
                              <span className="badge bg-warning text-dark rounded-pill">First Aid Dispatched</span>
                            ) : (
                              <span className="badge bg-success rounded-pill">Resolved</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
