import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';

export default function MedicalDashboard({ user, onLogout }) {
  const navigate = useNavigate();

  const [alerts, setAlerts] = useState([]);
  const [statusDrafts, setStatusDrafts] = useState({});
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function loadAlerts() {
    try {
      const res = await fetch('/api/medical', { credentials: 'include' });
      if (res.ok) {
        const data = await res.json();
        setAlerts(data.alerts || []);
      }
    } catch (e) {}
  }

  // Load on mount + HTTP polling every 10 seconds (NO Socket.IO)
  useEffect(() => {
    loadAlerts();
    const timer = setInterval(loadAlerts, 10000);
    return () => clearInterval(timer);
  }, []);

  async function handleUpdate(e, alertItem) {
    e.preventDefault();
    setMessage('');
    setError('');
    const newStatus = statusDrafts[alertItem.alert_id] ?? alertItem.status;

    const res = await fetch('/api/medical/update-status', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ alert_id: alertItem.alert_id, status: newStatus })
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || 'Failed to update emergency alert.');
    } else {
      setMessage(data.message);
      setStatusDrafts((prev) => {
        const copy = { ...prev };
        delete copy[alertItem.alert_id];
        return copy;
      });
    }
    loadAlerts();
  }

  async function logoutClick() {
    await onLogout();
    navigate('/login');
  }

  const activeCount = alerts.filter((a) => a.status === 'Active').length;
  const dispatchedCount = alerts.filter((a) => a.status === 'Dispatched').length;
  const resolvedCount = alerts.filter((a) => a.status === 'Resolved').length;

  return (
    <div>
      <nav className="navbar navbar-dark bg-danger px-4 py-3 shadow-sm">
        <span className="navbar-brand fw-bold">
          <i className="bi bi-heart-pulse-fill me-2" />
          CampusEase — Campus Health &amp; Medical Centre
        </span>
        <div className="d-flex align-items-center gap-3 text-white">
          <span className="badge bg-white text-danger rounded-pill px-3 py-2">Live Radar: ON</span>
          <span className="small">
            Staff: <strong>{user.name}</strong>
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
            <i className="bi bi-exclamation-triangle-fill me-1" /> {error}
            <button type="button" className="btn-close" onClick={() => setError('')} />
          </div>
        )}

        {/* KPI Cards */}
        <div className="row g-3 mb-4">
          <div className="col-md-4">
            <div className="bento-card p-3 border-start border-4 border-danger">
              <small className="text-muted fw-bold">Active SOS Emergencies</small>
              <h3 className="fw-bold mb-0 mt-1 text-danger">{activeCount}</h3>
            </div>
          </div>
          <div className="col-md-4">
            <div className="bento-card p-3 border-start border-4 border-warning">
              <small className="text-muted fw-bold">First Aid Dispatched</small>
              <h3 className="fw-bold mb-0 mt-1 text-warning">{dispatchedCount}</h3>
            </div>
          </div>
          <div className="col-md-4">
            <div className="bento-card p-3 border-start border-4 border-success">
              <small className="text-muted fw-bold">Resolved Cases</small>
              <h3 className="fw-bold mb-0 mt-1 text-success">{resolvedCount}</h3>
            </div>
          </div>
        </div>

        <div className="bento-card p-4">
          <div className="d-flex justify-content-between align-items-center mb-3">
            <h5 className="fw-bold text-danger mb-0">Live Campus Emergency Alerts</h5>
            <span className="badge bg-danger rounded-pill px-3">Total: {alerts.length}</span>
          </div>

          {alerts.length === 0 ? (
            <p className="text-muted text-center py-5 mb-0">No emergency medical alerts reported.</p>
          ) : (
            <div className="table-responsive">
              <table className="table align-middle mb-0">
                <thead className="table-light small">
                  <tr>
                    <th>#ID</th>
                    <th>Student &amp; Contact</th>
                    <th>Campus Block</th>
                    <th>Reported Note</th>
                    <th>Time</th>
                    <th>Status</th>
                    <th>Dispatch Action</th>
                  </tr>
                </thead>
                <tbody>
                  {alerts.map((a) => (
                    <tr key={a.alert_id} className={a.status === 'Active' ? 'sos-active-row' : ''}>
                      <td className="fw-bold">#{a.alert_id}</td>
                      <td>
                        <div className="fw-bold">{a.student_name}</div>
                        <small className="text-muted">
                          <i className="bi bi-telephone-fill text-danger me-1" />
                          {a.phone}
                        </small>
                      </td>
                      <td>
                        <span className="badge bg-dark rounded-pill px-3 py-2">{a.campus_location}</span>
                      </td>
                      <td>{a.description}</td>
                      <td className="small">{new Date(a.created_at).toLocaleTimeString()}</td>
                      <td>
                        {a.status === 'Active' ? (
                          <span className="badge bg-danger rounded-pill">ACTIVE SOS</span>
                        ) : a.status === 'Dispatched' ? (
                          <span className="badge bg-warning text-dark rounded-pill">Dispatched</span>
                        ) : (
                          <span className="badge bg-success rounded-pill">Resolved</span>
                        )}
                      </td>
                      <td>
                        <form onSubmit={(e) => handleUpdate(e, a)} className="d-flex gap-1">
                          <select
                            className="form-select form-select-sm rounded-3"
                            value={statusDrafts[a.alert_id] ?? a.status}
                            onChange={(e) =>
                              setStatusDrafts((prev) => ({ ...prev, [a.alert_id]: e.target.value }))
                            }
                          >
                            <option value="Active">Active</option>
                            <option value="Dispatched">Dispatched</option>
                            <option value="Resolved">Resolved</option>
                          </select>
                          <button type="submit" className="btn btn-sm btn-danger rounded-3 fw-bold">
                            Update
                          </button>
                        </form>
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
  );
}
