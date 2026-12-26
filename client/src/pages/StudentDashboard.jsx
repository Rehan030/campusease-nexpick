import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import NexPickLogo from '../components/NexPickLogo.jsx';

export default function StudentDashboard({ user, onLogout }) {
  const navigate = useNavigate();
  const [stats, setStats] = useState({
    activePrints: 0,
    availableDishes: 0,
    activeFoods: 0,
    activeAlerts: 0
  });

  useEffect(() => {
    fetch('/api/student', { credentials: 'include' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && data.stats) setStats(data.stats);
      })
      .catch(() => {});
  }, []);

  async function logoutClick() {
    await onLogout();
    navigate('/login');
  }

  return (
    <div>
      <nav className="navbar navbar-dark nex-nav-hub px-4 py-3">
        <div className="d-flex align-items-center gap-2">
          <NexPickLogo size={34} showText={false} />
          <span className="navbar-brand fw-bold mb-0">NexPick</span>
        </div>
        <div className="d-flex align-items-center gap-3 text-white">
          <span className="small">
            Welcome, <strong>{user.name}</strong>
          </span>
          <button onClick={logoutClick} className="btn btn-light btn-sm fw-bold rounded-pill px-3">
            Logout
          </button>
        </div>
      </nav>

      <div className="container my-5">
        <div className="text-center mb-5">
          <span
            className="badge rounded-pill px-3 py-2 mb-2"
            style={{ background: 'rgba(194, 24, 91, 0.12)', color: '#ad1457' }}
          >
            Campus Utility Hub
          </span>
          <h2 className="fw-bold text-dark mb-2">Choose a Campus Service</h2>
          <p className="text-muted">Select any service card below to open its dedicated workspace.</p>
        </div>

        <div className="row g-4 justify-content-center">
          {/* 1. Quick-Print Service Card */}
          <div className="col-md-6 col-lg-4">
            <Link to="/student/print" className="service-card card-print h-100">
              <div>
                <div className="service-banner banner-print d-flex justify-content-between align-items-center">
                  <div>
                    <span className="badge bg-white text-primary fw-bold mb-2">Xerox &amp; Docs</span>
                    <h4 className="fw-bold mb-0">Quick-Print Studio</h4>
                  </div>
                  <div className="bg-white bg-opacity-25 rounded-4 p-3 fs-2">
                    <i className="bi bi-printer-fill" />
                  </div>
                </div>
                <div className="p-4">
                  <p className="text-muted small mb-3">
                    Upload PDFs or images, customize color, sides, A4/A3 &amp; binding, pay via UPI, and get your 4-digit pickup PIN with automatic post-pickup file deletion.
                  </p>
                  <div className="d-flex justify-content-between align-items-center small bg-light rounded-3 p-2 px-3">
                    <span className="text-muted">Active Print Jobs</span>
                    <strong className="text-primary">{stats.activePrints} Order(s)</strong>
                  </div>
                </div>
              </div>
              <div className="px-4 pb-4">
                <div className="btn btn-primary w-100 fw-bold rounded-3 py-2">
                  Open Quick-Print <i className="bi bi-arrow-right ms-1" />
                </div>
              </div>
            </Link>
          </div>

          {/* 2. Canteen Pre-Order Service Card */}
          <div className="col-md-6 col-lg-4">
            <Link to="/student/canteen" className="service-card card-canteen h-100">
              <div>
                <div className="service-banner banner-canteen d-flex justify-content-between align-items-center">
                  <div>
                    <span className="badge bg-white text-success fw-bold mb-2">Food &amp; Snacks</span>
                    <h4 className="fw-bold mb-0">Smart Canteen</h4>
                  </div>
                  <div className="bg-white bg-opacity-25 rounded-4 p-3 fs-2">
                    <i className="bi bi-cup-hot-fill" />
                  </div>
                </div>
                <div className="p-4">
                  <p className="text-muted small mb-3">
                    Browse live in-stock dishes, reserve break-time pickup slots, pay via UPI, and collect your meal without waiting in counter queues.
                  </p>
                  <div className="d-flex justify-content-between align-items-center small bg-light rounded-3 p-2 px-3">
                    <span className="text-muted">Live Menu • Your Orders</span>
                    <strong className="text-success">
                      {stats.availableDishes} Dishes • {stats.activeFoods} Active
                    </strong>
                  </div>
                </div>
              </div>
              <div className="px-4 pb-4">
                <div className="btn btn-success w-100 fw-bold rounded-3 py-2">
                  Open Canteen Pre-Order <i className="bi bi-arrow-right ms-1" />
                </div>
              </div>
            </Link>
          </div>

          {/* 3. Campus Medical Emergency Service Card */}
          <div className="col-md-6 col-lg-4">
            <Link to="/student/medical" className="service-card card-medical h-100">
              <div>
                <div className="service-banner banner-medical d-flex justify-content-between align-items-center">
                  <div>
                    <span className="badge bg-white text-danger fw-bold mb-2">24×7 Health Aid</span>
                    <h4 className="fw-bold mb-0">Medical SOS</h4>
                  </div>
                  <div className="bg-white bg-opacity-25 rounded-4 p-3 fs-2 sos-ring">
                    <i className="bi bi-heart-pulse-fill" />
                  </div>
                </div>
                <div className="p-4">
                  <p className="text-muted small mb-3">
                    Send an immediate priority emergency alert with your exact campus block to the Campus Health &amp; Medical Centre for rapid first-aid response.
                  </p>
                  <div className="d-flex justify-content-between align-items-center small bg-light rounded-3 p-2 px-3">
                    <span className="text-muted">Your Active Alerts</span>
                    <strong className="text-danger">{stats.activeAlerts} Active</strong>
                  </div>
                </div>
              </div>
              <div className="px-4 pb-4">
                <div className="btn btn-danger w-100 fw-bold rounded-3 py-2">
                  Open Medical SOS <i className="bi bi-arrow-right ms-1" />
                </div>
              </div>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
