import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { register } from '../api.js';
import {
  BrainCircuit,
  Mail,
  Lock,
  User,
  GraduationCap,
  Building2,
  ShieldCheck,
  Eye,
  EyeOff,
  AlertCircle,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  KeyRound
} from 'lucide-react';

const ROLES = [
  { id: 'student', label: 'Student', desc: 'Find campus jobs & track placements', icon: GraduationCap },
  { id: 'recruiter', label: 'Recruiter', desc: 'Post openings & hire top talent', icon: Building2 },
  { id: 'coordinator', label: 'Coordinator', desc: 'Placement cell oversight & audit', icon: ShieldCheck },
];

export default function RegisterPage() {
  const navigate = useNavigate();
  const [role, setRole] = useState('student');
  const [form, setForm] = useState({
    first_name: '',
    last_name: '',
    email: '',
    username: '',
    // Student fields
    college: '',
    course: '',
    graduation_year: '2026',
    cgpa: '',
    // Recruiter fields
    company_name: '',
    website: '',
    industry: '',
    location: '',
    // Coordinator fields
    institution: '',
    department: '',
    invite_code: '',
    // Passwords (at the bottom)
    password: '',
    confirm_password: '',
  });

  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const set = (k, v) => setForm((p) => ({ ...p, [k]: v }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (form.password !== form.confirm_password) {
      setError('Passwords do not match. Please re-enter.');
      return;
    }

    setLoading(true);
    try {
      const payload = { ...form, role };
      await register(payload);
      setSuccess(true);
      setTimeout(() => navigate('/login?registered=true'), 2000);
    } catch (err) {
      const msgs = Object.values(err || {}).flat().join(' ');
      setError(msgs || 'Registration could not be completed. Please check your information and try again.');
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div style={{ minHeight: '100vh', backgroundColor: 'var(--tm-background)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1.5rem' }}>
        <div className="tm-card p-5 text-center bg-white" style={{ maxWidth: '440px', width: '100%' }}>
          <div
            className="mx-auto mb-3 d-flex align-items-center justify-content-center"
            style={{ width: 64, height: 64, borderRadius: '50%', backgroundColor: 'rgba(16, 185, 129, 0.1)', color: '#059669' }}
          >
            <CheckCircle2 size={36} />
          </div>
          <h3 className="fw-bold mb-2" style={{ color: 'var(--tm-dark-navy)' }}>Account Created!</h3>
          <p className="text-muted small mb-3">
            Your {role} account has been registered successfully. Redirecting you to login...
          </p>
          {role === 'recruiter' && (
            <div className="alert alert-warning small py-2 px-3 text-start mb-0 rounded-3">
              <strong>Notice:</strong> Recruiter accounts require verified authorization by the placement coordinator before full dashboard access.
            </div>
          )}
        </div>
      </div>
    );
  }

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
            <Link to="/login" className="btn btn-outline-primary btn-sm px-3 d-none d-sm-inline-flex fw-semibold">
              Sign In
            </Link>
          </div>
        </div>
      </header>

      {/* ── MAIN REGISTRATION CARD ── */}
      <div className="container my-auto py-5">
        <div className="row justify-content-center">
          <div className="col-12 col-md-10 col-lg-7 col-xl-6">
            <div className="tm-card p-4 p-sm-5 bg-white">
              <div className="mb-4">
                <span className="badge mb-2" style={{ backgroundColor: 'rgba(8, 102, 255, 0.08)', color: 'var(--tm-primary)', fontWeight: 700, fontSize: '0.75rem' }}>
                  ONBOARDING REGISTRATION
                </span>
                <h2 className="fw-bold mb-1" style={{ color: 'var(--tm-dark-navy)', fontSize: '1.75rem' }}>
                  Create Your Account
                </h2>
                <p className="text-muted small">
                  Select your institutional role to set up your dedicated workspace
                </p>
              </div>

              {error && (
                <div className="alert alert-danger d-flex align-items-center gap-2 py-2 px-3 small rounded-3" role="alert">
                  <AlertCircle size={16} className="flex-shrink-0" />
                  <div>{error}</div>
                </div>
              )}

              <form onSubmit={handleSubmit}>
                {/* ── 1. ROLE SELECTOR ── */}
                <div className="mb-4">
                  <label className="form-label small fw-semibold text-secondary mb-2">Registering as</label>
                  <div className="row g-2">
                    {ROLES.map(({ id, label, desc, icon: Icon }) => {
                      const isActive = role === id;
                      return (
                        <div key={id} className="col-4">
                          <button
                            type="button"
                            onClick={() => setRole(id)}
                            className="btn w-100 p-2.5 text-center transition"
                            style={{
                              borderRadius: '12px',
                              border: isActive ? '2px solid var(--tm-primary)' : '1px solid var(--tm-border)',
                              backgroundColor: isActive ? 'rgba(8, 102, 255, 0.06)' : '#fff',
                              color: isActive ? 'var(--tm-primary)' : 'var(--tm-text-secondary)'
                            }}
                          >
                            <Icon size={20} className="mx-auto mb-1 d-block" />
                            <div className="small fw-bold">{label}</div>
                            <div className="d-none d-sm-block text-muted" style={{ fontSize: '0.68rem', lineHeight: 1.2 }}>
                              {desc}
                            </div>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* ── 2. NAME FIELDS ── */}
                <div className="row g-3 mb-3">
                  <div className="col-sm-6">
                    <label className="form-label small fw-semibold text-secondary mb-1">First Name *</label>
                    <div className="position-relative">
                      <User
                        size={16}
                        className="position-absolute text-muted"
                        style={{ left: '12px', top: '50%', transform: 'translateY(-50%)' }}
                      />
                      <input
                        required
                        value={form.first_name}
                        onChange={(e) => set('first_name', e.target.value)}
                        className="form-control"
                        style={{ paddingLeft: '38px', borderRadius: '10px', fontSize: '0.9rem', borderColor: 'var(--tm-border)' }}
                        placeholder="Enter first name"
                      />
                    </div>
                  </div>
                  <div className="col-sm-6">
                    <label className="form-label small fw-semibold text-secondary mb-1">Last Name *</label>
                    <input
                      required
                      value={form.last_name}
                      onChange={(e) => set('last_name', e.target.value)}
                      className="form-control"
                      style={{ borderRadius: '10px', fontSize: '0.9rem', borderColor: 'var(--tm-border)' }}
                      placeholder="Enter last name"
                    />
                  </div>
                </div>

                {/* ── 3. EMAIL & USERNAME ── */}
                <div className="row g-3 mb-3">
                  <div className="col-sm-7">
                    <label className="form-label small fw-semibold text-secondary mb-1">Email Address *</label>
                    <div className="position-relative">
                      <Mail
                        size={16}
                        className="position-absolute text-muted"
                        style={{ left: '12px', top: '50%', transform: 'translateY(-50%)' }}
                      />
                      <input
                        type="email"
                        required
                        value={form.email}
                        onChange={(e) => set('email', e.target.value)}
                        className="form-control"
                        style={{ paddingLeft: '38px', borderRadius: '10px', fontSize: '0.9rem', borderColor: 'var(--tm-border)' }}
                        placeholder="Enter email address"
                        autoComplete="email"
                      />
                    </div>
                  </div>
                  <div className="col-sm-5">
                    <label className="form-label small fw-semibold text-secondary mb-1">
                      Username <span className="text-muted fw-normal" style={{ fontSize: '0.72rem' }}>(optional)</span>
                    </label>
                    <input
                      value={form.username}
                      onChange={(e) => set('username', e.target.value)}
                      className="form-control"
                      style={{ borderRadius: '10px', fontSize: '0.9rem', borderColor: 'var(--tm-border)' }}
                      placeholder="e.g. john_doe"
                    />
                  </div>
                </div>

                {/* ── 4. ROLE-SPECIFIC DETAILS (IN THE MIDDLE) ── */}
                {role === 'student' && (
                  <div className="p-3 mb-3 rounded-3" style={{ backgroundColor: 'rgba(8, 102, 255, 0.04)', border: '1px solid rgba(8, 102, 255, 0.15)' }}>
                    <div className="fw-bold small mb-2" style={{ color: 'var(--tm-primary)' }}>
                      🎓 Student Academic Details
                    </div>
                    <div className="mb-2">
                      <label className="form-label small text-secondary mb-1">College / University</label>
                      <input
                        value={form.college}
                        onChange={(e) => set('college', e.target.value)}
                        className="form-control form-control-sm"
                        style={{ borderRadius: '8px' }}
                        placeholder="Enter college or university name"
                      />
                    </div>
                    <div className="row g-2">
                      <div className="col-sm-5">
                        <label className="form-label small text-secondary mb-1">Course / Degree</label>
                        <input
                          value={form.course}
                          onChange={(e) => set('course', e.target.value)}
                          className="form-control form-control-sm"
                          style={{ borderRadius: '8px' }}
                          placeholder="Enter course or degree"
                        />
                      </div>
                      <div className="col-sm-4">
                        <label className="form-label small text-secondary mb-1">Graduation Year</label>
                        <select
                          value={form.graduation_year}
                          onChange={(e) => set('graduation_year', e.target.value)}
                          className="form-select form-select-sm"
                          style={{ borderRadius: '8px' }}
                        >
                          {['2025', '2026', '2027', '2028', '2029'].map((y) => (
                            <option key={y}>{y}</option>
                          ))}
                        </select>
                      </div>
                      <div className="col-sm-3">
                        <label className="form-label small text-secondary mb-1">Current CGPA</label>
                        <input
                          type="number"
                          step="0.01"
                          value={form.cgpa}
                          onChange={(e) => set('cgpa', e.target.value)}
                          className="form-control form-control-sm"
                          style={{ borderRadius: '8px' }}
                          placeholder="Enter CGPA"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {role === 'recruiter' && (
                  <div className="p-3 mb-3 rounded-3" style={{ backgroundColor: 'rgba(16, 185, 129, 0.04)', border: '1px solid rgba(16, 185, 129, 0.2)' }}>
                    <div className="fw-bold small mb-2 text-success">
                      🏢 Corporate Employer Details
                    </div>
                    <div className="mb-2">
                      <label className="form-label small text-secondary mb-1">Company Name *</label>
                      <input
                        required
                        value={form.company_name}
                        onChange={(e) => set('company_name', e.target.value)}
                        className="form-control form-control-sm"
                        style={{ borderRadius: '8px' }}
                        placeholder="Enter company name"
                      />
                    </div>
                    <div className="row g-2">
                      <div className="col-sm-6">
                        <label className="form-label small text-secondary mb-1">Website URL</label>
                        <input
                          value={form.website}
                          onChange={(e) => set('website', e.target.value)}
                          className="form-control form-control-sm"
                          style={{ borderRadius: '8px' }}
                          placeholder="Enter website URL"
                        />
                      </div>
                      <div className="col-sm-6">
                        <label className="form-label small text-secondary mb-1">Industry</label>
                        <input
                          value={form.industry}
                          onChange={(e) => set('industry', e.target.value)}
                          className="form-control form-control-sm"
                          style={{ borderRadius: '8px' }}
                          placeholder="Enter industry"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {role === 'coordinator' && (
                  <div className="p-3 mb-3 rounded-3" style={{ backgroundColor: 'rgba(139, 92, 246, 0.04)', border: '1px solid rgba(139, 92, 246, 0.2)' }}>
                    <div className="fw-bold small mb-2 text-primary">
                      🛡️ Placement Cell Authority
                    </div>
                    <div className="row g-2 mb-2">
                      <div className="col-sm-6">
                        <label className="form-label small text-secondary mb-1">Institution Name</label>
                        <input
                          value={form.institution}
                          onChange={(e) => set('institution', e.target.value)}
                          className="form-control form-control-sm"
                          style={{ borderRadius: '8px' }}
                          placeholder="Enter institution name"
                        />
                      </div>
                      <div className="col-sm-6">
                        <label className="form-label small text-secondary mb-1">Department</label>
                        <input
                          value={form.department}
                          onChange={(e) => set('department', e.target.value)}
                          className="form-control form-control-sm"
                          style={{ borderRadius: '8px' }}
                          placeholder="Enter department"
                        />
                      </div>
                    </div>
                    <div>
                      <div className="d-flex justify-content-between align-items-center mb-1">
                        <label className="form-label small text-secondary mb-0">
                          Coordinator Authorization Code *
                        </label>
                        <button
                          type="button"
                          onClick={() => set('invite_code', 'COORD-2026')}
                          className="btn btn-link p-0 text-decoration-none small fw-semibold"
                          style={{ fontSize: '0.75rem' }}
                        >
                          Use code: COORD-2026
                        </button>
                      </div>
                      <div className="position-relative">
                        <KeyRound size={15} className="position-absolute text-muted" style={{ left: '10px', top: '50%', transform: 'translateY(-50%)' }} />
                        <input
                          required
                          value={form.invite_code}
                          onChange={(e) => set('invite_code', e.target.value)}
                          className="form-control form-control-sm"
                          style={{ paddingLeft: '32px', borderRadius: '8px' }}
                          placeholder="e.g. COORD-2026"
                        />
                      </div>
                      <div className="text-muted mt-1" style={{ fontSize: '0.72rem' }}>
                        Security code issued by College Administration. Default for this platform is <code className="text-primary fw-bold">COORD-2026</code>.
                      </div>
                    </div>
                  </div>
                )}

                {/* ── 5. PASSWORDS (AT THE BOTTOM) ── */}
                <div className="row g-3 mb-4">
                  <div className="col-sm-6">
                    <label className="form-label small fw-semibold text-secondary mb-1">Password *</label>
                    <div className="position-relative">
                      <Lock
                        size={16}
                        className="position-absolute text-muted"
                        style={{ left: '12px', top: '50%', transform: 'translateY(-50%)' }}
                      />
                      <input
                        type={showPass ? 'text' : 'password'}
                        required
                        name="new-password"
                        autoComplete="new-password"
                        value={form.password}
                        onChange={(e) => set('password', e.target.value)}
                        className="form-control"
                        style={{ paddingLeft: '38px', borderRadius: '10px', fontSize: '0.9rem', borderColor: 'var(--tm-border)' }}
                        placeholder="Enter password (min 6 characters)"
                        minLength={6}
                      />
                    </div>
                  </div>
                  <div className="col-sm-6">
                    <label className="form-label small fw-semibold text-secondary mb-1">Confirm Password *</label>
                    <div className="position-relative">
                      <input
                        type={showPass ? 'text' : 'password'}
                        required
                        name="confirm-password"
                        autoComplete="new-password"
                        value={form.confirm_password}
                        onChange={(e) => set('confirm_password', e.target.value)}
                        className="form-control"
                        style={{ paddingRight: '38px', borderRadius: '10px', fontSize: '0.9rem', borderColor: 'var(--tm-border)' }}
                        placeholder="Confirm password"
                        minLength={6}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPass((p) => !p)}
                        className="btn position-absolute text-muted p-0 border-0"
                        style={{ right: '12px', top: '50%', transform: 'translateY(-50%)' }}
                        title={showPass ? 'Hide password' : 'Show password'}
                      >
                        {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                    </div>
                    {form.confirm_password && form.password !== form.confirm_password && (
                      <div className="text-danger mt-1" style={{ fontSize: '0.72rem' }}>
                        Passwords do not match
                      </div>
                    )}
                    {form.confirm_password && form.password === form.confirm_password && (
                      <div className="text-success mt-1" style={{ fontSize: '0.72rem' }}>
                        ✓ Passwords match
                      </div>
                    )}
                  </div>
                </div>

                {/* ── SUBMIT BUTTON ── */}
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
                      Complete Registration <ArrowRight size={16} />
                    </>
                  )}
                </button>
              </form>

              <div className="text-center mt-4 pt-3 border-top small text-muted" style={{ borderColor: 'var(--tm-border)' }}>
                Already have an account?{' '}
                <Link to="/login" className="fw-semibold text-decoration-none" style={{ color: 'var(--tm-primary)' }}>
                  Sign in here
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
