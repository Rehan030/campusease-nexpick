import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';

export default function StudentPrint({ user, onLogout }) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const fileInputRef = useRef(null);

  const [orders, setOrders] = useState([]);
  const [file, setFile] = useState(null);
  const [dragOver, setDragOver] = useState(false);

  const [colorMode, setColorMode] = useState('bw');
  const [duplex, setDuplex] = useState('single');
  const [paperSize, setPaperSize] = useState('A4');
  const [binding, setBinding] = useState('none');
  const [copies, setCopies] = useState(1);

  const [message, setMessage] = useState(searchParams.get('msg') || '');
  const [error, setError] = useState(searchParams.get('err') || '');
  const [submitting, setSubmitting] = useState(false);

  async function loadOrders() {
    try {
      const res = await fetch('/api/student/print', { credentials: 'include' });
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

  // Same live base estimate formula as original
  const rate = (colorMode === 'color' ? 5 : 2) + (paperSize === 'A3' ? 3 : 0);
  const safeCopies = Math.max(1, parseInt(copies, 10) || 1);
  const estPrice = rate * safeCopies + (binding === 'spiral' ? 30 : 0);

  function handleDrop(e) {
    e.preventDefault();
    setDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      setFile(e.dataTransfer.files[0]);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setMessage('');
    setError('');

    if (!file) {
      setError('Please select a valid PDF, JPG, or PNG file.');
      return;
    }

    setSubmitting(true);
    const formData = new FormData();
    formData.append('document', file);
    formData.append('color_mode', colorMode);
    formData.append('duplex', duplex);
    formData.append('paper_size', paperSize);
    formData.append('binding', binding);
    formData.append('copies', safeCopies);

    try {
      const res = await fetch('/api/upload-print', {
        method: 'POST',
        credentials: 'include',
        body: formData
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error || 'Failed to upload file. Max size 10MB (PDF/JPG/PNG).');
        setSubmitting(false);
        return;
      }

      navigate(data.redirectTo);
    } catch (err) {
      setError('Failed to upload file. Please try again.');
      setSubmitting(false);
    }
  }

  async function logoutClick() {
    await onLogout();
    navigate('/login');
  }

  return (
    <div>
      <nav className="navbar navbar-dark nex-nav-print px-4 py-3 sticky-top">
        <div className="d-flex align-items-center gap-3">
          <Link to="/student" className="btn btn-light btn-sm fw-bold rounded-pill px-3">
            <i className="bi bi-arrow-left me-1" /> All Services
          </Link>
          <span className="navbar-brand fw-bold mb-0">
            <i className="bi bi-printer-fill me-2" />
            NexPick — Quick-Print Studio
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
          {/* Upload Form */}
          <div className="col-lg-5">
            <div className="bento-card p-4 h-100">
              <h5 className="fw-bold mb-3">New Quick-Print Order</h5>
              <form onSubmit={handleSubmit}>
                <div
                  className={`drop-zone mb-3 ${dragOver ? 'drag-over' : ''}`}
                  onClick={() => fileInputRef.current && fileInputRef.current.click()}
                  onDragEnter={(e) => { e.preventDefault(); setDragOver(true); }}
                  onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
                  onDragLeave={(e) => { e.preventDefault(); setDragOver(false); }}
                  onDrop={handleDrop}
                >
                  <i className="bi bi-cloud-arrow-up-fill text-primary display-6" />
                  <div className="fw-bold mt-2">
                    {file ? (
                      <span className="text-primary">
                        <i className="bi bi-file-earmark-check-fill me-1" />
                        {file.name}
                      </span>
                    ) : (
                      'Drop PDF, JPG, or PNG here, or click to browse'
                    )}
                  </div>
                  <small className="text-muted">
                    {file
                      ? `Size: ${(file.size / (1024 * 1024)).toFixed(2)} MB • Ready to upload`
                      : 'Auto-counts PDF pages • Auto-purged after pickup (Max 10MB)'}
                  </small>
                  <input
                    ref={fileInputRef}
                    type="file"
                    className="d-none"
                    accept=".pdf,.jpg,.jpeg,.png"
                    onChange={(e) => setFile(e.target.files[0] || null)}
                  />
                </div>

                <div className="row g-2 mb-3">
                  <div className="col-6">
                    <label className="form-label small fw-bold">Color Mode</label>
                    <select className="form-select rounded-3" value={colorMode} onChange={(e) => setColorMode(e.target.value)}>
                      <option value="bw">Black &amp; White (₹2/pg)</option>
                      <option value="color">Color (₹5/pg)</option>
                    </select>
                  </div>
                  <div className="col-6">
                    <label className="form-label small fw-bold">Sides</label>
                    <select className="form-select rounded-3" value={duplex} onChange={(e) => setDuplex(e.target.value)}>
                      <option value="single">Single-Sided</option>
                      <option value="double">Back-to-Back (10% off)</option>
                    </select>
                  </div>
                </div>

                <div className="row g-2 mb-3">
                  <div className="col-6">
                    <label className="form-label small fw-bold">Paper Size</label>
                    <select className="form-select rounded-3" value={paperSize} onChange={(e) => setPaperSize(e.target.value)}>
                      <option value="A4">A4 Standard</option>
                      <option value="A3">A3 Large (+₹3/pg)</option>
                    </select>
                  </div>
                  <div className="col-6">
                    <label className="form-label small fw-bold">Binding</label>
                    <select className="form-select rounded-3" value={binding} onChange={(e) => setBinding(e.target.value)}>
                      <option value="none">No Binding (₹0)</option>
                      <option value="spiral">Spiral Binding (+₹30)</option>
                    </select>
                  </div>
                </div>

                <div className="row g-2 align-items-center mb-3">
                  <div className="col-6">
                    <label className="form-label small fw-bold">Copies</label>
                    <input
                      type="number"
                      className="form-control rounded-3"
                      value={copies}
                      min="1"
                      max="50"
                      onChange={(e) => setCopies(e.target.value)}
                      required
                    />
                  </div>
                  <div className="col-6">
                    <div className="bg-light border rounded-3 p-2 text-center mt-3">
                      <small className="text-muted d-block" style={{ fontSize: '0.72rem' }}>
                        Est. Base Rate (1 pg)
                      </small>
                      <span className="fw-bold text-primary fs-5 mono">₹{estPrice}</span>
                    </div>
                  </div>
                </div>

                <button type="submit" className="btn btn-primary w-100 fw-bold py-2 rounded-3" disabled={submitting}>
                  <i className="bi bi-qr-code-scan me-1" /> {submitting ? 'Uploading...' : 'Upload & Proceed to UPI'}
                </button>
              </form>
            </div>
          </div>

          {/* Print Queue & Pickup Tokens */}
          <div className="col-lg-7">
            <div className="bento-card p-4 h-100">
              <div className="d-flex justify-content-between align-items-center mb-3">
                <h5 className="fw-bold mb-0">My Print Orders &amp; Pickup Tokens (FIFO)</h5>
                <span className="badge bg-primary rounded-pill px-3">{orders.length} Orders</span>
              </div>

              {orders.length === 0 ? (
                <div className="text-center py-5 text-muted">
                  <i className="bi bi-file-earmark-pdf display-4 text-primary opacity-50" />
                  <p className="mt-2 mb-0">No print jobs yet. Upload a PDF or image on the left!</p>
                </div>
              ) : (
                <div className="table-responsive">
                  <table className="table align-middle mb-0">
                    <thead className="table-light small">
                      <tr>
                        <th>Document &amp; Specs</th>
                        <th>Amount</th>
                        <th>UPI &amp; Pickup PIN</th>
                        <th>Live Progress</th>
                      </tr>
                    </thead>
                    <tbody>
                      {orders.map((order) => {
                        const stepNum =
                          order.status === 'Collected' ? 4 : order.status === 'Ready' ? 3 : order.status === 'Printing' ? 2 : 1;
                        return (
                          <tr key={order.print_id} className={order.status === 'Ready' ? 'table-success' : ''}>
                            <td>
                              <div className="fw-bold small">
                                #{order.print_id} •{' '}
                                {order.file_path === 'PURGED' ? (
                                  <span className="text-muted">{order.file_name}</span>
                                ) : (
                                  <a href={`/uploads/${order.file_path}`} target="_blank" rel="noreferrer" className="text-decoration-none">
                                    {order.file_name}
                                  </a>
                                )}
                              </div>
                              <small className="text-muted">
                                {order.pages} pg × {order.copies} • {order.color_mode === 'color' ? 'Color' : 'B&W'} • {order.paper_size}
                              </small>
                              {order.file_path === 'PURGED' && (
                                <div>
                                  <span className="badge bg-secondary mt-1">
                                    <i className="bi bi-shield-lock me-1" />
                                    File Auto-Purged
                                  </span>
                                </div>
                              )}
                            </td>
                            <td className="fw-bold mono">₹{order.total_cost}</td>
                            <td>
                              {order.payment_status === 'Paid' && order.pickup_token ? (
                                <>
                                  <span className="badge bg-success mb-1">
                                    <i className="bi bi-check-circle me-1" />
                                    Paid
                                  </span>
                                  <br />
                                  <span className="token-ticket mono fw-bold">PIN #{order.pickup_token}</span>
                                </>
                              ) : order.payment_status === 'Verifying' ? (
                                <>
                                  <span className="badge bg-info text-dark">Verifying UTR</span>
                                  <br />
                                  <small className="text-muted mono">{order.payment_id}</small>
                                </>
                              ) : order.payment_status === 'Rejected' ? (
                                <>
                                  <span className="badge bg-danger mb-1">Rejected</span>
                                  <br />
                                  <Link to={`/payment/print/${order.print_id}`} className="btn btn-sm btn-outline-danger py-0 px-2">
                                    Retry
                                  </Link>
                                </>
                              ) : (
                                <Link to={`/payment/print/${order.print_id}`} className="btn btn-sm btn-warning fw-bold rounded-pill">
                                  Pay UPI
                                </Link>
                              )}
                            </td>
                            <td style={{ minWidth: '130px' }}>
                              <span
                                className={`badge rounded-pill ${
                                  order.status === 'Ready' || order.status === 'Collected' ? 'bg-success' : 'bg-warning text-dark'
                                }`}
                              >
                                {order.status}
                              </span>
                              <div className="step-track">
                                <div className={`step-bar ${stepNum >= 1 ? 'active' : ''}`} />
                                <div className={`step-bar ${stepNum >= 2 ? 'active' : ''}`} />
                                <div className={`step-bar ${stepNum >= 3 ? 'active' : ''}`} />
                                <div className={`step-bar ${stepNum >= 4 ? 'active' : ''}`} />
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
