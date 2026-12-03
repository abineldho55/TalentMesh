import { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import {
  BrainCircuit,
  Mail,
  Lock,
  Eye,
  EyeOff,
  AlertCircle,
  CheckCircle2,
  ArrowRight,
  ArrowLeft,
  Sparkles,
  ShieldCheck,
  LogOut
} from 'lucide-react';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [form, setForm] = useState({ email: '', password: '' });
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [pendingMsg, setPendingMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    if (searchParams.get('registered') === 'true') {
      setSuccessMsg('Account registered successfully! Please sign in with your email and password.');
    } else if (searchParams.get('logout') === 'true') {
      setInfoMsg('You have been successfully signed out of TalentMesh.');
    }
  }, [searchParams]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setPendingMsg('');
    setLoading(true);
    try {
      const user = await login(form.email, form.password);
      // Staff / superuser → admin panel
      if (user.is_staff || user.is_superuser) {
        navigate('/dashboard/admin', { replace: true });
        return;
      }
      const routes = {
        student: '/dashboard/student',
        recruiter: '/dashboard/recruiter',
        coordinator: '/dashboard/coordinator',
      };
      navigate(routes[user.role] || '/dashboard', { replace: true });
    } catch (err) {
      if (err?.pending_verification) {
        setPendingMsg(err.error || 'Your company account is pending Coordinator verification.');
      } else {
        setError(err?.error || err?.detail || 'Invalid email or password. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', backgroundColor: 'var(--tm-background)', display: 'flex', flexDirection: 'column' }}>
      {/* ── TOP NAVBAR WITH BACK TO HOME ── */}
      <header className="bg-white border-bottom py-3 px-4" style={{ borderColor: 'var(--tm-border)' }}>
        <div className="container d-flex justify-content-between align-items-center">
          <Link to="/" className="d-flex align-items-center gap-2 text-decoration-none">
            <div
              style={{
                width: 36,
                height: 36,
                background: 'linear-gradient(135deg, var(--tm-dark-navy) 0%, var(--tm-primary) 100%)',
                borderRadius: 10,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#fff',
                boxShadow: '0 2px 8px rgba(8, 102, 255, 0.25)'
              }}
            >
              <BrainCircuit size={20} />
            </div>
            <span style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--tm-dark-navy)' }}>
              Talent<span style={{ color: 'var(--tm-primary)' }}>Mesh</span>
            </span>
          </Link>

          <div className="d-flex align-items-center gap-2">
            <Link to="/" className="btn btn-outline-secondary btn-sm px-3 d-flex align-items-center gap-1.5 fw-semibold">
              <ArrowLeft size={15} /> Back to Home
            </Link>
            <Link to="/register" className="btn btn-primary btn-sm px-3 d-none d-sm-inline-flex fw-semibold">
              Create Account
            </Link>
          </div>
        </div>
      </header>

      {/* ── MAIN CONTENT ── */}
      <div className="container my-auto py-5">
        <div className="row justify-content-center">
          <div className="col-12 col-md-8 col-lg-5">
            <div className="tm-card p-4 p-sm-5 bg-white">
              <div className="mb-4">
                <span className="badge mb-2" style={{ backgroundColor: 'rgba(8, 102, 255, 0.08)', color: 'var(--tm-primary)', fontWeight: 700, fontSize: '0.75rem' }}>
                  CAMPUS RECRUITMENT AUTH
                </span>
                <h2 className="fw-bold mb-1" style={{ color: 'var(--tm-dark-navy)', fontSize: '1.75rem' }}>
                  Welcome Back
                </h2>
                <p className="text-muted small">
                  Sign in to access your placement dashboard and job pipeline
                </p>
              </div>

              {successMsg && (
                <div className="alert alert-success d-flex align-items-center gap-2 py-2 px-3 small rounded-3 mb-3" role="alert">
                  <CheckCircle2 size={16} className="text-success flex-shrink-0" />
                  <div>{successMsg}</div>
                </div>
              )}

              {infoMsg && (
                <div className="alert alert-info d-flex align-items-center gap-2 py-2 px-3 small rounded-3 mb-3" role="alert">
                  <LogOut size={16} className="text-info flex-shrink-0" />
                  <div>{infoMsg}</div>
                </div>
              )}

              {error && (
                <div className="alert alert-danger d-flex align-items-center gap-2 py-2 px-3 small rounded-3" role="alert">
                  <AlertCircle size={16} className="flex-shrink-0" />
                  <div>{error}</div>
                </div>
              )}

              {pendingMsg && (
                <div className="alert alert-warning d-flex align-items-center gap-2 py-2 px-3 small rounded-3" role="alert">
                  <AlertCircle size={16} className="flex-shrink-0" />
                  <div>{pendingMsg}</div>
                </div>
              )}

              <form onSubmit={handleSubmit}>
                <div className="mb-3">
                  <label className="form-label small fw-semibold text-secondary mb-1">Email or Username</label>
                  <div className="position-relative">
                    <Mail
                      size={17}
                      className="position-absolute text-muted"
                      style={{ left: '12px', top: '50%', transform: 'translateY(-50%)' }}
                    />
                    <input
                      type="text"
                      required
                      value={form.email}
                      onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                      className="form-control"
                      style={{ paddingLeft: '38px', borderRadius: '10px', fontSize: '0.9rem', borderColor: 'var(--tm-border)' }}
                      placeholder="Enter email or username"
                      autoComplete="username"
                    />
                  </div>
                </div>

                <div className="mb-4">
                  <div className="d-flex justify-content-between align-items-center mb-1">
                    <label className="form-label small fw-semibold text-secondary mb-0">Password</label>
                  </div>
                  <div className="position-relative">
                    <Lock
                      size={17}
                      className="position-absolute text-muted"
                      style={{ left: '12px', top: '50%', transform: 'translateY(-50%)' }}
                    />
                    <input
                      type={showPass ? 'text' : 'password'}
                      required
                      value={form.password}
                      onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))}
                      className="form-control"
                      style={{ paddingLeft: '38px', paddingRight: '40px', borderRadius: '10px', fontSize: '0.9rem', borderColor: 'var(--tm-border)' }}
                      placeholder="Enter password"
                      autoComplete="current-password"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPass((p) => !p)}
                      className="btn position-absolute text-muted p-0 border-0"
                      style={{ right: '12px', top: '50%', transform: 'translateY(-50%)' }}
                      title={showPass ? 'Hide password' : 'Show password'}
                    >
                      {showPass ? <EyeOff size={17} /> : <Eye size={17} />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="btn btn-primary w-100 py-2.5 fw-semibold d-flex align-items-center justify-content-center gap-2"
                  style={{ borderRadius: '10px' }}
                >
                  {loading ? (
                    <div className="spinner-border spinner-border-sm text-light" role="status">
                      <span className="visually-hidden">Loading...</span>
                    </div>
                  ) : (
                    <>
                      Sign In to Account <ArrowRight size={16} />
                    </>
                  )}
                </button>
              </form>

              <div className="text-center mt-4 pt-3 border-top small text-muted" style={{ borderColor: 'var(--tm-border)' }}>
                Don't have an account yet?{' '}
                <Link to="/register" className="fw-semibold text-decoration-none" style={{ color: 'var(--tm-primary)' }}>
                  Register here
                </Link>
              </div>
            </div>

            {/* Quick Demo Helper */}
            <div className="text-center mt-3 small text-muted d-flex align-items-center justify-content-center gap-1">
              <ShieldCheck size={14} className="text-primary" />
              <span>Role-based portal for Students, Recruiters & Placement Coordinators</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
