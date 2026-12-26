import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';

export default function Payment() {
  const { type, id } = useParams();
  const navigate = useNavigate();

  const [payment, setPayment] = useState(null);
  const [upiRef, setUpiRef] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const fallbackBack = type === 'food' ? '/student/canteen' : '/student/print';

  useEffect(() => {
    setLoading(true);
    fetch(`/api/payment/${type}/${id}`, { credentials: 'include' })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) {
          setError(data.error || 'Order not found.');
          setLoading(false);
          return;
        }
        if (data.alreadyPaid) {
          navigate(`${data.backUrl}?msg=${encodeURIComponent(data.message)}`);
          return;
        }
        setPayment(data);
        setLoading(false);
      })
      .catch(() => {
        setError('Could not load payment details.');
        setLoading(false);
      });
  }, [type, id, navigate]);

  function copyUpi() {
    if (!payment) return;
    navigator.clipboard.writeText(payment.merchantUpi);
    alert(`Copied UPI ID: ${payment.merchantUpi}`);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      const res = await fetch('/api/payment/confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          type: payment.type,
          order_id: payment.orderId,
          upi_ref: upiRef
        })
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error || 'Payment submission failed.');
        setSubmitting(false);
        return;
      }

      navigate(`${data.redirectTo}?msg=${encodeURIComponent(data.message)}`);
    } catch (err) {
      setError('Could not submit UTR. Please try again.');
      setSubmitting(false);
    }
  }

  return (
    <div className="payment-page">
      <nav className="navbar navbar-dark bg-dark px-4 py-3">
        <span className="navbar-brand fw-bold">
          <i className="bi bi-shield-lock-fill text-success me-2" />
          NexPick UPI Gateway
        </span>
        <Link to={payment ? payment.backUrl : fallbackBack} className="btn btn-outline-light btn-sm rounded-pill px-3">
          <i className="bi bi-arrow-left me-1" /> Back to Service
        </Link>
      </nav>

      <div className="container my-4" style={{ maxWidth: '490px' }}>
        {error && (
          <div className="alert alert-danger rounded-4 fw-semibold shadow-sm">
            <i className="bi bi-exclamation-circle-fill me-1" /> {error}
          </div>
        )}

        {loading ? (
          <div className="text-center py-5">
            <div className="spinner-border text-primary" />
          </div>
        ) : payment ? (
          <div className="card pay-card">
            <div className="text-white text-center p-4" style={{ background: 'linear-gradient(135deg, #5b185e, #c2185b)' }}>
              <span className="badge bg-white text-dark rounded-pill px-3 py-1 mb-2">Step 1 • Scan &amp; Pay</span>
              <h4 className="fw-bold mb-1">
                ₹<span className="mono">{payment.amount}</span>
              </h4>
              <div className="small text-white-50">{payment.title}</div>
              <div className="small text-warning mt-1">{payment.details}</div>
            </div>

            <div className="card-body p-4 bg-white">
              <div className="text-center mb-3">
                <div className="qr-frame">
                  <QRCodeSVG
                    value={payment.upiLink}
                    size={175}
                    fgColor="#0f172a"
                    bgColor="#ffffff"
                    level="M"
                  />
                </div>

                <div className="mt-3 p-2 bg-light rounded-3 border d-flex justify-content-between align-items-center px-3">
                  <div className="text-start">
                    <div className="small text-muted" style={{ fontSize: '0.72rem' }}>
                      Receiver UPI ID ({payment.merchantName})
                    </div>
                    <span className="fw-bold text-primary mono small">{payment.merchantUpi}</span>
                  </div>
                  <button type="button" className="btn btn-sm btn-outline-primary rounded-pill px-3" onClick={copyUpi}>
                    <i className="bi bi-clipboard me-1" />
                    Copy
                  </button>
                </div>

                <a href={payment.upiLink} className="btn btn-outline-dark btn-sm mt-2 w-100 rounded-pill fw-semibold">
                  <i className="bi bi-phone me-1" /> Open GPay / PhonePe / Paytm App
                </a>
              </div>

              <hr className="my-3" />

              <form onSubmit={handleSubmit}>
                <div className="mb-3">
                  <label className="form-label fw-bold small">
                    Step 2 • Enter 12-Digit UPI UTR Number <span className="text-danger">*</span>
                  </label>
                  <input
                    type="text"
                    className="form-control form-control-lg mono text-center rounded-3"
                    placeholder="000000000000"
                    pattern="\d{12}"
                    maxLength={12}
                    minLength={12}
                    value={upiRef}
                    onChange={(e) => setUpiRef(e.target.value)}
                    required
                  />
                  <div className="form-text small">
                    Your 4-digit pickup token is generated immediately after the vendor verifies receipt of ₹{payment.amount}.
                  </div>
                </div>

                <button type="submit" className="btn btn-success w-100 fw-bold py-2 rounded-3" disabled={submitting}>
                  <i className="bi bi-check2-circle me-1" /> {submitting ? 'Submitting...' : 'Submit UTR for Verification'}
                </button>
              </form>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
