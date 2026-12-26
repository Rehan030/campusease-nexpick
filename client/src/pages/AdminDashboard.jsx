import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';

export default function AdminDashboard({ user, onLogout }) {
  const navigate = useNavigate();

  const [users, setUsers] = useState([]);
  const [merchantUpi, setMerchantUpi] = useState('Configured in server.js');
  const [roleDrafts, setRoleDrafts] = useState({});
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function loadAdminData() {
    try {
      const res = await fetch('/api/admin', { credentials: 'include' });
      if (res.ok) {
        const data = await res.json();
        setUsers(data.users || []);
        if (data.merchantUpi) setMerchantUpi(data.merchantUpi);
      }
    } catch (e) {}
  }

  // Load on mount + HTTP polling every 15 seconds (NO Socket.IO)
  useEffect(() => {
    loadAdminData();
    const timer = setInterval(loadAdminData, 15000);
    return () => clearInterval(timer);
  }, []);

  async function handleApprove(userId, action) {
    setMessage('');
    setError('');
    const res = await fetch('/api/admin/approve-user', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ user_id: userId, action })
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || 'Failed to update approval status.');
    } else {
      setMessage(data.message);
    }
    loadAdminData();
  }

  async function handleRoleSave(e, u) {
    e.preventDefault();
    setMessage('');
    setError('');
    const newRole = roleDrafts[u.user_id] ?? u.role;

    const res = await fetch('/api/admin/update-role', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ user_id: u.user_id, role: newRole })
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || 'Failed to update user role.');
    } else {
      setMessage(data.message);
      setRoleDrafts((prev) => {
        const copy = { ...prev };
        delete copy[u.user_id];
        return copy;
      });
    }
    loadAdminData();
  }

  async function logoutClick() {
    await onLogout();
    navigate('/login');
  }

  const pendingCount = users.filter((u) => u.approval_status === 'Pending').length;
  const adminCount = users.filter((u) => u.role === 'admin' && u.approval_status === 'Approved').length;
  const studentCount = users.filter((u) => u.role === 'student').length;

  return (
    <div>
      <nav className="navbar navbar-dark bg-dark px-4 py-3 shadow-sm">
        <span className="navbar-brand fw-bold">
          <i className="bi bi-shield-fill-check text-primary me-2" />
          NexPick — Administrator Console
        </span>
        <div className="d-flex align-items-center gap-3 text-white">
          <span className="small">
            Admin: <strong>{user.name}</strong>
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

        {/* KPI Cards */}
        <div className="row g-3 mb-4">
          <div className="col-md-3">
            <div className="bento-card p-3 border-start border-4 border-warning">
              <small className="text-muted fw-bold">Pending Approvals</small>
              <h3 className="fw-bold mb-0 mt-1 text-warning">{pendingCount}</h3>
            </div>
          </div>
          <div className="col-md-3">
            <div className="bento-card p-3 border-start border-4 border-danger">
              <small className="text-muted fw-bold">Active Admins (Max 5)</small>
              <h3 className="fw-bold mb-0 mt-1 text-danger">{adminCount} / 5</h3>
            </div>
          </div>
          <div className="col-md-3">
            <div className="bento-card p-3 border-start border-4 border-primary">
              <small className="text-muted fw-bold">Registered Students</small>
              <h3 className="fw-bold mb-0 mt-1 text-primary">{studentCount}</h3>
            </div>
          </div>
          <div className="col-md-3">
            <div className="bento-card p-3 border-start border-4 border-dark">
              <small className="text-muted fw-bold">Receiver UPI ID</small>
              <div className="fw-bold mt-2 mono text-dark small text-truncate">{merchantUpi}</div>
            </div>
          </div>
        </div>

        <div className="bento-card p-4">
          <div className="d-flex justify-content-between align-items-center mb-3">
            <h5 className="fw-bold mb-0">Account Approvals &amp; Role Governance</h5>
            <span className="badge bg-primary rounded-pill px-3">Total Users: {users.length}</span>
          </div>

          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead className="table-light small">
                <tr>
                  <th>#ID</th>
                  <th>User Details</th>
                  <th>Requested Role</th>
                  <th>Approval Status</th>
                  <th>Approve / Reject</th>
                  <th>Change Role</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.user_id} className={u.approval_status === 'Pending' ? 'pending-row' : ''}>
                    <td className="fw-bold">#{u.user_id}</td>
                    <td>
                      <div className="fw-bold small">{u.name}</div>
                      <small className="text-muted">
                        {u.email} • {u.phone}
                      </small>
                    </td>
                    <td>
                      <span className={`badge ${u.role === 'admin' ? 'bg-danger' : 'bg-info text-dark'} rounded-pill text-uppercase px-3`}>
                        {u.role}
                      </span>
                    </td>
                    <td>
                      {u.approval_status === 'Approved' ? (
                        <span className="badge bg-success rounded-pill">
                          <i className="bi bi-check-circle me-1" />
                          Approved
                        </span>
                      ) : u.approval_status === 'Pending' ? (
                        <span className="badge bg-warning text-dark rounded-pill">
                          <i className="bi bi-hourglass-split me-1" />
                          Pending Approval
                        </span>
                      ) : (
                        <span className="badge bg-danger rounded-pill">
                          <i className="bi bi-x-circle me-1" />
                          Rejected
                        </span>
                      )}
                    </td>
                    <td>
                      {u.role !== 'student' ? (
                        <div className="d-flex gap-1">
                          {u.approval_status !== 'Approved' && (
                            <button
                              type="button"
                              className="btn btn-sm btn-success rounded-3 fw-bold"
                              onClick={() => handleApprove(u.user_id, 'approve')}
                            >
                              Approve
                            </button>
                          )}
                          {u.approval_status !== 'Rejected' && (
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-danger rounded-3"
                              onClick={() => handleApprove(u.user_id, 'reject')}
                            >
                              Reject
                            </button>
                          )}
                        </div>
                      ) : (
                        <span className="text-muted small">Auto-Approved</span>
                      )}
                    </td>
                    <td>
                      <form onSubmit={(e) => handleRoleSave(e, u)} className="d-flex gap-1" style={{ maxWidth: '240px' }}>
                        <select
                          className="form-select form-select-sm rounded-3"
                          value={roleDrafts[u.user_id] ?? u.role}
                          onChange={(e) => setRoleDrafts((prev) => ({ ...prev, [u.user_id]: e.target.value }))}
                        >
                          <option value="student">Student</option>
                          <option value="printshop">Print Shop</option>
                          <option value="canteen">Canteen Staff</option>
                          <option value="medical">Medical Staff</option>
                          <option value="admin">Admin</option>
                        </select>
                        <button type="submit" className="btn btn-sm btn-primary rounded-3 fw-bold">
                          Save
                        </button>
                      </form>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
