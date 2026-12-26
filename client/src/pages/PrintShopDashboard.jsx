import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';

export default function PrintShopDashboard({ user, onLogout }) {
  const navigate = useNavigate();

  const [orders, setOrders] = useState([]);
  const [rowDrafts, setRowDrafts] = useState({});
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function loadOrders() {
    try {
      const res = await fetch('/api/printshop', { credentials: 'include' });
      if (res.ok) {
        const data = await res.json();
        setOrders(data.orders || []);
      }
    } catch (e) {}
  }

  // Load on mount + HTTP polling every 15 seconds (NO Socket.IO)
  useEffect(() => {
    loadOrders();
    const timer = setInterval(loadOrders, 15000);
    return () => clearInterval(timer);
  }, []);

  function getDraft(order) {
    return rowDrafts[order.print_id] || { status: order.status, token_input: '' };
  }

  function updateDraft(printId, field, value, fallbackStatus) {
    setRowDrafts((prev) => ({
      ...prev,
      [printId]: {
        status: prev[printId]?.status ?? fallbackStatus,
        token_input: prev[printId]?.token_input ?? '',
        [field]: value
      }
    }));
  }

  async function handleVerifyPayment(printId, action) {
    setMessage('');
    setError('');
    const res = await fetch('/api/printshop/verify-payment', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ print_id: printId, action })
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || 'Failed to update payment.');
    } else if (data.isErrorNotice) {
      setError(data.message);
    } else {
      setMessage(data.message);
    }
    loadOrders();
  }

  async function handleUpdateStatus(e, order) {
    e.preventDefault();
    setMessage('');
    setError('');
    const draft = getDraft(order);

    const res = await fetch('/api/printshop/update-status', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({
        print_id: order.print_id,
        status: draft.status,
        token_input: draft.token_input
      })
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || 'Failed to update status.');
    } else {
      setMessage(data.message);
      setRowDrafts((prev) => {
        const copy = { ...prev };
        delete copy[order.print_id];
        return copy;
      });
    }
    loadOrders();
  }

  async function logoutClick() {
    await onLogout();
    navigate('/login');
  }

  const pendingVerify = orders.filter((o) => o.payment_status === 'Verifying').length;
  const activeJobs = orders.filter((o) => o.status !== 'Collected').length;
  const completedJobs = orders.filter((o) => o.status === 'Collected').length;

  return (
    <div>
      <nav className="navbar navbar-dark bg-dark px-4 py-3 shadow-sm">
        <span className="navbar-brand fw-bold">
          <i className="bi bi-printer-fill text-info me-2" />
          CampusEase — Print Shop Operator
        </span>
        <div className="d-flex align-items-center gap-3 text-white">
          <span className="badge bg-info text-dark rounded-pill px-3 py-2">FIFO Queue: 1st Come → Top</span>
          <span className="small">
            Operator: <strong>{user.name}</strong>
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
            <div className="bento-card p-3 border-start border-4 border-warning">
              <small className="text-muted fw-bold">UPI Payments to Verify</small>
              <h3 className="fw-bold mb-0 mt-1 text-warning">{pendingVerify}</h3>
            </div>
          </div>
          <div className="col-md-4">
            <div className="bento-card p-3 border-start border-4 border-primary">
              <small className="text-muted fw-bold">Active Print Jobs in Queue</small>
              <h3 className="fw-bold mb-0 mt-1 text-primary">{activeJobs}</h3>
            </div>
          </div>
          <div className="col-md-4">
            <div className="bento-card p-3 border-start border-4 border-success">
              <small className="text-muted fw-bold">Collected &amp; Auto-Purged</small>
              <h3 className="fw-bold mb-0 mt-1 text-success">{completedJobs}</h3>
            </div>
          </div>
        </div>

        {/* FIFO Print Queue Table */}
        <div className="bento-card p-4">
          <div className="d-flex justify-content-between align-items-center mb-3">
            <h5 className="fw-bold mb-0">Incoming Student Print Queue (FIFO Order)</h5>
            <span className="badge bg-primary rounded-pill px-3">Total: {orders.length}</span>
          </div>

          {orders.length === 0 ? (
            <p className="text-muted text-center py-5 mb-0">No print jobs in the queue right now.</p>
          ) : (
            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0">
                <thead className="table-light small">
                  <tr>
                    <th>Queue #</th>
                    <th>Student</th>
                    <th>Document</th>
                    <th>Print Specs</th>
                    <th>UPI Verification</th>
                    <th>Status</th>
                    <th>Action &amp; 4-Digit PIN</th>
                  </tr>
                </thead>
                <tbody>
                  {orders.map((order, index) => {
                    const draft = getDraft(order);
                    return (
                      <tr
                        key={order.print_id}
                        className={index === 0 && order.status !== 'Collected' ? 'fifo-first-print' : ''}
                      >
                        <td className="fw-bold">
                          #{index + 1}
                          {index === 0 && order.status !== 'Collected' && (
                            <span className="badge bg-primary d-block mt-1">1st in FIFO</span>
                          )}
                        </td>
                        <td>
                          <div className="fw-bold small">{order.student_name}</div>
                          <small className="text-muted">
                            {order.phone} • {new Date(order.created_at).toLocaleTimeString()}
                          </small>
                        </td>
                        <td>
                          {order.file_path === 'PURGED' ? (
                            <>
                              <span className="badge bg-secondary">
                                <i className="bi bi-shield-check me-1" />
                                File Purged
                              </span>
                              <br />
                              <small className="text-muted">{order.file_name}</small>
                            </>
                          ) : (
                            <a href={`/uploads/${order.file_path}`} target="_blank" rel="noreferrer" className="btn btn-sm btn-outline-primary rounded-pill">
                              <i className="bi bi-file-earmark-arrow-down me-1" />
                              {order.file_name}
                            </a>
                          )}
                        </td>
                        <td className="small">
                          <strong>
                            {order.pages} pg × {order.copies}
                          </strong>{' '}
                          • {order.color_mode === 'color' ? 'Color' : 'B&W'}
                          <br />
                          <span className="text-muted">
                            {order.duplex === 'double' ? 'Back-to-Back' : 'Single'} • {order.paper_size} •{' '}
                            {order.binding === 'spiral' ? 'Spiral' : 'No Bind'}
                          </span>
                        </td>
                        <td>
                          {order.payment_status === 'Paid' ? (
                            <>
                              <span className="badge bg-success">Paid (₹{order.total_cost})</span>
                              <br />
                              <small className="text-muted mono">UTR: {order.payment_id}</small>
                            </>
                          ) : order.payment_status === 'Verifying' ? (
                            <>
                              <span className="badge bg-warning text-dark">Verify ₹{order.total_cost}</span>
                              <br />
                              <small className="fw-bold mono">UTR: {order.payment_id}</small>
                              <div className="d-flex gap-1 mt-1">
                                <button
                                  type="button"
                                  className="btn btn-sm btn-success py-0 px-2"
                                  onClick={() => handleVerifyPayment(order.print_id, 'approve')}
                                >
                                  Verify
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-sm btn-danger py-0 px-2"
                                  onClick={() => handleVerifyPayment(order.print_id, 'reject')}
                                >
                                  Reject
                                </button>
                              </div>
                            </>
                          ) : order.payment_status === 'Rejected' ? (
                            <span className="badge bg-danger">Rejected</span>
                          ) : (
                            <span className="badge bg-secondary">Unpaid (₹{order.total_cost})</span>
                          )}
                        </td>
                        <td>
                          <span
                            className={`badge rounded-pill ${
                              order.status === 'Ready' || order.status === 'Collected' ? 'bg-success' : 'bg-warning text-dark'
                            }`}
                          >
                            {order.status}
                          </span>
                        </td>
                        <td>
                          {order.payment_status === 'Paid' ? (
                            <form onSubmit={(e) => handleUpdateStatus(e, order)} className="d-flex flex-wrap gap-1">
                              <select
                                className="form-select form-select-sm rounded-3"
                                style={{ width: '115px' }}
                                value={draft.status}
                                onChange={(e) => updateDraft(order.print_id, 'status', e.target.value, order.status)}
                              >
                                <option value="Queued">Queued</option>
                                <option value="Printing">Printing</option>
                                <option value="Ready">Ready</option>
                                <option value="Collected">Collected</option>
                              </select>
                              <input
                                type="text"
                                className="form-control form-control-sm mono rounded-3"
                                placeholder="4-digit PIN"
                                maxLength={4}
                                style={{ width: '98px' }}
                                value={draft.token_input}
                                onChange={(e) => updateDraft(order.print_id, 'token_input', e.target.value, order.status)}
                              />
                              <button type="submit" className="btn btn-sm btn-success rounded-3 fw-bold">
                                Save
                              </button>
                            </form>
                          ) : (
                            <span className="text-muted small">Awaiting Payment</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
