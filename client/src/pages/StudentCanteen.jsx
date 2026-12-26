import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';

const FOOD_PHOTOS = {
  'Masala Dosa': 'https://images.unsplash.com/photo-1668236543090-82eba5ee5976?auto=format&fit=crop&w=500&q=75',
  'Idli Vada Combo': 'https://images.unsplash.com/photo-1589301760014-d929f3979dbc?auto=format&fit=crop&w=500&q=75',
  'Veg Puff': 'https://images.unsplash.com/photo-1601050690597-df0568f70950?auto=format&fit=crop&w=500&q=75',
  'Paneer Grilled Sandwich': 'https://images.unsplash.com/photo-1528735602780-2552fd46c7af?auto=format&fit=crop&w=500&q=75',
  'Cold Coffee': 'https://images.unsplash.com/photo-1461023058943-07fcbe16d735?auto=format&fit=crop&w=500&q=75'
};

const FALLBACK_PHOTO = 'https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=500&q=75';

export default function StudentCanteen({ user, onLogout }) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const selectRef = useRef(null);

  const [menuItems, setMenuItems] = useState([]);
  const [foodOrders, setFoodOrders] = useState([]);

  const [selectedItemId, setSelectedItemId] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [pickupSlot, setPickupSlot] = useState('10:30 AM - 10:45 AM');

  const [message, setMessage] = useState(searchParams.get('msg') || '');
  const [error, setError] = useState(searchParams.get('err') || '');
  const [submitting, setSubmitting] = useState(false);

  async function loadData() {
    try {
      const res = await fetch('/api/student/canteen', { credentials: 'include' });
      if (res.ok) {
        const data = await res.json();
        const items = data.menuItems || [];
        setMenuItems(items);
        setFoodOrders(data.foodOrders || []);

        setSelectedItemId((prev) => {
          if (prev && items.some((m) => String(m.item_id) === String(prev) && m.is_available)) {
            return prev;
          }
          const firstOpen = items.find((m) => m.is_available);
          return firstOpen ? String(firstOpen.item_id) : '';
        });
      }
    } catch (e) {}
  }

  // Load on mount + HTTP polling every 15 seconds (NO Socket.IO)
  useEffect(() => {
    loadData();
    const timer = setInterval(loadData, 15000);
    return () => clearInterval(timer);
  }, []);

  function selectDish(itemId) {
    setSelectedItemId(String(itemId));
    if (selectRef.current) {
      selectRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setMessage('');
    setError('');
    setSubmitting(true);

    try {
      const res = await fetch('/api/canteen/order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          item_id: selectedItemId,
          quantity: Math.max(1, parseInt(quantity, 10) || 1),
          pickup_slot: pickupSlot
        })
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error || 'Failed to place canteen pre-order.');
        setSubmitting(false);
        return;
      }

      navigate(data.redirectTo);
    } catch (err) {
      setError('Failed to place canteen pre-order.');
      setSubmitting(false);
    }
  }

  async function logoutClick() {
    await onLogout();
    navigate('/login');
  }

  const availableCount = menuItems.filter((m) => m.is_available).length;

  return (
    <div>
      <nav className="navbar navbar-dark nex-nav-canteen px-4 py-3 sticky-top">
        <div className="d-flex align-items-center gap-3">
          <Link to="/student" className="btn btn-light btn-sm fw-bold rounded-pill px-3">
            <i className="bi bi-arrow-left me-1" /> All Services
          </Link>
          <span className="navbar-brand fw-bold mb-0">
            <i className="bi bi-cup-hot-fill me-2" />
            NexPick — Smart Canteen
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

        {/* Visual Menu Grid */}
        <div className="d-flex justify-content-between align-items-center mb-3">
          <h5 className="fw-bold mb-0">Live Canteen Menu (Click a Dish to Select)</h5>
          <span className="badge bg-success rounded-pill px-3">{availableCount} Available</span>
        </div>

        <div className="row g-3 mb-4">
          {menuItems.map((item) => {
            const imgSrc = FOOD_PHOTOS[item.name] || FALLBACK_PHOTO;
            const isSelected = String(item.item_id) === String(selectedItemId);
            return (
              <div className="col-6 col-md-4 col-lg-2" key={item.item_id}>
                <div
                  className={`food-card h-100 d-flex flex-column ${!item.is_available ? 'sold-out' : ''} ${
                    isSelected && item.is_available ? 'selected' : ''
                  }`}
                  onClick={() => item.is_available && selectDish(item.item_id)}
                  style={{ cursor: item.is_available ? 'pointer' : 'not-allowed' }}
                >
                  <img
                    src={imgSrc}
                    onError={(e) => { e.currentTarget.src = FALLBACK_PHOTO; }}
                    className="food-img"
                    alt={item.name}
                  />
                  <div className="p-2 d-flex flex-column flex-grow-1 justify-content-between">
                    <div>
                      <span className="badge bg-light text-muted border mb-1" style={{ fontSize: '0.68rem' }}>
                        {item.category}
                      </span>
                      <div className="fw-bold small text-dark">{item.name}</div>
                    </div>
                    <div className="d-flex justify-content-between align-items-center mt-2 pt-1 border-top">
                      <span className="fw-bold text-success mono">₹{item.price}</span>
                      <span className={`badge ${item.is_available ? 'bg-success' : 'bg-danger'}`} style={{ fontSize: '0.65rem' }}>
                        {item.is_available ? 'Select' : 'Sold Out'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="row g-4">
          {/* Pre-Order Form */}
          <div className="col-lg-5">
            <div className="bento-card p-4 h-100">
              <h5 className="fw-bold mb-3">Reserve Break Pickup Slot</h5>
              <form onSubmit={handleSubmit}>
                <div className="mb-3">
                  <label className="form-label small fw-bold">Selected Dish</label>
                  <select
                    ref={selectRef}
                    className="form-select rounded-3"
                    value={selectedItemId}
                    onChange={(e) => setSelectedItemId(e.target.value)}
                    required
                  >
                    {menuItems.map((item) => (
                      <option key={item.item_id} value={item.item_id} disabled={!item.is_available}>
                        {item.name} (₹{item.price}) — {item.is_available ? 'In Stock' : 'SOLD OUT'}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="row g-2 mb-3">
                  <div className="col-4">
                    <label className="form-label small fw-bold">Qty</label>
                    <input
                      type="number"
                      className="form-control rounded-3"
                      value={quantity}
                      min="1"
                      max="10"
                      onChange={(e) => setQuantity(e.target.value)}
                      required
                    />
                  </div>
                  <div className="col-8">
                    <label className="form-label small fw-bold">Break Pickup Slot</label>
                    <select className="form-select rounded-3" value={pickupSlot} onChange={(e) => setPickupSlot(e.target.value)} required>
                      <option value="10:30 AM - 10:45 AM">10:30 AM - 10:45 AM</option>
                      <option value="12:45 PM - 01:30 PM">12:45 PM - 01:30 PM</option>
                      <option value="03:30 PM - 03:45 PM">03:30 PM - 03:45 PM</option>
                    </select>
                  </div>
                </div>

                <button type="submit" className="btn btn-success w-100 fw-bold py-2 rounded-3" disabled={submitting || !selectedItemId}>
                  <i className="bi bi-bag-check-fill me-1" /> {submitting ? 'Placing Order...' : 'Pre-Order & Pay via UPI'}
                </button>
              </form>
            </div>
          </div>

          {/* Canteen Orders & Pickup Tokens */}
          <div className="col-lg-7">
            <div className="bento-card p-4 h-100">
              <div className="d-flex justify-content-between align-items-center mb-3">
                <h5 className="fw-bold mb-0">My Canteen Orders &amp; Pickup Tokens (FIFO)</h5>
                <span className="badge bg-success rounded-pill px-3">{foodOrders.length} Orders</span>
              </div>

              {foodOrders.length === 0 ? (
                <div className="text-center py-5 text-muted">
                  <i className="bi bi-cup-straw display-4 text-success opacity-50" />
                  <p className="mt-2 mb-0">No canteen pre-orders yet. Pick a dish above!</p>
                </div>
              ) : (
                <div className="table-responsive">
                  <table className="table align-middle mb-0">
                    <thead className="table-light small">
                      <tr>
                        <th>Dish &amp; Slot</th>
                        <th>Amount</th>
                        <th>UPI &amp; Pickup PIN</th>
                        <th>Live Progress</th>
                      </tr>
                    </thead>
                    <tbody>
                      {foodOrders.map((food) => {
                        const fStep =
                          food.status === 'Collected' ? 4 : food.status === 'Ready' ? 3 : food.status === 'Preparing' ? 2 : 1;
                        return (
                          <tr key={food.order_id} className={food.status === 'Ready' ? 'table-success' : ''}>
                            <td>
                              <div className="fw-bold small">
                                #{food.order_id} • {food.item_name} × {food.quantity}
                              </div>
                              <span className="badge bg-info text-dark mt-1">
                                <i className="bi bi-clock me-1" />
                                {food.pickup_slot}
                              </span>
                            </td>
                            <td className="fw-bold mono">₹{food.total_cost}</td>
                            <td>
                              {food.payment_status === 'Paid' && food.pickup_token ? (
                                <>
                                  <span className="badge bg-success mb-1">
                                    <i className="bi bi-check-circle me-1" />
                                    Paid
                                  </span>
                                  <br />
                                  <span className="token-ticket mono fw-bold">PIN #{food.pickup_token}</span>
                                </>
                              ) : food.payment_status === 'Verifying' ? (
                                <>
                                  <span className="badge bg-info text-dark">Verifying UTR</span>
                                  <br />
                                  <small className="text-muted mono">{food.payment_id}</small>
                                </>
                              ) : food.payment_status === 'Rejected' ? (
                                <>
                                  <span className="badge bg-danger mb-1">Rejected</span>
                                  <br />
                                  <Link to={`/payment/food/${food.order_id}`} className="btn btn-sm btn-outline-danger py-0 px-2">
                                    Retry
                                  </Link>
                                </>
                              ) : (
                                <Link to={`/payment/food/${food.order_id}`} className="btn btn-sm btn-warning fw-bold rounded-pill">
                                  Pay UPI
                                </Link>
                              )}
                            </td>
                            <td style={{ minWidth: '130px' }}>
                              <span
                                className={`badge rounded-pill ${
                                  food.status === 'Ready' || food.status === 'Collected' ? 'bg-success' : 'bg-warning text-dark'
                                }`}
                              >
                                {food.status}
                              </span>
                              <div className="step-track">
                                <div className={`step-bar ${fStep >= 1 ? 'active' : ''}`} />
                                <div className={`step-bar ${fStep >= 2 ? 'active' : ''}`} />
                                <div className={`step-bar ${fStep >= 3 ? 'active' : ''}`} />
                                <div className={`step-bar ${fStep >= 4 ? 'active' : ''}`} />
                              </div>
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
