import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import HomePage from './pages/HomePage.jsx';
import LoginPage from './pages/LoginPage.jsx';
import RegisterPage from './pages/RegisterPage.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import StudentDashboardPage from './pages/StudentDashboardPage.jsx';
import RecruiterDashboardPage from './pages/RecruiterDashboardPage.jsx';
import CoordinatorDashboardPage from './pages/CoordinatorDashboardPage.jsx';
import AdminDashboardPage from './pages/AdminDashboardPage.jsx';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/dashboard" element={<ProtectedRoute><DashboardPage /></ProtectedRoute>} />
          <Route path="/dashboard/student" element={<ProtectedRoute role="student"><StudentDashboardPage /></ProtectedRoute>} />
          <Route path="/dashboard/recruiter" element={<ProtectedRoute role="recruiter"><RecruiterDashboardPage /></ProtectedRoute>} />
          <Route path="/dashboard/coordinator" element={<ProtectedRoute role="coordinator"><CoordinatorDashboardPage /></ProtectedRoute>} />
          <Route path="/dashboard/admin" element={<ProtectedRoute><AdminDashboardPage /></ProtectedRoute>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
