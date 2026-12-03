import { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import * as api from '../api.js';
import {
  BrainCircuit, LayoutDashboard, Users, Briefcase, Award, Building2,
  LogOut, Menu, X, Home, Plus, Trash2, CheckCircle2, AlertCircle,
  Bell, Shield, RefreshCw, Edit2, Eye, EyeOff, Search,
  ChevronRight, UserPlus, Settings,
} from 'lucide-react';

function Toast({ msg, type, onClose }) {
  if (!msg) return null;
  const cls = type === 'success' ? 'alert-success' : type === 'error' ? 'alert-danger' : 'alert-info';
  return (
    <div className={`alert ${cls} d-flex align-items-center gap-2 shadow position-fixed bottom-0 end-0 m-4`}
      style={{ zIndex: 9999, minWidth: 280, maxWidth: 420 }} role="alert">
      {type === 'success' ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
      <span className="flex-grow-1">{msg}</span>
      <button onClick={onClose} className="btn-close ms-auto" />
    </div>
  );
}

const ROLE_BADGE = {
  student: 'bg-primary',
  recruiter: 'bg-info text-dark',
  coordinator: 'bg-success',
  admin: 'bg-dark',
};

const EMPTY_USER = {
  first_name: '', last_name: '', email: '', role: 'student', password: '',
  college: '', course: '', graduation_year: '2026',
  company_name: '', website: '', is_verified: false,
  institution: '', department: '', is_staff: false,
};

export default function AdminDashboardPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [tab, setTab] = useState('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [toast, setToast] = useState(null);
  const showToast = (msg, type = 'info') => { setToast({ msg, type }); setTimeout(() => setToast(null), 3500); };

  // Data
  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [skills, setSkills] = useState([]);
  const [loading, setLoading] = useState(true);

  // User management
  const [userSearch, setUserSearch] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState('');
  const [showCreateUser, setShowCreateUser] = useState(false);
  const [createForm, setCreateForm] = useState(EMPTY_USER);
  const [createLoading, setCreateLoading] = useState(false);
  const [showPass, setShowPass] = useState(false);
  const [editUser, setEditUser] = useState(null);
  const [editForm, setEditForm] = useState({});
  const [editLoading, setEditLoading] = useState(false);

  // Skills management
  const [newSkillName, setNewSkillName] = useState('');
  const [skillLoading, setSkillLoading] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [statsRes, usersRes, jobsRes, companiesRes, skillsRes] = await Promise.allSettled([
        api.getAdminDashboard(),
        api.listAdminUsers({ page_size: 100 }),
        api.listAdminJobs({ page_size: 100 }),
        api.listAdminCompanies(),
        api.listAdminSkills(),
      ]);
      if (statsRes.status === 'fulfilled') setStats(statsRes.value);
      if (usersRes.status === 'fulfilled') setUsers(Array.isArray(usersRes.value) ? usersRes.value : (usersRes.value?.results || []));
      if (jobsRes.status === 'fulfilled') setJobs(Array.isArray(jobsRes.value) ? jobsRes.value : (jobsRes.value?.results || []));
      if (companiesRes.status === 'fulfilled') setCompanies(Array.isArray(companiesRes.value) ? companiesRes.value : (companiesRes.value?.results || []));
      if (skillsRes.status === 'fulfilled') setSkills(Array.isArray(skillsRes.value) ? skillsRes.value : (skillsRes.value?.results || []));
    } finally { setLoading(false); }
  }, []);

  useEffect(() => {
    // Guard: only staff/superuser can see this page
    if (user && !user.is_staff && !user.is_superuser) {
      navigate('/dashboard', { replace: true });
      return;
    }
    loadAll();
  }, [user, navigate, loadAll]);

  const handleCreateUser = async (e) => {
    e.preventDefault();
    setCreateLoading(true);
    try {
      await api.adminCreateUser({ ...createForm, role: createForm.role });
      await loadAll();
      setShowCreateUser(false);
      setCreateForm(EMPTY_USER);
      showToast('User created successfully!', 'success');
    } catch (err) {
      const msgs = typeof err === 'object' ? Object.values(err).flat().join(' ') : 'Could not create user.';
      showToast(msgs, 'error');
    } finally { setCreateLoading(false); }
  };

  const handleUpdateUser = async (e) => {
    e.preventDefault();
    setEditLoading(true);
    try {
      await api.updateAdminUser(editUser.id, editForm);
      await loadAll();
      setEditUser(null);
      showToast('User updated!', 'success');
    } catch { showToast('Could not update user.', 'error'); }
    finally { setEditLoading(false); }
  };

  const handleDeleteUser = async (uid) => {
    if (!confirm('Delete this user? This cannot be undone.')) return;
    try {
      await api.deleteAdminUser(uid);
      await loadAll();
      showToast('User deleted.', 'info');
    } catch (err) {
      showToast(err?.error || 'Cannot delete user.', 'error');
    }
  };

  const handleToggleActive = async (u) => {
    try {
      await api.updateAdminUser(u.id, { is_active: !u.is_active });
      await loadAll();
      showToast(u.is_active ? 'User deactivated.' : 'User activated.', 'info');
    } catch { showToast('Could not update user.', 'error'); }
  };

  const handleVerifyCompany = async (id, isVerified) => {
    try {
      await api.adminVerifyCompany(id, isVerified);
      await loadAll();
      showToast(isVerified ? 'Company verified! Recruiter can now log in.' : 'Verification revoked.', 'success');
    } catch { showToast('Could not update verification.', 'error'); }
  };

  const handleAddSkill = async (e) => {
    e.preventDefault();
    if (!newSkillName.trim()) return;
    setSkillLoading(true);
    try {
      await api.adminCreateSkill({ name: newSkillName.trim() });
      await loadAll();
      setNewSkillName('');
      showToast('Skill added!', 'success');
    } catch { showToast('Skill already exists or error.', 'error'); }
    finally { setSkillLoading(false); }
  };

  const handleDeleteSkill = async (id) => {
    if (!confirm('Delete this skill?')) return;
    try {
      await api.adminDeleteSkill(id);
      await loadAll();
      showToast('Skill deleted.', 'info');
    } catch { showToast('Could not delete skill.', 'error'); }
  };

  const filteredUsers = users.filter(u => {
    const matchRole = !userRoleFilter || u.role === userRoleFilter;
    const matchSearch = !userSearch ||
      u.email?.toLowerCase().includes(userSearch.toLowerCase()) ||
      u.first_name?.toLowerCase().includes(userSearch.toLowerCase()) ||
      u.last_name?.toLowerCase().includes(userSearch.toLowerCase()) ||
      u.username?.toLowerCase().includes(userSearch.toLowerCase());
    return matchRole && matchSearch;
  });

  const navItems = [
    { id: 'overview', icon: LayoutDashboard, label: 'Overview' },
    { id: 'users', icon: Users, label: 'Users', badge: stats?.total_users },
    { id: 'companies', icon: Building2, label: 'Companies', badge: stats?.pending_companies },
    { id: 'jobs', icon: Briefcase, label: 'All Jobs', badge: stats?.total_jobs },
    { id: 'skills', icon: Award, label: 'Skills Catalog', badge: stats?.total_skills },
  ];

  const avatarUrl = `https://ui-avatars.com/api/?name=${encodeURIComponent(user?.email || 'Admin')}&background=102A56&color=fff&size=128`;

  return (
    <div className="dash-root">
      <Toast msg={toast?.msg} type={toast?.type} onClose={() => setToast(null)} />

      {/* ── CREATE USER MODAL ── */}
      {showCreateUser && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 1055, overflowY: 'auto', padding: '2rem 1rem' }}
          className="d-flex align-items-start justify-content-center">
          <div className="tm-card p-4 w-100" style={{ maxWidth: 560 }}>
            <div className="d-flex justify-content-between align-items-center mb-4">
              <h5 className="mb-0 fw-bold d-flex align-items-center gap-2" style={{ color: '#102A56' }}>
                <UserPlus size={20} /> Create New User
              </h5>
              <button onClick={() => setShowCreateUser(false)} className="btn-close" />
            </div>
            <form onSubmit={handleCreateUser}>
              <div className="row g-3 mb-3">
                <div className="col-12 col-md-6">
                  <label className="form-label fw-semibold small">First Name</label>
                  <input className="form-control" value={createForm.first_name} onChange={e => setCreateForm(p => ({ ...p, first_name: e.target.value }))} placeholder="First name" />
                </div>
                <div className="col-12 col-md-6">
                  <label className="form-label fw-semibold small">Last Name</label>
                  <input className="form-control" value={createForm.last_name} onChange={e => setCreateForm(p => ({ ...p, last_name: e.target.value }))} placeholder="Last name" />
                </div>
                <div className="col-12">
                  <label className="form-label fw-semibold small">Email *</label>
                  <input required type="email" className="form-control" value={createForm.email} onChange={e => setCreateForm(p => ({ ...p, email: e.target.value }))} placeholder="user@example.com" />
                </div>
                <div className="col-12">
                  <label className="form-label fw-semibold small">Role *</label>
                  <select required className="form-select" value={createForm.role} onChange={e => setCreateForm(p => ({ ...p, role: e.target.value }))}>
                    <option value="student">Student</option>
                    <option value="recruiter">Recruiter</option>
                    <option value="coordinator">Coordinator</option>
                  </select>
                </div>

                {/* Student fields */}
                {createForm.role === 'student' && (
                  <>
                    <div className="col-12 col-md-6">
                      <label className="form-label fw-semibold small">College</label>
                      <input className="form-control" value={createForm.college} onChange={e => setCreateForm(p => ({ ...p, college: e.target.value }))} placeholder="College name" />
                    </div>
                    <div className="col-12 col-md-6">
                      <label className="form-label fw-semibold small">Course</label>
                      <input className="form-control" value={createForm.course} onChange={e => setCreateForm(p => ({ ...p, course: e.target.value }))} placeholder="B.Tech CSE" />
                    </div>
                    <div className="col-12 col-md-6">
                      <label className="form-label fw-semibold small">Graduation Year</label>
                      <input type="number" className="form-control" value={createForm.graduation_year} onChange={e => setCreateForm(p => ({ ...p, graduation_year: e.target.value }))} placeholder="2026" />
                    </div>
                  </>
                )}

                {/* Recruiter fields */}
                {createForm.role === 'recruiter' && (
                  <>
                    <div className="col-12">
                      <label className="form-label fw-semibold small">Company Name</label>
                      <input className="form-control" value={createForm.company_name} onChange={e => setCreateForm(p => ({ ...p, company_name: e.target.value }))} placeholder="Company Pvt. Ltd." />
                    </div>
                    <div className="col-12">
                      <label className="form-label fw-semibold small">Company Website</label>
                      <input className="form-control" value={createForm.website} onChange={e => setCreateForm(p => ({ ...p, website: e.target.value }))} placeholder="https://company.com" />
                    </div>
                    <div className="col-12">
                      <div className="form-check">
                        <input className="form-check-input" type="checkbox" id="isVerified" checked={createForm.is_verified}
                          onChange={e => setCreateForm(p => ({ ...p, is_verified: e.target.checked }))} />
                        <label className="form-check-label small fw-semibold" htmlFor="isVerified">
                          Mark as Verified (allow immediate login)
                        </label>
                      </div>
                    </div>
                  </>
                )}

                {/* Coordinator fields */}
                {createForm.role === 'coordinator' && (
                  <>
                    <div className="col-12">
                      <label className="form-label fw-semibold small">Institution</label>
                      <input className="form-control" value={createForm.institution} onChange={e => setCreateForm(p => ({ ...p, institution: e.target.value }))} placeholder="University / College name" />
                    </div>
                    <div className="col-12">
                      <label className="form-label fw-semibold small">Department</label>
                      <input className="form-control" value={createForm.department} onChange={e => setCreateForm(p => ({ ...p, department: e.target.value }))} placeholder="Placement Cell" />
                    </div>
                  </>
                )}

                <div className="col-12">
                  <label className="form-label fw-semibold small">Password *</label>
                  <div className="input-group">
                    <input required type={showPass ? 'text' : 'password'} className="form-control" value={createForm.password}
                      onChange={e => setCreateForm(p => ({ ...p, password: e.target.value }))} placeholder="Min 8 characters" />
                    <button type="button" className="btn btn-outline-secondary" onClick={() => setShowPass(p => !p)}>
                      {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>

                <div className="col-12">
                  <div className="form-check">
                    <input className="form-check-input" type="checkbox" id="isStaff" checked={createForm.is_staff}
                      onChange={e => setCreateForm(p => ({ ...p, is_staff: e.target.checked }))} />
                    <label className="form-check-label small fw-semibold" htmlFor="isStaff">
                      Grant Admin / Staff access
                    </label>
                  </div>
                </div>
              </div>

              <div className="d-flex gap-2">
                <button type="submit" disabled={createLoading} className="btn btn-primary flex-grow-1 d-flex align-items-center justify-content-center gap-2">
                  {createLoading && <span className="spinner-border spinner-border-sm" />}
                  {createLoading ? 'Creating...' : 'Create User'}
                </button>
                <button type="button" onClick={() => setShowCreateUser(false)} className="btn btn-secondary">Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── EDIT USER MODAL ── */}
      {editUser && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 1055, overflowY: 'auto', padding: '2rem 1rem' }}
          className="d-flex align-items-start justify-content-center">
          <div className="tm-card p-4 w-100" style={{ maxWidth: 480 }}>
            <div className="d-flex justify-content-between align-items-center mb-4">
              <h5 className="mb-0 fw-bold d-flex align-items-center gap-2" style={{ color: '#102A56' }}>
                <Edit2 size={18} /> Edit User
              </h5>
              <button onClick={() => setEditUser(null)} className="btn-close" />
            </div>
            <form onSubmit={handleUpdateUser}>
              <div className="row g-3 mb-3">
                <div className="col-12 col-md-6">
                  <label className="form-label fw-semibold small">First Name</label>
                  <input className="form-control" value={editForm.first_name || ''} onChange={e => setEditForm(p => ({ ...p, first_name: e.target.value }))} />
                </div>
                <div className="col-12 col-md-6">
                  <label className="form-label fw-semibold small">Last Name</label>
                  <input className="form-control" value={editForm.last_name || ''} onChange={e => setEditForm(p => ({ ...p, last_name: e.target.value }))} />
                </div>
                <div className="col-12">
                  <label className="form-label fw-semibold small text-muted">Email (read-only)</label>
                  <input className="form-control bg-light" value={editUser.email} disabled />
                </div>
                <div className="col-12">
                  <label className="form-label fw-semibold small">New Password <span className="text-muted fw-normal">(leave blank to keep)</span></label>
                  <input type="password" className="form-control" value={editForm.password || ''} onChange={e => setEditForm(p => ({ ...p, password: e.target.value }))} placeholder="Leave blank to keep current password" />
                </div>
                <div className="col-12 d-flex gap-4">
                  <div className="form-check">
                    <input className="form-check-input" type="checkbox" id="eIsActive" checked={editForm.is_active ?? true}
                      onChange={e => setEditForm(p => ({ ...p, is_active: e.target.checked }))} />
                    <label className="form-check-label small" htmlFor="eIsActive">Active</label>
                  </div>
                  <div className="form-check">
                    <input className="form-check-input" type="checkbox" id="eIsStaff" checked={editForm.is_staff ?? false}
                      onChange={e => setEditForm(p => ({ ...p, is_staff: e.target.checked }))} />
                    <label className="form-check-label small" htmlFor="eIsStaff">Staff / Admin</label>
                  </div>
                </div>
              </div>
              <div className="d-flex gap-2">
                <button type="submit" disabled={editLoading} className="btn btn-primary flex-grow-1 d-flex align-items-center justify-content-center gap-2">
                  {editLoading && <span className="spinner-border spinner-border-sm" />}
                  {editLoading ? 'Saving...' : 'Save Changes'}
                </button>
                <button type="button" onClick={() => setEditUser(null)} className="btn btn-secondary">Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── SIDEBAR OVERLAY ── */}
      {sidebarOpen && (
        <div className="position-fixed top-0 start-0 w-100 h-100"
          style={{ background: 'rgba(0,0,0,0.4)', zIndex: 999 }}
          onClick={() => setSidebarOpen(false)} />
      )}

      {/* ── SIDEBAR ── */}
      <aside className={`dash-sidebar${sidebarOpen ? ' translate-x-0' : ''}`}>
        <div className="p-4" style={{ borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
          <Link to="/" className="d-flex align-items-center gap-2 text-decoration-none mb-3">
            <div className="d-flex align-items-center justify-content-center rounded-3"
              style={{ width: 36, height: 36, background: 'linear-gradient(135deg, #102A56, #0866FF)' }}>
              <BrainCircuit size={18} color="#fff" />
            </div>
            <span className="fw-bold fs-5 text-white">Talent<span style={{ color: '#408CFF' }}>Mesh</span></span>
          </Link>
          <div className="d-flex align-items-center gap-2">
            <img src={avatarUrl} alt="avatar" className="rounded-circle"
              style={{ width: 38, height: 38, border: '2px solid rgba(255,255,255,0.25)' }} />
            <div className="overflow-hidden">
              <p className="mb-0 fw-semibold text-white text-truncate" style={{ fontSize: '0.85rem' }}>
                {user?.first_name || user?.email?.split('@')[0]}
              </p>
              <span className="badge bg-warning text-dark" style={{ fontSize: '0.68rem' }}>
                &#9733; Administrator
              </span>
            </div>
          </div>
        </div>

        <nav className="flex-grow-1 py-3">
          <p className="px-4 mb-2 text-uppercase fw-bold" style={{ fontSize: '0.68rem', color: '#94a3b8', letterSpacing: '0.08em' }}>
            Admin Panel
          </p>
          {navItems.map(({ id, icon: Icon, label, badge }) => (
            <button key={id} onClick={() => { setTab(id); setSidebarOpen(false); }}
              className={`nav-item${tab === id ? ' active' : ''} d-flex align-items-center gap-2`}>
              <Icon size={17} />
              <span className="flex-grow-1 text-start">{label}</span>
              {badge > 0 && (
                <span className="badge rounded-pill bg-warning text-dark" style={{ fontSize: '0.72rem' }}>{badge}</span>
              )}
            </button>
          ))}
        </nav>

        <div className="p-3" style={{ borderTop: '1px solid rgba(255,255,255,0.08)' }}>
          <a href="/admin/" target="_blank" rel="noreferrer"
            className="nav-item d-flex align-items-center gap-2 text-decoration-none mb-1"
            style={{ color: 'rgba(255,255,255,0.6)' }}>
            <Settings size={16} /> Django Admin
          </a>
          <button onClick={() => { logout(); navigate('/login?logout=true'); }}
            className="nav-item text-danger d-flex align-items-center gap-2 w-100">
            <LogOut size={16} /> Sign Out
          </button>
        </div>
      </aside>

      {/* ── MAIN CONTENT ── */}
      <div className="dash-content">
        {/* Topbar */}
        <div className="dash-topbar">
          <div className="d-flex align-items-center gap-3">
            <button onClick={() => setSidebarOpen(true)} className="btn btn-light d-lg-none border-0"><Menu size={20} /></button>
            <div>
              <h1 className="mb-0 fw-bold" style={{ fontSize: '1.1rem', color: '#102A56' }}>
                {navItems.find(n => n.id === tab)?.label || 'Admin Panel'}
              </h1>
              <p className="mb-0" style={{ fontSize: '0.78rem', color: '#6b7c93' }}>TalentMesh Administrator</p>
            </div>
          </div>
          <div className="d-flex align-items-center gap-2">
            <Link to="/" className="btn btn-light btn-sm d-none d-sm-inline-flex align-items-center gap-1 border">
              <Home size={14} /> Home
            </Link>
            <button onClick={loadAll} className="btn btn-secondary btn-sm d-flex align-items-center gap-1">
              <RefreshCw size={14} /> Refresh
            </button>
            {tab === 'users' && (
              <button onClick={() => setShowCreateUser(true)} className="btn btn-primary btn-sm d-flex align-items-center gap-1">
                <UserPlus size={14} /> New User
              </button>
            )}
          </div>
        </div>

        {/* Content */}
        <main className="p-4">
          {loading ? (
            <div className="d-flex align-items-center justify-content-center" style={{ height: 300 }}>
              <div className="spinner-border text-primary" style={{ width: 44, height: 44 }} role="status" />
            </div>
          ) : (
            <div className="mx-auto" style={{ maxWidth: 1200 }}>

              {/* ── OVERVIEW ── */}
              {tab === 'overview' && (
                <div>
                  {/* Welcome */}
                  <div className="tm-card p-4 mb-4 text-white"
                    style={{ background: 'linear-gradient(135deg, #102A56 0%, #1a4080 50%, #0866FF 100%)' }}>
                    <div className="d-flex align-items-center gap-3">
                      <div className="d-flex align-items-center justify-content-center rounded-3"
                        style={{ width: 54, height: 54, background: 'rgba(255,255,255,0.15)' }}>
                        <Shield size={28} color="#fff" />
                      </div>
                      <div>
                        <p className="mb-0 small" style={{ color: '#bfdbfe' }}>Logged in as Administrator</p>
                        <h3 className="mb-0 fw-bold">{user?.first_name ? `${user.first_name} ${user.last_name}` : user?.email}</h3>
                        <p className="mb-0 small" style={{ color: '#bfdbfe' }}>Full platform management access</p>
                      </div>
                    </div>
                  </div>

                  {/* KPI Grid */}
                  <div className="row g-3 mb-4">
                    {[
                      { label: 'Total Users', value: stats?.total_users || 0, icon: Users, bg: '#eff6ff', color: 'text-primary', action: () => setTab('users') },
                      { label: 'Students', value: stats?.students || 0, icon: Users, bg: '#f0fdf4', color: 'text-success', action: () => { setUserRoleFilter('student'); setTab('users'); } },
                      { label: 'Recruiters', value: stats?.recruiters || 0, icon: Building2, bg: '#faf5ff', color: 'text-purple', action: () => { setUserRoleFilter('recruiter'); setTab('users'); } },
                      { label: 'Coordinators', value: stats?.coordinators || 0, icon: Shield, bg: '#fff7ed', color: 'text-warning', action: () => { setUserRoleFilter('coordinator'); setTab('users'); } },
                      { label: 'Total Jobs', value: stats?.total_jobs || 0, icon: Briefcase, bg: '#eff6ff', color: 'text-primary', action: () => setTab('jobs') },
                      { label: 'Published Jobs', value: stats?.published_jobs || 0, icon: CheckCircle2, bg: '#f0fdf4', color: 'text-success', action: () => setTab('jobs') },
                      { label: 'Pending Verification', value: stats?.pending_companies || 0, icon: Building2, bg: '#fef9c3', color: 'text-warning', action: () => setTab('companies') },
                      { label: 'Total Applications', value: stats?.total_applications || 0, icon: Award, bg: '#fdf4ff', color: 'text-purple' },
                    ].map(({ label, value, icon: Icon, bg, color, action }) => (
                      <div key={label} className="col-6 col-md-4 col-lg-3">
                        <div className={`metric-card h-100${action ? ' cursor-pointer' : ''}`}
                          onClick={action} style={{ cursor: action ? 'pointer' : 'default' }}>
                          <div className="d-flex align-items-center justify-content-center rounded-3 mb-2"
                            style={{ width: 40, height: 40, background: bg }}>
                            <Icon size={18} className={color} />
                          </div>
                          <div className="fw-bold" style={{ fontSize: '1.5rem', color: '#102A56' }}>{value}</div>
                          <div className="text-muted" style={{ fontSize: '0.8rem' }}>{label}</div>
                          {action && <div className="d-flex align-items-center gap-1 text-primary mt-1" style={{ fontSize: '0.75rem' }}>
                            View <ChevronRight size={12} />
                          </div>}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Quick actions */}
                  <div className="tm-card p-4">
                    <h5 className="fw-bold mb-3" style={{ color: '#102A56' }}>Quick Actions</h5>
                    <div className="row g-3">
                      {[
                        { label: 'Create New User', desc: 'Add a student, recruiter or coordinator', icon: UserPlus, action: () => { setTab('users'); setShowCreateUser(true); } },
                        { label: 'Verify Companies', desc: `${stats?.pending_companies || 0} pending verification`, icon: Building2, action: () => setTab('companies') },
                        { label: 'Manage Skills', desc: `${stats?.total_skills || 0} skills in catalog`, icon: Award, action: () => setTab('skills') },
                        { label: 'Django Admin', desc: 'Full database management', icon: Settings, action: () => window.open('/admin/', '_blank') },
                      ].map(({ label, desc, icon: Icon, action }) => (
                        <div key={label} className="col-12 col-sm-6 col-lg-3">
                          <button onClick={action}
                            className="btn btn-light border w-100 h-100 text-start p-3 d-flex align-items-start gap-3">
                            <div className="d-flex align-items-center justify-content-center rounded-3 flex-shrink-0"
                              style={{ width: 40, height: 40, background: '#eff6ff' }}>
                              <Icon size={18} className="text-primary" />
                            </div>
                            <div>
                              <div className="fw-semibold" style={{ fontSize: '0.88rem', color: '#102A56' }}>{label}</div>
                              <div className="text-muted" style={{ fontSize: '0.78rem' }}>{desc}</div>
                            </div>
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* ── USERS ── */}
              {tab === 'users' && (
                <div>
                  <div className="d-flex flex-column flex-sm-row justify-content-between align-items-start align-items-sm-center gap-3 mb-4">
                    <div>
                      <h4 className="mb-0 fw-bold" style={{ color: '#102A56' }}>All Users</h4>
                      <p className="mb-0 text-muted small">{filteredUsers.length} of {users.length} users</p>
                    </div>
                    <div className="d-flex gap-2 flex-wrap">
                      <div className="position-relative">
                        <Search size={14} className="position-absolute text-muted" style={{ left: 10, top: '50%', transform: 'translateY(-50%)' }} />
                        <input value={userSearch} onChange={e => setUserSearch(e.target.value)}
                          className="form-control form-control-sm ps-5" placeholder="Search users..." style={{ width: 180 }} />
                      </div>
                      <select className="form-select form-select-sm" value={userRoleFilter} onChange={e => setUserRoleFilter(e.target.value)} style={{ width: 130 }}>
                        <option value="">All Roles</option>
                        <option value="student">Students</option>
                        <option value="recruiter">Recruiters</option>
                        <option value="coordinator">Coordinators</option>
                      </select>
                      <button onClick={() => setShowCreateUser(true)} className="btn btn-primary btn-sm d-flex align-items-center gap-1">
                        <UserPlus size={14} /> New User
                      </button>
                    </div>
                  </div>

                  <div className="tm-card overflow-hidden">
                    <div className="table-responsive">
                      <table className="table table-hover mb-0">
                        <thead>
                          <tr>
                            <th>#</th>
                            <th>Name / Email</th>
                            <th>Username</th>
                            <th>Role</th>
                            <th>Status</th>
                            <th>Joined</th>
                            <th>Actions</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filteredUsers.length === 0 ? (
                            <tr><td colSpan={7} className="text-center text-muted py-5">No users found</td></tr>
                          ) : filteredUsers.map(u => (
                            <tr key={u.id}>
                              <td className="text-muted small">{u.id}</td>
                              <td>
                                <div className="fw-semibold" style={{ fontSize: '0.88rem', color: '#102A56' }}>
                                  {u.first_name || u.last_name ? `${u.first_name} ${u.last_name}`.trim() : '—'}
                                </div>
                                <div className="text-muted" style={{ fontSize: '0.78rem' }}>{u.email}</div>
                              </td>
                              <td className="text-muted small">{u.username || '—'}</td>
                              <td>
                                <span className={`badge ${ROLE_BADGE[u.role] || 'bg-secondary'}`}>
                                  {u.role}
                                </span>
                                {u.is_staff && <span className="badge bg-warning text-dark ms-1">staff</span>}
                              </td>
                              <td>
                                <span className={`badge ${u.is_active ? 'bg-success' : 'bg-secondary'}`}>
                                  {u.is_active ? 'Active' : 'Inactive'}
                                </span>
                              </td>
                              <td className="text-muted small">
                                {u.date_joined ? new Date(u.date_joined).toLocaleDateString('en-IN') : '—'}
                              </td>
                              <td>
                                <div className="d-flex gap-1 flex-wrap">
                                  <button onClick={() => { setEditUser(u); setEditForm({ first_name: u.first_name, last_name: u.last_name, is_active: u.is_active !== false, is_staff: u.is_staff || false, password: '' }); }}
                                    className="btn btn-outline-primary btn-sm d-flex align-items-center gap-1" style={{ fontSize: '0.75rem' }}>
                                    <Edit2 size={12} /> Edit
                                  </button>
                                  <button onClick={() => handleToggleActive(u)}
                                    className={`btn btn-sm ${u.is_active !== false ? 'btn-outline-warning' : 'btn-outline-success'}`}
                                    style={{ fontSize: '0.75rem' }}>
                                    {u.is_active !== false ? 'Deactivate' : 'Activate'}
                                  </button>
                                  {u.id !== user?.id && (
                                    <button onClick={() => handleDeleteUser(u.id)}
                                      className="btn btn-outline-danger btn-sm d-flex align-items-center gap-1" style={{ fontSize: '0.75rem' }}>
                                      <Trash2 size={12} />
                                    </button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* ── COMPANIES ── */}
              {tab === 'companies' && (
                <div>
                  <div className="mb-4">
                    <h4 className="mb-0 fw-bold" style={{ color: '#102A56' }}>Company Verification</h4>
                    <p className="mb-0 text-muted small">{companies.length} companies registered · {companies.filter(c => !c.is_verified).length} pending</p>
                  </div>

                  <div className="d-flex flex-column gap-3">
                    {companies.length === 0 ? (
                      <div className="tm-card p-5 text-center text-muted">
                        <Building2 size={36} className="mb-3 opacity-25" />
                        <p className="fw-semibold">No companies registered yet</p>
                      </div>
                    ) : companies.map(company => (
                      <div key={company.id} className="tm-card p-4">
                        <div className="d-flex flex-column flex-sm-row align-items-sm-center gap-3">
                          <div className="d-flex align-items-center justify-content-center rounded-3 flex-shrink-0"
                            style={{ width: 48, height: 48, background: company.is_verified ? '#f0fdf4' : '#fffbeb' }}>
                            <Building2 size={22} className={company.is_verified ? 'text-success' : 'text-warning'} />
                          </div>
                          <div className="flex-grow-1">
                            <div className="d-flex flex-wrap align-items-center gap-2 mb-1">
                              <h5 className="mb-0 fw-bold" style={{ color: '#102A56' }}>{company.company_name}</h5>
                              <span className={`badge ${company.is_verified ? 'bg-success' : 'bg-warning text-dark'}`}>
                                {company.is_verified ? 'Verified' : 'Pending'}
                              </span>
                            </div>
                            <p className="mb-0 text-muted small">{company.email} · {company.recruiter_name}</p>
                            {company.website && (
                              <a href={company.website} target="_blank" rel="noreferrer"
                                className="text-primary small text-decoration-none">{company.website}</a>
                            )}
                          </div>
                          <div className="d-flex gap-2">
                            {company.is_verified ? (
                              <button onClick={() => handleVerifyCompany(company.id, false)}
                                className="btn btn-outline-warning btn-sm">Revoke</button>
                            ) : (
                              <button onClick={() => handleVerifyCompany(company.id, true)}
                                className="btn btn-success btn-sm d-flex align-items-center gap-1">
                                <CheckCircle2 size={14} /> Verify & Allow Login
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* ── JOBS ── */}
              {tab === 'jobs' && (
                <div>
                  <div className="mb-4">
                    <h4 className="mb-0 fw-bold" style={{ color: '#102A56' }}>All Job Postings</h4>
                    <p className="mb-0 text-muted small">{jobs.length} jobs across all recruiters</p>
                  </div>

                  <div className="tm-card overflow-hidden">
                    <div className="table-responsive">
                      <table className="table table-hover mb-0">
                        <thead>
                          <tr>
                            <th>#</th>
                            <th>Job Title</th>
                            <th>Company</th>
                            <th>Location</th>
                            <th>Type</th>
                            <th>Status</th>
                            <th>Deadline</th>
                          </tr>
                        </thead>
                        <tbody>
                          {jobs.length === 0 ? (
                            <tr><td colSpan={7} className="text-center text-muted py-5">No jobs found</td></tr>
                          ) : jobs.map(job => (
                            <tr key={job.id}>
                              <td className="text-muted small">{job.id}</td>
                              <td className="fw-semibold" style={{ fontSize: '0.88rem', color: '#102A56' }}>{job.title}</td>
                              <td className="text-muted small">{job.company_name}</td>
                              <td className="text-muted small">{job.location}</td>
                              <td><span className="badge bg-secondary bg-opacity-10 text-secondary">{job.employment_type?.replace('_', ' ')}</span></td>
                              <td>
                                <span className={`badge ${job.status === 'published' ? 'bg-success' : job.status === 'pending' ? 'bg-warning text-dark' : job.status === 'rejected' ? 'bg-danger' : 'bg-secondary'}`}>
                                  {job.status}
                                </span>
                              </td>
                              <td className="text-muted small">{job.application_deadline}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* ── SKILLS ── */}
              {tab === 'skills' && (
                <div>
                  <div className="mb-4">
                    <h4 className="mb-0 fw-bold" style={{ color: '#102A56' }}>Skills Catalog</h4>
                    <p className="mb-0 text-muted small">{skills.length} skills · used for AI job matching</p>
                  </div>

                  {/* Add skill */}
                  <div className="tm-card p-4 mb-4">
                    <h5 className="fw-bold mb-3 d-flex align-items-center gap-2" style={{ color: '#102A56' }}>
                      <Plus size={18} /> Add New Skill
                    </h5>
                    <form onSubmit={handleAddSkill} className="d-flex gap-2" style={{ maxWidth: 400 }}>
                      <input
                        value={newSkillName}
                        onChange={e => setNewSkillName(e.target.value)}
                        className="form-control"
                        placeholder="e.g. React.js, Python, Machine Learning"
                      />
                      <button type="submit" disabled={skillLoading} className="btn btn-primary d-flex align-items-center gap-1 flex-shrink-0">
                        {skillLoading && <span className="spinner-border spinner-border-sm" />}
                        <Plus size={16} /> Add
                      </button>
                    </form>
                  </div>

                  {/* Skills list */}
                  <div className="tm-card p-4">
                    <div className="d-flex flex-wrap gap-2">
                      {skills.length === 0 ? (
                        <p className="text-muted small mb-0">No skills in the catalog. Add your first skill above.</p>
                      ) : skills.map(skill => (
                        <div key={skill.id} className="d-inline-flex align-items-center gap-1 px-3 py-2 rounded-3 border"
                          style={{ background: '#f8fafc', fontSize: '0.85rem', fontWeight: 600, color: '#102A56' }}>
                          {skill.name}
                          <button onClick={() => handleDeleteSkill(skill.id)}
                            className="btn-close ms-1" style={{ fontSize: '0.5rem' }} aria-label="Delete skill" />
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

            </div>
          )}
        </main>
      </div>
    </div>
  );
}

