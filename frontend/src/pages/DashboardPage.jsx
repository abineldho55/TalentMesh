import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { BrainCircuit } from 'lucide-react';

export default function DashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!user) return;
    const routes = {
      student: '/dashboard/student',
      recruiter: '/dashboard/recruiter',
      coordinator: '/dashboard/coordinator',
      admin: '/dashboard/admin',
    };
    navigate(routes[user.role] || (user.is_staff ? '/dashboard/admin' : '/dashboard/student'), { replace: true });
  }, [user, navigate]);

  return (
    <div className="d-flex align-items-center justify-content-center min-vh-100" style={{ background: '#F5F8FD' }}>
      <div className="text-center">
        <div className="d-flex align-items-center justify-content-center rounded-3 mb-3 mx-auto"
          style={{ width: 56, height: 56, background: 'linear-gradient(135deg, #102A56, #0866FF)' }}>
          <BrainCircuit size={28} color="#fff" />
        </div>
        <div className="spinner-border text-primary mb-2" role="status">
          <span className="visually-hidden">Loading...</span>
        </div>
        <p className="text-muted small">Redirecting to your dashboard...</p>
      </div>
    </div>
  );
}
