import { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import * as api from '../api.js';
import {
  BrainCircuit, LayoutDashboard, Briefcase, Users, Bell, LogOut, Menu, X,
  Home, Plus, Building2, MapPin, Calendar, CheckCircle2, AlertCircle,
  Clock, FileText, TrendingUp, ChevronRight, Search, Trash2,
} from 'lucide-react';

function Toast({ msg, type, onClose }) {
  if (!msg) return null;
  const alertClass = type === 'success' ? 'alert-success' : type === 'error' ? 'alert-danger' : 'alert-info';
  return (
    <div
      className={`alert ${alertClass} d-flex align-items-center gap-2 shadow position-fixed bottom-0 end-0 m-4`}
      style={{ zIndex: 9999, minWidth: 280, maxWidth: 420 }}
      role="alert"
    >
      {type === 'success' ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
      <span className="flex-grow-1">{msg}</span>
      <button onClick={onClose} className="btn-close ms-auto" aria-label="Close" />
    </div>
  );
}

const getStatusBadge = (status) => {
  const map = {
    applied: 'bg-primary',
    under_review: 'bg-warning text-dark',
    shortlisted: 'bg-info',
    interview: 'bg-warning text-dark',
    selected: 'bg-success',
    rejected: 'bg-danger',
    draft: 'bg-secondary',
    pending: 'bg-warning text-dark',
    published: 'bg-success',
    closed: 'bg-danger',
  };
  return `badge ${map[status] || 'bg-secondary'}`;
};

const EMPTY_JOB = {
  title: '', description: '', location: '', employment_type: 'full_time',
  salary: '', minimum_cgpa: '', application_deadline: '',
  eligible_courses: [], required_skill_ids: [],
};

export default function RecruiterDashboardPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [tab, setTab] = useState('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [toast, setToast] = useState(null);
  const showToast = (msg, type = 'info') => { setToast({ msg, type }); setTimeout(() => setToast(null), 3500); };

  const [profile, setProfile] = useState(null);
  const [stats, setStats] = useState({});
  const [jobs, setJobs] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notifOpen, setNotifOpen] = useState(false);

  const [selectedJob, setSelectedJob] = useState(null);
  const [applicants, setApplicants] = useState([]);
  const [applicantSearch, setApplicantSearch] = useState('');
  const [loadingApplicants, setLoadingApplicants] = useState(false);

  const [showJobModal, setShowJobModal] = useState(false);
  const [jobForm, setJobForm] = useState(EMPTY_JOB);
  const [savingJob, setSavingJob] = useState(false);
  const [allSkills, setAllSkills] = useState([]);

  const [interviewApp, setInterviewApp] = useState(null);
  const [interviewForm, setInterviewForm] = useState({ scheduled_at: '', meeting_link: '', venue: '', notes: '' });
  const [savingInterview, setSavingInterview] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [prof, statsRes, jobsRes, notifsRes, skillsRes] = await Promise.allSettled([
        api.getRecruiterProfile(),
        api.getRecruiterDashboard(),
        api.listRecruiterJobs(),
        api.listRecruiterNotifications(),
        api.listSkills(),
      ]);
      if (prof.status === 'fulfilled') setProfile(prof.value);
      if (statsRes.status === 'fulfilled') setStats(statsRes.value);
      if (jobsRes.status === 'fulfilled') setJobs(Array.isArray(jobsRes.value) ? jobsRes.value : (jobsRes.value?.results || []));
      if (notifsRes.status === 'fulfilled') setNotifications(Array.isArray(notifsRes.value) ? notifsRes.value : (notifsRes.value?.results || []));
      if (skillsRes.status === 'fulfilled') setAllSkills(Array.isArray(skillsRes.value) ? skillsRes.value : (skillsRes.value?.results || []));
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { loadAll(); }, [loadAll]);

  const loadApplicants = async (jobId) => {
    setLoadingApplicants(true);
    try {
      const res = await api.getJobApplications(jobId);
      setApplicants(Array.isArray(res) ? res : (res?.results || []));
    } finally { setLoadingApplicants(false); }
  };

  const handleViewApplicants = (job) => {
    setSelectedJob(job);
    setApplicants([]);
    loadApplicants(job.id);
    setTab('applicants');
  };

  const handleSaveJob = async (e) => {
    e.preventDefault(); setSavingJob(true);
    try {
      const payload = { ...jobForm };
      if (payload.minimum_cgpa) payload.minimum_cgpa = parseFloat(payload.minimum_cgpa);
      else delete payload.minimum_cgpa;
      if (!payload.required_skill_ids) payload.required_skill_ids = [];
      const res = await api.createJob(payload);
      await loadAll();
      setShowJobModal(false);
      setJobForm(EMPTY_JOB);
      if (res?.status === 'published' || profile?.is_verified) {
        showToast('Job created & published to students!', 'success');
      } else {
        showToast('Job created! Submitted for coordinator approval.', 'success');
      }
    } catch (err) {
      const msgs = Object.values(err || {}).flat().join(' ');
      showToast(msgs || 'Could not create job.', 'error');
    } finally { setSavingJob(false); }
  };

  const handlePublishJob = async (jobId) => {
    try {
      await api.publishJob(jobId);
      await loadAll();
      showToast('Job published! Now visible to all students.', 'success');
    } catch {
      showToast('Could not publish job.', 'error');
    }
  };

  const handleSubmitApproval = async (jobId) => {
    try {
      await api.submitJobForApproval(jobId);
      await loadAll();
      showToast('Job submitted for coordinator approval!', 'success');
    } catch { showToast('Could not submit job.', 'error'); }
  };

  const handleDeleteJob = async (jobId) => {
    if (!confirm('Delete this job?')) return;
    try { await api.deleteJob(jobId); await loadAll(); showToast('Job deleted.', 'info'); }
    catch { showToast('Cannot delete published job.', 'error'); }
  };

  const handleUpdateStatus = async (appId, status) => {
    try {
      await api.updateApplicationStatus(appId, status);
      await loadApplicants(selectedJob.id);
      showToast('Status updated!', 'success');
    } catch { showToast('Could not update status.', 'error'); }
  };

  const handleScheduleInterview = async (e) => {
    e.preventDefault(); setSavingInterview(true);
    try {
      // Auto-prefix meeting link if user typed without scheme
      const payload = { ...interviewForm };
      if (payload.meeting_link && !payload.meeting_link.startsWith('http')) {
        payload.meeting_link = 'https://' + payload.meeting_link;
      }
      await api.scheduleInterview(interviewApp.id, payload);
      await loadApplicants(selectedJob.id);
      setInterviewApp(null);
      showToast('Interview scheduled & student notified!', 'success');
    } catch (err) {
      const errData = err?.response?.data || err;
      const msg = typeof errData === 'object'
        ? Object.entries(errData).map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(', ') : v}`).join(' | ')
        : 'Could not schedule interview. Please check the form and try again.';
      showToast(msg || 'Could not schedule interview.', 'error');
    }
    finally { setSavingInterview(false); }
  };

  const unreadCount = notifications.filter(n => !n.is_read).length;

  const navItems = [
    { id: 'overview', icon: LayoutDashboard, label: 'Overview' },
    { id: 'jobs', icon: Briefcase, label: 'My Job Postings', badge: jobs.length },
    { id: 'applicants', icon: Users, label: selectedJob ? `Applicants: ${selectedJob.title.slice(0, 15)}...` : 'Applicants' },
  ];

  const filteredApplicants = applicants.filter(a =>
    a.student_name?.toLowerCase().includes(applicantSearch.toLowerCase()) ||
    a.student_email?.toLowerCase().includes(applicantSearch.toLowerCase())
  );

  return (
    <div className="dash-root">
      <Toast msg={toast?.msg} type={toast?.type} onClose={() => setToast(null)} />

      {/* ── INTERVIEW MODAL ── */}
      {interviewApp && (
        <div className="modal d-flex align-items-center justify-content-center" style={{ display: 'flex !important', background: 'rgba(0,0,0,0.5)', position: 'fixed', inset: 0, zIndex: 1055 }}>
          <div className="tm-card p-4" style={{ width: '100%', maxWidth: 480 }}>
            <div className="d-flex justify-content-between align-items-center mb-3">
              <h5 className="mb-0 fw-bold" style={{ color: '#102A56' }}>Schedule Interview</h5>
              <button onClick={() => setInterviewApp(null)} className="btn-close" />
            </div>
            <p className="text-muted small mb-3">For: <strong>{interviewApp.student_name}</strong></p>
            <form onSubmit={handleScheduleInterview}>
              <div className="mb-3">
                <label className="form-label fw-semibold small">Date & Time *</label>
                <input type="datetime-local" required className="form-control" value={interviewForm.scheduled_at}
                  min={new Date().toISOString().slice(0, 16)}
                  onChange={e => setInterviewForm(p => ({ ...p, scheduled_at: e.target.value }))} />
              </div>
              <div className="mb-3">
                <label className="form-label fw-semibold small">Meeting Link</label>
                <input className="form-control" value={interviewForm.meeting_link}
                  onChange={e => setInterviewForm(p => ({ ...p, meeting_link: e.target.value }))}
                  placeholder="https://meet.google.com/..." />
              </div>
              <div className="mb-3">
                <label className="form-label fw-semibold small">Venue (optional)</label>
                <input className="form-control" value={interviewForm.venue}
                  onChange={e => setInterviewForm(p => ({ ...p, venue: e.target.value }))}
                  placeholder="Campus Seminar Hall" />
              </div>
              <div className="mb-3">
                <label className="form-label fw-semibold small">Notes</label>
                <textarea className="form-control" rows={3} value={interviewForm.notes}
                  onChange={e => setInterviewForm(p => ({ ...p, notes: e.target.value }))}
                  placeholder="Additional instructions for the candidate..." />
              </div>
              <div className="d-flex gap-2">
                <button type="submit" disabled={savingInterview} className="btn btn-primary flex-grow-1 d-flex align-items-center justify-content-center gap-2">
                  {savingInterview && <span className="spinner-border spinner-border-sm" />}
                  {savingInterview ? 'Scheduling...' : 'Schedule & Notify'}
                </button>
                <button type="button" onClick={() => setInterviewApp(null)} className="btn btn-secondary">Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── NEW JOB MODAL ── */}
      {showJobModal && (
        <div className="modal d-flex align-items-start justify-content-center" style={{ display: 'flex !important', background: 'rgba(0,0,0,0.5)', position: 'fixed', inset: 0, zIndex: 1055, overflowY: 'auto', padding: '2rem 1rem' }}>
          <div className="tm-card p-4 w-100" style={{ maxWidth: 560 }}>
            <div className="d-flex justify-content-between align-items-center mb-3">
              <h5 className="mb-0 fw-bold" style={{ color: '#102A56' }}>Post New Job</h5>
              <button onClick={() => setShowJobModal(false)} className="btn-close" />
            </div>
            <form onSubmit={handleSaveJob}>
              <div className="mb-3">
                <label className="form-label fw-semibold small">Job Title *</label>
                <input required className="form-control" value={jobForm.title}
                  onChange={e => setJobForm(p => ({ ...p, title: e.target.value }))}
                  placeholder="Software Engineer" />
              </div>
              <div className="row g-3 mb-3">
                <div className="col-12 col-md-6">
                  <label className="form-label fw-semibold small">Location *</label>
                  <input required className="form-control" value={jobForm.location}
                    onChange={e => setJobForm(p => ({ ...p, location: e.target.value }))}
                    placeholder="Bangalore / Remote" />
                </div>
                <div className="col-12 col-md-6">
                  <label className="form-label fw-semibold small">Employment Type *</label>
                  <select required className="form-select" value={jobForm.employment_type}
                    onChange={e => setJobForm(p => ({ ...p, employment_type: e.target.value }))}>
                    <option value="full_time">Full Time</option>
                    <option value="internship">Internship</option>
                    <option value="part_time">Part Time</option>
                  </select>
                </div>
                <div className="col-12 col-md-6">
                  <label className="form-label fw-semibold small">Salary / Package</label>
                  <input className="form-control" value={jobForm.salary}
                    onChange={e => setJobForm(p => ({ ...p, salary: e.target.value }))}
                    placeholder="12 LPA" />
                </div>
                <div className="col-12 col-md-6">
                  <label className="form-label fw-semibold small">Min CGPA</label>
                  <input type="number" step="0.01" className="form-control" value={jobForm.minimum_cgpa}
                    onChange={e => setJobForm(p => ({ ...p, minimum_cgpa: e.target.value }))}
                    placeholder="7.0" />
                </div>
                <div className="col-12">
                  <label className="form-label fw-semibold small">Application Deadline *</label>
                  <input type="date" required className="form-control" value={jobForm.application_deadline}
                    min={new Date().toISOString().slice(0, 10)}
                    onChange={e => setJobForm(p => ({ ...p, application_deadline: e.target.value }))} />
                </div>
              </div>
              <div className="mb-3">
                <label className="form-label fw-semibold small">Job Description *</label>
                <textarea required className="form-control" rows={4} value={jobForm.description}
                  onChange={e => setJobForm(p => ({ ...p, description: e.target.value }))}
                  placeholder="Describe the role, responsibilities, and requirements..." />
              </div>
              <div className="mb-4">
                <label className="form-label fw-semibold small">Required Skills</label>
                <div className="d-flex flex-wrap gap-2 p-2 border rounded-3" style={{ minHeight: 48 }}>
                  {allSkills.map(s => {
                    const sel = jobForm.required_skill_ids?.includes(s.id);
                    return (
                      <button key={s.id} type="button"
                        onClick={() => setJobForm(p => ({ ...p, required_skill_ids: sel ? p.required_skill_ids.filter(id => id !== s.id) : [...(p.required_skill_ids || []), s.id] }))}
                        className={`badge border-0 cursor-pointer ${sel ? 'bg-primary' : 'bg-secondary bg-opacity-10 text-secondary'}`}
                        style={{ padding: '6px 12px', fontSize: '0.8rem' }}>
                        {s.name}
                      </button>
                    );
                  })}
                  {allSkills.length === 0 && (
                    <span className="text-muted small p-1">No skills in catalog. Add skills from Coordinator portal.</span>
                  )}
                </div>
              </div>
              <div className="d-flex gap-2">
                <button type="submit" disabled={savingJob} className="btn btn-primary flex-grow-1 d-flex align-items-center justify-content-center gap-2">
                  {savingJob && <span className="spinner-border spinner-border-sm" />}
                  {savingJob ? 'Creating...' : 'Create Job (Draft)'}
                </button>
                <button type="button" onClick={() => setShowJobModal(false)} className="btn btn-secondary">Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── SIDEBAR OVERLAY (mobile) ── */}
      {sidebarOpen && (
        <div
          className="position-fixed top-0 start-0 w-100 h-100"
          style={{ background: 'rgba(0,0,0,0.4)', zIndex: 999 }}
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* ── SIDEBAR ── */}
      <aside className={`dash-sidebar${sidebarOpen ? ' translate-x-0' : ''}`}>
        {/* Brand */}
        <div className="p-4" style={{ borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
          <Link to="/" className="d-flex align-items-center gap-2 text-decoration-none mb-3">
            <div className="d-flex align-items-center justify-content-center rounded-3"
              style={{ width: 36, height: 36, background: 'linear-gradient(135deg, #7c3aed, #0866FF)' }}>
              <BrainCircuit size={18} color="#fff" />
            </div>
            <span className="fw-bold fs-5 text-white">Talent<span style={{ color: '#a78bfa' }}>Mesh</span></span>
          </Link>
          <div>
            <p className="mb-0 fw-semibold text-white" style={{ fontSize: '0.88rem' }}>
              {profile?.company_name || 'Company'}
            </p>
            <div className="mt-1">
              {profile?.is_verified
                ? <span className="badge bg-success" style={{ fontSize: '0.72rem' }}>&#10003; Verified Partner</span>
                : <span className="badge bg-warning text-dark" style={{ fontSize: '0.72rem' }}>&#8987; Pending Verification</span>}
            </div>
          </div>
        </div>

        {/* Nav */}
        <nav className="flex-grow-1 py-3">
          <p className="px-4 mb-2 text-uppercase fw-bold" style={{ fontSize: '0.68rem', color: '#94a3b8', letterSpacing: '0.08em' }}>
            Recruiter Portal
          </p>
          {navItems.map(({ id, icon: Icon, label, badge }) => (
            <button
              key={id}
              onClick={() => { setTab(id); setSidebarOpen(false); }}
              className={`nav-item${tab === id ? ' active' : ''} d-flex align-items-center gap-2`}
            >
              <Icon size={17} />
              <span className="flex-grow-1 text-start text-truncate">{label}</span>
              {badge > 0 && (
                <span className="badge rounded-pill" style={{ background: 'rgba(255,255,255,0.15)', fontSize: '0.72rem' }}>
                  {badge}
                </span>
              )}
            </button>
          ))}
        </nav>

        {/* Footer */}
        <div className="p-3" style={{ borderTop: '1px solid rgba(255,255,255,0.08)' }}>
          <button
            onClick={() => { logout(); navigate('/login?logout=true'); }}
            className="nav-item text-danger d-flex align-items-center gap-2 w-100"
          >
            <LogOut size={16} /> Sign Out
          </button>
        </div>
      </aside>

      {/* ── MAIN CONTENT ── */}
      <div className="dash-content">
        {/* Topbar */}
        <div className="dash-topbar">
          <div className="d-flex align-items-center gap-3">
            <button onClick={() => setSidebarOpen(true)} className="btn btn-light d-lg-none border-0">
              <Menu size={20} />
            </button>
            <div>
              <h1 className="mb-0 fw-bold" style={{ fontSize: '1.1rem', color: '#102A56' }}>
                {navItems.find(n => n.id === tab)?.label || 'Dashboard'}
              </h1>
              <p className="mb-0" style={{ fontSize: '0.78rem', color: '#6b7c93' }}>Recruiter Portal</p>
            </div>
          </div>
          <div className="d-flex align-items-center gap-2">
            <Link to="/" className="btn btn-light btn-sm d-none d-sm-inline-flex align-items-center gap-1 border">
              <Home size={14} /> Home
            </Link>
            <button onClick={() => setShowJobModal(true)} className="btn btn-primary btn-sm d-flex align-items-center gap-1">
              <Plus size={14} /> Post Job
            </button>
            {/* Notifications */}
            <div className="position-relative">
              <button onClick={() => setNotifOpen(p => !p)} className="btn btn-light border position-relative">
                <Bell size={18} />
                {unreadCount > 0 && (
                  <span className="position-absolute top-0 end-0 translate-middle badge rounded-pill bg-danger" style={{ fontSize: '0.6rem' }}>
                    {unreadCount}
                  </span>
                )}
              </button>
              {notifOpen && (
                <div className="position-absolute end-0 mt-2 tm-card shadow-lg" style={{ width: 320, zIndex: 50, maxHeight: 340, overflowY: 'auto' }}>
                  <div className="d-flex justify-content-between align-items-center p-3 border-bottom">
                    <span className="fw-bold" style={{ fontSize: '0.9rem' }}>Notifications</span>
                  </div>
                  <div className="p-2">
                    {notifications.length === 0
                      ? <p className="text-center text-muted small py-3 mb-0">No notifications</p>
                      : notifications.slice(0, 8).map(n => (
                        <div key={n.id} className={`p-2 rounded-3 mb-1 ${n.is_read ? 'bg-light' : 'border border-primary bg-primary bg-opacity-10'}`}>
                          <p className="mb-0 fw-semibold" style={{ fontSize: '0.82rem' }}>{n.title}</p>
                          <p className="mb-0 text-muted" style={{ fontSize: '0.75rem' }}>{n.message}</p>
                        </div>
                      ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Content */}
        <main className="p-4">
          {loading ? (
            <div className="d-flex align-items-center justify-content-center" style={{ height: 300 }}>
              <div className="spinner-border text-primary" style={{ width: 44, height: 44 }} role="status">
                <span className="visually-hidden">Loading...</span>
              </div>
            </div>
          ) : (
            <div className="mx-auto" style={{ maxWidth: 1100 }}>

              {/* ── OVERVIEW ── */}
              {tab === 'overview' && (
                <div>
                  {/* Welcome Banner */}
                  <div className="tm-card p-4 mb-4 text-white"
                    style={{ background: 'linear-gradient(135deg, #5b21b6 0%, #1a4080 50%, #0866FF 100%)' }}>
                    <h3 className="mb-0 fw-bold">{profile?.company_name || 'Company Dashboard'}</h3>
                    <p className="mb-0 small mt-1" style={{ color: '#c4b5fd' }}>
                      {profile?.industry}{profile?.recruiter_name ? ` · ${profile.recruiter_name}` : ''}
                    </p>
                    {!profile?.is_verified && (
                      <div className="mt-3 p-3 rounded-3 small" style={{ background: 'rgba(255,255,255,0.12)' }}>
                        &#9888;&#65039; Your company is pending verification by the Placement Coordinator. Some features are limited.
                      </div>
                    )}
                  </div>

                  {/* KPI Cards */}
                  <div className="row g-3 mb-4">
                    {[
                      { label: 'Total Jobs', value: stats.total_jobs || 0, icon: Briefcase, colorClass: 'text-primary', bg: '#eff6ff' },
                      { label: 'Active Jobs', value: stats.active_jobs || 0, icon: CheckCircle2, colorClass: 'text-success', bg: '#f0fdf4' },
                      { label: 'Total Applications', value: stats.total_applications || 0, icon: Users, colorClass: 'text-purple', bg: '#f5f3ff' },
                      { label: 'Selected', value: stats.selected || 0, icon: TrendingUp, colorClass: 'text-warning', bg: '#fffbeb' },
                    ].map(({ label, value, icon: Icon, colorClass, bg }) => (
                      <div key={label} className="col-6 col-lg-3">
                        <div className="metric-card h-100">
                          <div className="d-flex align-items-center justify-content-center rounded-3 mb-2"
                            style={{ width: 44, height: 44, background: bg }}>
                            <Icon size={20} className={colorClass} />
                          </div>
                          <div className="fw-bold" style={{ fontSize: '1.6rem', color: '#102A56' }}>{value}</div>
                          <div className="fw-semibold" style={{ fontSize: '0.85rem', color: '#1a2332' }}>{label}</div>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Recent Jobs */}
                  <div className="tm-card p-4">
                    <div className="d-flex justify-content-between align-items-center mb-3">
                      <h5 className="mb-0 fw-bold" style={{ color: '#102A56' }}>Recent Job Postings</h5>
                      <button onClick={() => setTab('jobs')} className="btn btn-link p-0 text-primary fw-semibold d-flex align-items-center gap-1" style={{ fontSize: '0.85rem' }}>
                        View all <ChevronRight size={14} />
                      </button>
                    </div>
                    {jobs.slice(0, 4).map(job => (
                      <div key={job.id} className="d-flex align-items-center justify-content-between p-3 rounded-3 border mb-2"
                        style={{ background: '#fafbfd' }}>
                        <div>
                          <p className="mb-0 fw-semibold" style={{ fontSize: '0.88rem', color: '#102A56' }}>{job.title}</p>
                          <p className="mb-0 text-muted" style={{ fontSize: '0.78rem' }}>
                            {job.location} · {job.employment_type?.replace('_', ' ')}
                          </p>
                        </div>
                        <div className="d-flex align-items-center gap-2">
                          <span className={getStatusBadge(job.status)}>{job.status}</span>
                          <button onClick={() => handleViewApplicants(job)} className="btn btn-outline-primary btn-sm" style={{ fontSize: '0.75rem' }}>
                            Applicants
                          </button>
                        </div>
                      </div>
                    ))}
                    {jobs.length === 0 && (
                      <div className="text-center py-5 text-muted">
                        <Briefcase size={30} className="mb-2 opacity-25" />
                        <p className="mb-0">No jobs posted yet.{' '}
                          <button onClick={() => setShowJobModal(true)} className="btn btn-link p-0 text-primary fw-semibold">Post your first job</button>
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* ── JOBS ── */}
              {tab === 'jobs' && (
                <div>
                  <div className="d-flex justify-content-between align-items-center mb-4">
                    <div>
                      <h4 className="mb-0 fw-bold" style={{ color: '#102A56' }}>My Job Postings</h4>
                      <p className="mb-0 text-muted small">{jobs.length} job{jobs.length !== 1 ? 's' : ''} total</p>
                    </div>
                    <button onClick={() => setShowJobModal(true)} className="btn btn-primary d-flex align-items-center gap-1">
                      <Plus size={16} /> Post New Job
                    </button>
                  </div>

                  {jobs.length === 0 ? (
                    <div className="tm-card p-5 text-center text-muted">
                      <Briefcase size={36} className="mb-3 opacity-25" />
                      <p className="fw-semibold mb-3">No jobs posted yet</p>
                      <button onClick={() => setShowJobModal(true)} className="btn btn-primary">Post First Job</button>
                    </div>
                  ) : (
                    <div className="d-flex flex-column gap-3">
                      {jobs.map(job => (
                        <div key={job.id} className="tm-card p-4">
                          <div className="d-flex flex-column flex-sm-row gap-3">
                            <div className="flex-grow-1">
                              <div className="d-flex flex-wrap align-items-center gap-2 mb-2">
                                <h5 className="mb-0 fw-bold" style={{ color: '#102A56' }}>{job.title}</h5>
                                <span className={getStatusBadge(job.status)}>{job.status}</span>
                              </div>
                              <div className="d-flex flex-wrap gap-3 text-muted small mb-1">
                                <span className="d-flex align-items-center gap-1"><MapPin size={12} />{job.location}</span>
                                <span className="d-flex align-items-center gap-1"><Clock size={12} />{job.employment_type?.replace('_', ' ')}</span>
                                {job.salary && <span className="fw-semibold text-success">{job.salary}</span>}
                              </div>
                              <p className="mb-2 text-muted" style={{ fontSize: '0.75rem' }}>
                                Deadline: {job.application_deadline} · Posted: {new Date(job.created_at).toLocaleDateString('en-IN')}
                              </p>
                              <div className="d-flex flex-wrap gap-1">
                                {job.required_skills?.map(s => (
                                  <span key={s.id} className="badge bg-secondary bg-opacity-10 text-secondary">{s.name}</span>
                                ))}
                              </div>
                            </div>
                            <div className="d-flex flex-row flex-sm-column gap-2 flex-shrink-0">
                              <button onClick={() => handleViewApplicants(job)} className="btn btn-outline-primary btn-sm d-flex align-items-center gap-1">
                                <Users size={14} /> Applicants
                              </button>
                              {(job.status === 'draft' || job.status === 'pending') && profile?.is_verified && (
                                <button onClick={() => handlePublishJob(job.id)} className="btn btn-success btn-sm">
                                  Publish to Students
                                </button>
                              )}
                              {job.status === 'draft' && !profile?.is_verified && (
                                <button onClick={() => handleSubmitApproval(job.id)} className="btn btn-primary btn-sm">
                                  Submit for Approval
                                </button>
                              )}
                              {(job.status === 'draft' || job.status === 'pending') && (
                                <button onClick={() => handleDeleteJob(job.id)} className="btn btn-outline-danger btn-sm d-flex align-items-center gap-1">
                                  <Trash2 size={14} /> Delete
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* ── APPLICANTS ── */}
              {tab === 'applicants' && (
                <div>
                  <div className="d-flex flex-column flex-sm-row justify-content-between align-items-start align-items-sm-center gap-3 mb-4">
                    <div>
                      <h4 className="mb-0 fw-bold" style={{ color: '#102A56' }}>
                        Applicants{selectedJob ? `: ${selectedJob.title}` : ''}
                      </h4>
                      <p className="mb-0 text-muted small">{applicants.length} candidate{applicants.length !== 1 ? 's' : ''}</p>
                    </div>
                    <div className="position-relative">
                      <Search size={15} className="position-absolute text-muted" style={{ left: 10, top: '50%', transform: 'translateY(-50%)' }} />
                      <input
                        value={applicantSearch}
                        onChange={e => setApplicantSearch(e.target.value)}
                        className="form-control form-control-sm ps-5"
                        placeholder="Search candidates..."
                        style={{ maxWidth: 220 }}
                      />
                    </div>
                  </div>

                  {loadingApplicants ? (
                    <div className="d-flex align-items-center justify-content-center" style={{ height: 160 }}>
                      <div className="spinner-border text-primary" />
                    </div>
                  ) : filteredApplicants.length === 0 ? (
                    <div className="tm-card p-5 text-center text-muted">
                      <Users size={36} className="mb-3 opacity-25" />
                      <p className="fw-semibold mb-2">{selectedJob ? 'No applicants yet' : 'Select a job to view applicants'}</p>
                      {!selectedJob && (
                        <button onClick={() => setTab('jobs')} className="btn btn-primary">View My Jobs</button>
                      )}
                    </div>
                  ) : (
                    <div className="d-flex flex-column gap-3">
                      {filteredApplicants.map(app => (
                        <div key={app.id} className="tm-card p-4 hover-lift">
                          <div className="d-flex flex-column flex-sm-row align-items-sm-center gap-3">
                            <div
                              className="tm-avatar-initials shadow-sm"
                              style={{
                                width: 48,
                                height: 48,
                                background: 'linear-gradient(135deg, #0866FF, #408CFF)',
                                fontSize: '1.1rem'
                              }}
                            >
                              {(app.student_name || 'S').charAt(0)}
                            </div>
                            <div className="flex-grow-1">
                              <div className="d-flex flex-wrap align-items-center gap-2 mb-1">
                                <h5 className="mb-0 fw-bold" style={{ color: '#102A56' }}>{app.student_name}</h5>
                                <span className={getStatusBadge(app.status)}>{app.status?.replace('_', ' ')}</span>
                                {app.match_score && (
                                  <span className="badge bg-primary-subtle text-primary border border-primary-subtle">
                                    {Math.round(app.match_score)}% Match
                                  </span>
                                )}
                              </div>
                              <p className="mb-0 text-muted small">{app.student_email}</p>
                              <p className="mb-0 text-muted" style={{ fontSize: '0.75rem' }}>
                                {app.student_college || 'Student'} · Applied: {new Date(app.applied_at).toLocaleDateString('en-IN')}
                              </p>
                            </div>
                            <div className="d-flex flex-wrap gap-2">
                              {['under_review', 'shortlisted', 'selected', 'rejected'].map(s =>
                                app.status !== s && (
                                  <button key={s} onClick={() => handleUpdateStatus(app.id, s)}
                                    className={`btn btn-sm ${
                                      s === 'selected' ? 'btn-outline-success' :
                                      s === 'rejected' ? 'btn-outline-danger' :
                                      s === 'shortlisted' ? 'btn-outline-info' :
                                      'btn-outline-warning'
                                    }`}
                                    style={{ fontSize: '0.75rem' }}>
                                    {s.replace('_', ' ')}
                                  </button>
                                )
                              )}
                              {app.status !== 'interview' && (
                                <button
                                  onClick={() => { setInterviewApp(app); setInterviewForm({ scheduled_at: '', meeting_link: '', venue: '', notes: '' }); }}
                                  className="btn btn-sm btn-outline-primary"
                                  style={{ fontSize: '0.75rem' }}>
                                  Schedule Interview
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

            </div>
          )}
        </main>
      </div>
    </div>
  );
}
