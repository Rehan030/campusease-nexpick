import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';

export default function CanteenDashboard({ user, onLogout }) {
  const navigate = useNavigate();

  const [menuItems, setMenuItems] = useState([]);
  const [foodOrders, setFoodOrders] = useState([]);
  const [rowDrafts, setRowDrafts] = useState({});

  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState('Breakfast');
  const [newPrice, setNewPrice] = useState('');

  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function loadData() {
    try {
      const res = await fetch('/api/canteen', { credentials: 'include' });
      if (res.ok) {
        const data = await res.json();
        setMenuItems(data.menuItems || []);
        setFoodOrders(data.foodOrders || []);
      }
    } catch (e) {}
  }

  // Load on mount + HTTP polling every 15 seconds (NO Socket.IO)
  useEffect(() => {
    loadData();
    const timer = setInterval(loadData, 15000);
    return () => clearInterval(timer);
  }, []);

  function getDraft(order) {
    return rowDrafts[order.order_id] || { status: order.status, token_input: '' };
  }

  function updateDraft(orderId, field, value, fallbackStatus) {
    setRowDrafts((prev) => ({
      ...prev,
      [orderId]: {
        status: prev[orderId]?.status ?? fallbackStatus,
        token_input: prev[orderId]?.token_input ?? '',
        [field]: value
      }
    }));
  }

  async function handleAddItem(e) {
    e.preventDefault();
    setMessage('');
    setError('');
    const res = await fetch('/api/canteen/add-item', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ name: newName, category: newCategory, price: newPrice })
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || 'Failed to add menu item.');
    } else {
      setMessage(data.message);
      setNewName('');
      setNewPrice('');
      loadData();
    }
  }

  async function handleToggleItem(itemId) {
    setMessage('');
    setError('');
    const res = await fetch('/api/canteen/toggle-item', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ item_id: itemId })
    });
    const data = await res.json();
    if (!res.ok) setError(data.error || 'Failed to update stock.');
    else setMessage(data.message);
    loadData();
  }

  async function handleVerifyPayment(orderId, action) {
    setMessage('');
    setError('');
    const res = await fetch('/api/canteen/verify-payment', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ order_id: orderId, action })
    });
    const data = await res.json();
    if (!res.ok) setError(data.error || 'Failed to update payment.');
    else if (data.isErrorNotice) setError(data.message);
    else setMessage(data.message);
    loadData();
  }

  async function handleUpdateOrder(e, order) {
    e.preventDefault();
    setMessage('');
    setError('');
    const draft = getDraft(order);

    const res = await fetch('/api/canteen/update-order', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({
        order_id: order.order_id,
        status: draft.status,
        token_input: draft.token_input
      })
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || 'Failed to update order.');
    } else {
      setMessage(data.message);
      setRowDrafts((prev) => {
        const copy = { ...prev };
        delete copy[order.order_id];
        return copy;
      });
    }
    loadData();
  }

  async function logoutClick() {
    await onLogout();
    navigate('/login');
  }

  const pendingVerify = foodOrders.filter((o) => o.payment_status === 'Verifying').length;
  const activeOrders = foodOrders.filter((o) => o.status !== 'Collected').length;
  const inStockCount = menuItems.filter((m) => m.is_available).length;

  return (
    <div>
      <nav className="navbar navbar-dark bg-success px-4 py-3 shadow-sm">
        <span className="navbar-brand fw-bold">
          <i className="bi bi-cup-hot-fill me-2" />
          CampusEase — Canteen Staff
        </span>
        <div className="d-flex align-items-center gap-3 text-white">
          <span className="badge bg-light text-success rounded-pill px-3 py-2">FIFO Queue: 1st Come → Top</span>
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
            <div className="bento-card p-3 border-start border-4 border-warning">
              <small className="text-muted fw-bold">UPI Payments to Verify</small>
              <h3 className="fw-bold mb-0 mt-1 text-warning">{pendingVerify}</h3>
            </div>
          </div>
          <div className="col-md-4">
            <div className="bento-card p-3 border-start border-4 border-success">
              <small className="text-muted fw-bold">Active Food Pre-Orders</small>
              <h3 className="fw-bold mb-0 mt-1 text-success">{activeOrders}</h3>
            </div>
          </div>
          <div className="col-md-4">
            <div className="bento-card p-3 border-start border-4 border-primary">
              <small className="text-muted fw-bold">Menu Items In Stock</small>
              <h3 className="fw-bold mb-0 mt-1 text-primary">
                {inStockCount} / {menuItems.length}
              </h3>
            </div>
          </div>
        </div>

        <div className="row g-4">
          {/* Left: Add & Toggle Menu */}
          <div className="col-lg-4">
            <div className="bento-card p-4 mb-4">
              <h6 className="fw-bold mb-3">
                <i className="bi bi-plus-circle-fill text-success me-1" /> Add Menu Dish
              </h6>
              <form onSubmit={handleAddItem}>
                <div className="mb-2">
                  <input
                    type="text"
                    className="form-control rounded-3"
                    placeholder="Dish Name (e.g. Vada Pav)"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    required
                  />
                </div>
                <div className="row g-2 mb-3">
                  <div className="col-6">
                    <select className="form-select rounded-3" value={newCategory} onChange={(e) => setNewCategory(e.target.value)}>
                      <option value="Breakfast">Breakfast</option>
                      <option value="Snacks">Snacks</option>
                      <option value="Lunch">Lunch</option>
                      <option value="Beverages">Beverages</option>
                    </select>
                  </div>
                  <div className="col-6">
                    <input
                      type="number"
                      step="0.5"
                      className="form-control rounded-3"
                      placeholder="Price (₹)"
                      value={newPrice}
                      onChange={(e) => setNewPrice(e.target.value)}
                      required
                    />
                  </div>
                </div>
                <button type="submit" className="btn btn-success w-100 fw-bold rounded-3">
                  + Add to Live Menu
                </button>
              </form>
            </div>

            <div className="bento-card p-4">
              <h6 className="fw-bold mb-3">Live Stock Toggle</h6>
              <div className="table-responsive">
                <table className="table table-sm align-middle mb-0">
                  <thead className="table-light small">
                    <tr>
                      <th>Dish</th>
                      <th>Price</th>
                      <th>Stock</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {menuItems.map((item) => (
                      <tr key={item.item_id}>
                        <td>
                          <div className="fw-bold small">{item.name}</div>
                          <small className="text-muted">{item.category}</small>
                        </td>
                        <td className="mono small fw-bold">₹{item.price}</td>
                        <td>
                          <span className={`badge rounded-pill ${item.is_available ? 'bg-success' : 'bg-danger'}`}>
                            {item.is_available ? 'In Stock' : 'Sold Out'}
                          </span>
                        </td>
                        <td>
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-secondary rounded-pill py-0 px-2"
                            onClick={() => handleToggleItem(item.item_id)}
                          >
                            Toggle
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Right: FIFO Pre-Orders */}
          <div className="col-lg-8">
            <div className="bento-card p-4">
              <div className="d-flex justify-content-between align-items-center mb-3">
                <h5 className="fw-bold mb-0">Incoming Break-Slot Pre-Orders</h5>
                <span className="badge bg-success rounded-pill px-3">Total: {foodOrders.length}</span>
              </div>

              {foodOrders.length === 0 ? (
                <p className="text-muted text-center py-5 mb-0">No student pre-orders yet.</p>
              ) : (
                <div className="table-responsive">
                  <table className="table table-hover align-middle mb-0">
                    <thead className="table-light small">
                      <tr>
                        <th>Queue #</th>
                        <th>Student</th>
                        <th>Dish &amp; Slot</th>
                        <th>UPI Verification</th>
                        <th>Status</th>
                        <th>Action &amp; 4-Digit PIN</th>
                      </tr>
                    </thead>
                    <tbody>
                      {foodOrders.map((o, index) => {
                        const draft = getDraft(o);
                        return (
                          <tr
                            key={o.order_id}
                            className={index === 0 && o.status !== 'Collected' ? 'fifo-first-canteen' : ''}
                          >
                            <td className="fw-bold">
                              #{index + 1}
                              {index === 0 && o.status !== 'Collected' && (
                                <span className="badge bg-success d-block mt-1">1st</span>
                              )}
                            </td>
                            <td>
                              <div className="fw-bold small">{o.student_name}</div>
                              <small className="text-muted">{o.phone}</small>
                            </td>
                            <td>
                              <div className="fw-bold small">
                                {o.item_name} × {o.quantity}
                              </div>
                              <span className="badge bg-info text-dark">{o.pickup_slot}</span>
                            </td>
                            <td>
                              {o.payment_status === 'Paid' ? (
                                <>
                                  <span className="badge bg-success">Paid (₹{o.total_cost})</span>
                                  <br />
                                  <small className="text-muted mono">UTR: {o.payment_id}</small>
                                </>
                              ) : o.payment_status === 'Verifying' ? (
                                <>
                                  <span className="badge bg-warning text-dark">Verify ₹{o.total_cost}</span>
                                  <br />
                                  <small className="fw-bold mono">UTR: {o.payment_id}</small>
                                  <div className="d-flex gap-1 mt-1">
                                    <button
                                      type="button"
                                      className="btn btn-sm btn-success py-0 px-2"
                                      onClick={() => handleVerifyPayment(o.order_id, 'approve')}
                                    >
                                      Verify
                                    </button>
                                    <button
                                      type="button"
                                      className="btn btn-sm btn-danger py-0 px-2"
                                      onClick={() => handleVerifyPayment(o.order_id, 'reject')}
                                    >
                                      Reject
                                    </button>
                                  </div>
                                </>
                              ) : o.payment_status === 'Rejected' ? (
                                <span className="badge bg-danger">Rejected</span>
                              ) : (
                                <span className="badge bg-secondary">Unpaid (₹{o.total_cost})</span>
                              )}
                            </td>
                            <td>
                              <span
                                className={`badge rounded-pill ${
                                  o.status === 'Ready' || o.status === 'Collected' ? 'bg-success' : 'bg-warning text-dark'
                                }`}
                              >
                                {o.status}
                              </span>
                            </td>
                            <td>
                              {o.payment_status === 'Paid' ? (
                                <form onSubmit={(e) => handleUpdateOrder(e, o)} className="d-flex flex-wrap gap-1">
                                  <select
                                    className="form-select form-select-sm rounded-3"
                                    style={{ width: '115px' }}
                                    value={draft.status}
                                    onChange={(e) => updateDraft(o.order_id, 'status', e.target.value, o.status)}
                                  >
                                    <option value="Queued">Queued</option>
                                    <option value="Preparing">Preparing</option>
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
                                    onChange={(e) => updateDraft(o.order_id, 'token_input', e.target.value, o.status)}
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
      </div>
    </div>
  );
}
