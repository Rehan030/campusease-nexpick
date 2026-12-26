import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import NexPickLogo, { PolyBackground } from '../components/NexPickLogo.jsx';

export default function Login({ onLogin }) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [staySignedIn, setStaySignedIn] = useState(true);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  let successMsg = '';
  if (searchParams.get('registered')) {
    successMsg = 'Student account created! You can sign in right away.';
  } else if (searchParams.get('pending')) {
    successMsg = 'Registration submitted! Your account requires Admin approval before you can sign in.';
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      const res = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ email, password })
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error || 'Invalid email or password.');
        setSubmitting(false);
        return;
      }

      onLogin(data.user);
      navigate(data.redirectTo);
    } catch (err) {
      setError('Could not connect to server. Make sure node server.js is running.');
      setSubmitting(false);
    }
  }

  return (
    <div className="auth-page">
      <PolyBackground />

      <div className="auth-wrapper">
        <div className="mb-2">
          <NexPickLogo size={46} showText={true} />
        </div>

        <p className="brand-desc">
          Your all-in-one smart campus hub — skip xerox queues, pre-order break-time meals, and trigger instant medical assistance.
        </p>

        <div className="nexpick-card">
          <div className="card-diagonal-top">
            <h3 className="fw-bold mb-0">Welcome</h3>
            <small className="opacity-75">Sign in to Your Account</small>
          </div>

          <div className="lock-badge">
            <i className="bi bi-lock-fill" />
          </div>

          <div className="px-4 pb-4">
            {error && (
              <div className="alert alert-danger py-2 small fw-semibold rounded-3">
                <i className="bi bi-exclamation-circle-fill me-1" /> {error}
              </div>
            )}
            {successMsg && !error && (
              <div className="alert alert-success py-2 small fw-semibold rounded-3">
                <i className="bi bi-check-circle-fill me-1" /> {successMsg}
              </div>
            )}

            <form onSubmit={handleSubmit}>
              <div className="mb-3">
                <div className="input-group">
                  <input
                    type="email"
                    name="email"
                    className="form-control nexpick-input border-end-0"
                    placeholder="Email / College ID"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                  <span className="input-group-text input-icon-addon">
                    <i className="bi bi-person-fill" />
                  </span>
                </div>
              </div>

              <div className="mb-3">
                <div className="input-group">
                  <input
                    type={showPwd ? 'text' : 'password'}
                    name="password"
                    className="form-control nexpick-input border-end-0"
                    placeholder="Password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                  <button
                    type="button"
                    className="input-group-text input-icon-addon"
                    onClick={() => setShowPwd(!showPwd)}
                    title="Show/Hide Password"
                  >
                    <i className={showPwd ? 'bi bi-eye-slash-fill' : 'bi bi-lock-fill'} />
                  </button>
                </div>
              </div>

              <div className="d-flex justify-content-between align-items-center mb-3 small text-muted">
                <div className="form-check">
                  <input
                    className="form-check-input"
                    type="checkbox"
                    id="staySignedIn"
                    checked={staySignedIn}
                    onChange={(e) => setStaySignedIn(e.target.checked)}
                  />
                  <label className="form-check-label" htmlFor="staySignedIn" style={{ fontSize: '0.78rem' }}>
                    Stay signed in
                  </label>
                </div>
                <span style={{ fontSize: '0.78rem' }}>Role-based secure login</span>
              </div>

              <button type="submit" className="btn btn-nexpick w-100" disabled={submitting}>
                {submitting ? 'SIGNING IN...' : 'SIGN IN'}
              </button>
            </form>

            <div className="d-flex justify-content-between align-items-center mt-3 pt-2 border-top small">
              <span className="text-muted" style={{ fontSize: '0.8rem' }}>Not registered yet?</span>
              <Link to="/register" className="fw-bold text-decoration-none" style={{ color: '#c2185b', fontSize: '0.82rem' }}>
                Create new account
              </Link>
            </div>
          </div>

          <div className="card-diagonal-bottom" />
        </div>
      </div>
    </div>
  );
}
