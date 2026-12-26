import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import NexPickLogo, { PolyBackground } from '../components/NexPickLogo.jsx';

export default function Register() {
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState('student');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      const res = await fetch('/api/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ name, email, phone, role, password })
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error || 'Registration failed. Try again.');
        setSubmitting(false);
        return;
      }

      if (data.approval_status === 'Pending') {
        navigate('/login?pending=1');
      } else {
        navigate('/login?registered=1');
      }
    } catch (err) {
      setError('Could not connect to server. Make sure node server.js is running.');
      setSubmitting(false);
    }
  }

  return (
    <div className="auth-page">
      <PolyBackground />

      <div className="auth-wrapper auth-wrapper-wide">
        <div className="mb-2">
          <NexPickLogo size={46} showText={true} />
        </div>

        <p className="brand-desc">
          Create your campus account to pick and manage printouts, canteen pre-orders, and emergency medical alerts from one dashboard.
        </p>

        <div className="nexpick-card">
          <div className="card-diagonal-top" style={{ paddingTop: '1.75rem', paddingBottom: '3.2rem' }}>
            <h3 className="fw-bold mb-0">Join NexPick</h3>
            <small className="opacity-75">Create Your Campus Account</small>
          </div>

          <div className="lock-badge">
            <i className="bi bi-person-plus-fill" />
          </div>

          <div className="px-4 pb-4">
            {error && (
              <div className="alert alert-danger py-2 small fw-semibold rounded-3">
                <i className="bi bi-exclamation-triangle-fill me-1" /> {error}
              </div>
            )}

            <form onSubmit={handleSubmit}>
              <div className="mb-2">
                <div className="input-group">
                  <input
                    type="text"
                    name="name"
                    className="form-control nexpick-input border-end-0"
                    placeholder="Full Name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                  />
                  <span className="input-group-text input-icon-addon">
                    <i className="bi bi-person-fill" />
                  </span>
                </div>
              </div>

              <div className="mb-2">
                <div className="input-group">
                  <input
                    type="email"
                    name="email"
                    className="form-control nexpick-input border-end-0"
                    placeholder="College Email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                  <span className="input-group-text input-icon-addon">
                    <i className="bi bi-envelope-fill" />
                  </span>
                </div>
              </div>

              <div className="mb-2">
                <div className="input-group">
                  <input
                    type="text"
                    name="phone"
                    className="form-control nexpick-input border-end-0"
                    placeholder="Phone Number"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    required
                  />
                  <span className="input-group-text input-icon-addon">
                    <i className="bi bi-telephone-fill" />
                  </span>
                </div>
              </div>

              <div className="mb-2">
                <select
                  name="role"
                  className="form-select nexpick-input"
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  required
                >
                  <option value="student">Role: Student (Instant Access)</option>
                  <option value="printshop">Role: Print Shop Operator (Requires Admin Approval)</option>
                  <option value="canteen">Role: Canteen Staff (Requires Admin Approval)</option>
                  <option value="medical">Role: Medical Staff (Requires Admin Approval)</option>
                  <option value="admin">Role: Administrator (Max 5 • Requires Admin Approval)</option>
                </select>
                <div className="form-text text-muted" style={{ fontSize: '0.76rem' }}>
                  <i className="bi bi-info-circle me-1" />
                  Non-student accounts remain pending until approved by an Administrator.
                </div>
              </div>

              <div className="mb-3">
                <div className="input-group">
                  <input
                    type="password"
                    name="password"
                    className="form-control nexpick-input border-end-0"
                    placeholder="Create Password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                  <span className="input-group-text input-icon-addon">
                    <i className="bi bi-lock-fill" />
                  </span>
                </div>
              </div>

              <button type="submit" className="btn btn-nexpick w-100" disabled={submitting}>
                {submitting ? 'CREATING...' : 'CREATE ACCOUNT'}
              </button>
            </form>

            <div className="d-flex justify-content-between align-items-center mt-3 pt-2 border-top small">
              <span className="text-muted" style={{ fontSize: '0.8rem' }}>Already registered?</span>
              <Link to="/login" className="fw-bold text-decoration-none" style={{ color: '#c2185b', fontSize: '0.82rem' }}>
                Sign in here
              </Link>
            </div>
          </div>

          <div className="card-diagonal-bottom" />
        </div>
      </div>
    </div>
  );
}
