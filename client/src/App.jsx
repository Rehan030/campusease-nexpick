import React, { useEffect, useState } from 'react';
import { Routes, Route, Navigate, Link } from 'react-router-dom';
import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';
import StudentDashboard from './pages/StudentDashboard.jsx';
import StudentPrint from './pages/StudentPrint.jsx';
import StudentCanteen from './pages/StudentCanteen.jsx';
import StudentMedical from './pages/StudentMedical.jsx';
import Payment from './pages/Payment.jsx';
import PrintShopDashboard from './pages/PrintShopDashboard.jsx';
import CanteenDashboard from './pages/CanteenDashboard.jsx';
import MedicalDashboard from './pages/MedicalDashboard.jsx';
import AdminDashboard from './pages/AdminDashboard.jsx';

function getHomePath(role) {
  if (role === 'student') return '/student';
  if (role === 'printshop') return '/printshop';
  if (role === 'canteen') return '/canteen';
  if (role === 'medical') return '/medical';
  if (role === 'admin') return '/admin';
  return '/login';
}

function ProtectedRoute({ user, loading, allowedRole, children }) {
  if (loading) {
    return (
      <div className="d-flex justify-content-center align-items-center vh-100">
        <div className="spinner-border text-primary" role="status" />
      </div>
    );
  }
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  if (user.role !== allowedRole) {
    return (
      <div className="container py-5 text-center">
        <div className="bento-card p-5 mx-auto" style={{ maxWidth: '480px' }}>
          <h4 className="fw-bold text-danger mb-2">Access Denied: Unauthorized Role</h4>
          <p className="text-muted small mb-4">
            You are signed in as <strong>{user.role}</strong> and cannot view this page.
          </p>
          <Link to={getHomePath(user.role)} className="btn btn-primary rounded-pill px-4 fw-bold">
            Go to My Dashboard
          </Link>
        </div>
      </div>
    );
  }
  return children;
}

export default function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/me', { credentials: 'include' })
      .then((res) => (res.ok ? res.json() : { user: null }))
      .then((data) => setUser(data.user || null))
      .catch(() => setUser(null))
      .finally(() => setLoading(false));
  }, []);

  async function handleLogout() {
    await fetch('/api/logout', { method: 'POST', credentials: 'include' });
    setUser(null);
  }

  return (
    <Routes>
      <Route
        path="/"
        element={loading ? null : <Navigate to={user ? getHomePath(user.role) : '/login'} replace />}
      />
      <Route path="/login" element={<Login onLogin={setUser} />} />
      <Route path="/register" element={<Register />} />

      {/* Student Portal Routes */}
      <Route
        path="/student"
        element={
          <ProtectedRoute user={user} loading={loading} allowedRole="student">
            <StudentDashboard user={user} onLogout={handleLogout} />
          </ProtectedRoute>
        }
      />
      <Route
        path="/student/print"
        element={
          <ProtectedRoute user={user} loading={loading} allowedRole="student">
            <StudentPrint user={user} onLogout={handleLogout} />
          </ProtectedRoute>
        }
      />
      <Route
        path="/student/canteen"
        element={
          <ProtectedRoute user={user} loading={loading} allowedRole="student">
            <StudentCanteen user={user} onLogout={handleLogout} />
          </ProtectedRoute>
        }
      />
      <Route
        path="/student/medical"
        element={
          <ProtectedRoute user={user} loading={loading} allowedRole="student">
            <StudentMedical user={user} onLogout={handleLogout} />
          </ProtectedRoute>
        }
      />
      <Route
        path="/payment/:type/:id"
        element={
          <ProtectedRoute user={user} loading={loading} allowedRole="student">
            <Payment />
          </ProtectedRoute>
        }
      />

      {/* Vendor, Medical & Admin Dashboards */}
      <Route
        path="/printshop"
        element={
          <ProtectedRoute user={user} loading={loading} allowedRole="printshop">
            <PrintShopDashboard user={user} onLogout={handleLogout} />
          </ProtectedRoute>
        }
      />
      <Route
        path="/canteen"
        element={
          <ProtectedRoute user={user} loading={loading} allowedRole="canteen">
            <CanteenDashboard user={user} onLogout={handleLogout} />
          </ProtectedRoute>
        }
      />
      <Route
        path="/medical"
        element={
          <ProtectedRoute user={user} loading={loading} allowedRole="medical">
            <MedicalDashboard user={user} onLogout={handleLogout} />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin"
        element={
          <ProtectedRoute user={user} loading={loading} allowedRole="admin">
            <AdminDashboard user={user} onLogout={handleLogout} />
          </ProtectedRoute>
        }
      />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
