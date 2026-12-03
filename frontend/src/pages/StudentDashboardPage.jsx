import { useState, useEffect, useCallback, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import * as api from '../api.js';
import {
  BrainCircuit, LayoutDashboard, FileText, Target, GraduationCap,
  Sparkles, Bell, LogOut, Menu, X, Home, RefreshCw, Plus, Trash2,
  CheckCircle2, AlertCircle, UploadCloud, ExternalLink, ChevronRight,
  MapPin, Building2, Calendar, Award, TrendingUp, BookOpen, User,
  Video, Bot, Send, MessageSquare, Clock, Maximize2, Key, Settings, Copy, Check,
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

const statusBadge = {
  applied: 'bg-primary',
  under_review: 'bg-warning text-dark',
  shortlisted: 'bg-purple text-white',
  interview: 'bg-indigo text-white',
  selected: 'bg-success',
  rejected: 'bg-danger',
};

const statusBadgeClass = (s) => {
  const map = {
    applied: 'badge bg-primary',
    under_review: 'badge bg-warning text-dark',
    shortlisted: 'badge text-white',
    interview: 'badge text-white',
    selected: 'badge bg-success',
    rejected: 'badge bg-danger',
  };
  if (s === 'shortlisted') return 'badge text-white' + ' bg-purple-custom';
  return map[s] || 'badge bg-secondary';
};

export default function StudentDashboardPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [tab, setTab] = useState('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [toast, setToast] = useState(null);
  const showToast = (msg, type = 'info') => { setToast({ msg, type }); setTimeout(() => setToast(null), 3500); };

  const [profile, setProfile] = useState(null);
  const [jobs, setJobs] = useState([]);
  const [applications, setApplications] = useState([]);
  const [drives, setDrives] = useState([]);
  const [matchResults, setMatchResults] = useState([]);
  const [learningPlans, setLearningPlans] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [stats, setStats] = useState({});
  const [loading, setLoading] = useState(true);
  const [notifOpen, setNotifOpen] = useState(false);

  const [profileForm, setProfileForm] = useState({});
  const [editingProfile, setEditingProfile] = useState(false);
  const [profileSaving, setProfileSaving] = useState(false);
  const [jobSearch, setJobSearch] = useState('');
  const [newSkill, setNewSkill] = useState({ skill_id: '', level: 'beginner' });
  const [allSkills, setAllSkills] = useState([]);
  const [newProject, setNewProject] = useState({ title: '', description: '', technologies: '', project_url: '' });
  const [addingProject, setAddingProject] = useState(false);
  const [runningMatch, setRunningMatch] = useState(false);

  // ── AI PLACEMENT & SKILL ASSISTANT CHATBOT STATE ──
  const [chatMessages, setChatMessages] = useState([
    {
      id: 1,
      sender: 'bot',
      text: "👋 Hi! I am your AI Placement & Skill Assistant. I analyze your profile and resume, identify your exact skill gaps for active campus jobs, and run interactive mock interviews (Python, React, AI, DSA, Security). What would you like to practice today?",
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      quick_actions: [
        "🎯 Mock Interview: Python React Fullstack with AI",
        "🔍 Analyze my skill gaps & roadmap",
        "🧠 What are Vector Embeddings & Semantic Search?",
        "⚛️ Explain React Virtual DOM & Hooks"
      ]
    }
  ]);
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const [showFloatingChat, setShowFloatingChat] = useState(false);
  const floatingChatEndRef = useRef(null);

  // ── LIVE AI MODEL PROVIDER (GEMINI / CHATGPT) STATE ──
  const [aiApiKey, setAiApiKey] = useState(() => localStorage.getItem('talentmesh_ai_api_key') || '');
  const [aiProvider, setAiProvider] = useState(() => localStorage.getItem('talentmesh_ai_provider') || 'gemini');
  const [showApiKeyModal, setShowApiKeyModal] = useState(false);
  const [tempApiKey, setTempApiKey] = useState(aiApiKey);
  const [tempProvider, setTempProvider] = useState(aiProvider);

  const handleSaveAiSettings = (e) => {
    if (e) e.preventDefault();
    const trimmed = tempApiKey.trim();
    setAiApiKey(trimmed);
    setAiProvider(tempProvider);
    if (trimmed) {
      localStorage.setItem('talentmesh_ai_api_key', trimmed);
      localStorage.setItem('talentmesh_ai_provider', tempProvider);
      const provName = tempProvider === 'openai' ? 'OpenAI ChatGPT' : tempProvider === 'groq' ? 'Groq Cloud' : 'Google Gemini';
      showToast(`Connected to ${provName}! Live AI Assistant is now active.`, 'success');
    } else {
      localStorage.removeItem('talentmesh_ai_api_key');
      localStorage.removeItem('talentmesh_ai_provider');
      showToast('Switched to TalentMesh Local Engine.', 'info');
    }
    setShowApiKeyModal(false);
  };

  const handleDisconnectAi = () => {
    setAiApiKey('');
    setTempApiKey('');
    localStorage.removeItem('talentmesh_ai_api_key');
    localStorage.removeItem('talentmesh_ai_provider');
    showToast('AI API Key removed. Using TalentMesh Local Engine.', 'info');
    setShowApiKeyModal(false);
  };

  useEffect(() => {
    if (showFloatingChat && floatingChatEndRef.current) {
      floatingChatEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [chatMessages, showFloatingChat]);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [prof, jobsRes, appsRes, drivesRes, matchRes, plansRes, notifsRes, statsRes, skillsRes] = await Promise.allSettled([
        api.getStudentProfile(),
        api.listJobs(),
        api.listStudentApplications(),
        api.listStudentPlacementDrives(),
        api.getStudentMatchResults(),
        api.listLearningPlans(),
        api.listStudentNotifications(),
        api.getStudentDashboard(),
        api.listSkills(),
      ]);
      if (prof.status === 'fulfilled') {
        const p = prof.value;
        setProfile(p);
        setProfileForm({ full_name: p.full_name || '', phone: p.phone || '', college: p.college || '',
          course: p.course || '', graduation_year: p.graduation_year || '', cgpa: p.cgpa || '',
          bio: p.bio || '', linkedin_url: p.linkedin_url || '', github_url: p.github_url || '' });
      }
      if (jobsRes.status === 'fulfilled') setJobs(Array.isArray(jobsRes.value) ? jobsRes.value : (jobsRes.value?.results || []));
      if (appsRes.status === 'fulfilled') setApplications(Array.isArray(appsRes.value) ? appsRes.value : (appsRes.value?.results || []));
      if (drivesRes.status === 'fulfilled') setDrives(Array.isArray(drivesRes.value) ? drivesRes.value : (drivesRes.value?.results || []));
      if (matchRes.status === 'fulfilled') setMatchResults(Array.isArray(matchRes.value) ? matchRes.value : (matchRes.value?.results || []));
      if (plansRes.status === 'fulfilled') setLearningPlans(Array.isArray(plansRes.value) ? plansRes.value : (plansRes.value?.results || []));
      if (notifsRes.status === 'fulfilled') setNotifications(Array.isArray(notifsRes.value) ? notifsRes.value : (notifsRes.value?.results || []));
      if (statsRes.status === 'fulfilled') setStats(statsRes.value);
      if (skillsRes.status === 'fulfilled') setAllSkills(Array.isArray(skillsRes.value) ? skillsRes.value : (skillsRes.value?.results || []));
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { loadAll(); }, [loadAll]);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    if (profileForm.phone) {
      const digitsOnly = profileForm.phone.replace(/\D/g, '');
      if (digitsOnly.length < 10) {
        showToast('Phone number must contain at least 10 digits (numbers only).', 'error');
        return;
      }
    }
    setProfileSaving(true);
    try {
      const payload = { ...profileForm };
      if (payload.phone) payload.phone = payload.phone.replace(/\D/g, '');
      if (payload.graduation_year) payload.graduation_year = parseInt(payload.graduation_year);
      if (payload.cgpa) payload.cgpa = parseFloat(payload.cgpa);
      Object.keys(payload).forEach(k => (!payload[k] && payload[k] !== 0) && delete payload[k]);
      await api.updateStudentProfile(payload);
      await loadAll();
      setEditingProfile(false);
      showToast('Profile updated!', 'success');
    } catch (err) {
      const msg = typeof err === 'object' ? Object.values(err).flat().join(' ') : 'Could not save profile.';
      showToast(msg || 'Could not save profile.', 'error');
    }
    finally { setProfileSaving(false); }
  };

  const handleResumeUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      showToast('Uploading & parsing resume with AI...', 'info');
      const res = await api.uploadResume(file);
      await loadAll();
      showToast(res?.message || 'Resume uploaded & parsed! Skills extracted & AI matches recalculated.', 'success');
    } catch { showToast('Upload failed.', 'error'); }
  };

  const handleSendChat = async (userMsgText) => {
    const textToSend = userMsgText || chatInput;
    if (!textToSend.trim() || chatLoading) return;
    const userMsg = {
      id: Date.now(),
      sender: 'user',
      text: textToSend.trim(),
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };
    setChatMessages(prev => [...prev, userMsg]);
    setChatInput('');
    setChatLoading(true);

    try {
      const history = chatMessages.slice(-6).map(m => ({ sender: m.sender, text: m.text }));
      const extraParams = aiApiKey ? { api_key: aiApiKey, provider: aiProvider } : {};
      const res = await api.sendCareerCopilotMessage(textToSend, history, null, extraParams);
      const botMsg = {
        id: Date.now() + 1,
        sender: 'bot',
        text: res.reply || 'Here is what you need to know...',
        model_used: res.model_used,
        is_live_ai: res.is_live_ai,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        quick_actions: res.quick_actions || []
      };
      setChatMessages(prev => [...prev, botMsg]);
    } catch {
      setChatMessages(prev => [...prev, {
        id: Date.now() + 1,
        sender: 'bot',
        text: "I'm having a brief connection issue. However, you can review your skill gaps and practice STAR responses for technical interviews!",
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      }]);
    } finally {
      setChatLoading(false);
    }
  };

  const renderChatBody = (text) => {
    if (!text) return null;
    const lines = text.split('\n');
    const elements = [];
    let inCodeBlock = false;
    let codeLanguage = '';
    let codeBuffer = [];

    lines.forEach((line, idx) => {
      if (line.startsWith('```')) {
        if (inCodeBlock) {
          elements.push(
            <div key={`code-${idx}`} className="my-2 rounded-3 overflow-hidden shadow-sm border border-secondary border-opacity-25">
              <div className="d-flex justify-content-between align-items-center px-3 py-1 bg-dark text-white-50" style={{ fontSize: '0.72rem' }}>
                <span className="font-monospace text-uppercase">{codeLanguage || 'code'}</span>
                <span className="font-monospace">Snippet</span>
              </div>
              <pre className="p-2.5 mb-0 text-white font-monospace" style={{ background: '#1e1e2f', fontSize: '0.8rem', overflowX: 'auto', whiteSpace: 'pre' }}>
                <code>{codeBuffer.join('\n')}</code>
              </pre>
            </div>
          );
          codeBuffer = [];
          inCodeBlock = false;
        } else {
          inCodeBlock = true;
          codeLanguage = line.replace('```', '').trim();
        }
        return;
      }

      if (inCodeBlock) {
        codeBuffer.push(line);
        return;
      }

      if (line.startsWith('### ')) {
        elements.push(<h6 key={idx} className="fw-bold mt-2 mb-1" style={{ color: '#102A56' }}>{line.replace('### ', '')}</h6>);
      } else if (line.startsWith('#### ')) {
        elements.push(<div key={idx} className="fw-bold text-primary mt-1.5 mb-0.5" style={{ fontSize: '0.88rem' }}>{line.replace('#### ', '')}</div>);
      } else if (line.startsWith('> ')) {
        elements.push(
          <blockquote key={idx} className="border-start border-3 border-primary ps-2.5 py-1 my-1.5 fst-italic bg-light rounded-end small text-dark">
            {line.replace('> ', '')}
          </blockquote>
        );
      } else if (line.startsWith('- ') || line.startsWith('* ')) {
        elements.push(<div key={idx} className="ms-2 mb-1 small">• {line.slice(2)}</div>);
      } else if (line.trim() === '---') {
        elements.push(<hr key={idx} className="my-2 opacity-25" />);
      } else if (line.trim().length > 0) {
        elements.push(<p key={idx} className="mb-1 small" style={{ lineHeight: '1.55' }}>{line}</p>);
      }
    });

    if (inCodeBlock && codeBuffer.length > 0) {
      elements.push(
        <pre key="code-final" className="p-2.5 my-2 rounded-3 text-white font-monospace" style={{ background: '#1e1e2f', fontSize: '0.8rem', overflowX: 'auto' }}>
          <code>{codeBuffer.join('\n')}</code>
        </pre>
      );
    }

    return elements;
  };

  const handleRunMatching = async () => {
    setRunningMatch(true);
    try {
      const res = await api.runMatching();
      await loadAll();
      showToast(`AI Matching complete! ${res?.results?.length || 0} jobs evaluated.`, 'success');
    } catch { showToast('Matching complete (cached).', 'info'); }
    finally { setRunningMatch(false); }
  };

  const handleApply = async (jobId) => {
    try {
      await api.applyForJob(jobId);
      await loadAll();
      showToast('Application submitted!', 'success');
    } catch (err) { showToast(err?.error || 'Already applied or error occurred.', 'error'); }
  };

  const handleAddSkill = async (e) => {
    e.preventDefault();
    if (!newSkill.skill_id) return;
    try {
      await api.addStudentSkill(parseInt(newSkill.skill_id), newSkill.level);
      await loadAll();
      setNewSkill({ skill_id: '', level: 'beginner' });
      showToast('Skill added!', 'success');
    } catch { showToast('Skill already added or error.', 'error'); }
  };

  const handleDeleteSkill = async (id) => {
    try { await api.deleteStudentSkill(id); await loadAll(); showToast('Skill removed.', 'info'); }
    catch { showToast('Could not remove skill.', 'error'); }
  };

  const handleAddProject = async (e) => {
    e.preventDefault();
    try {
      await api.addStudentProject(newProject);
      await loadAll();
      setNewProject({ title: '', description: '', technologies: '', project_url: '' });
      setAddingProject(false);
      showToast('Project added!', 'success');
    } catch { showToast('Could not add project.', 'error'); }
  };

  const handleDeleteProject = async (id) => {
    try { await api.deleteStudentProject(id); await loadAll(); showToast('Project removed.', 'info'); }
    catch { showToast('Error.', 'error'); }
  };

  const handleMarkAllRead = async () => {
    await api.markAllNotificationsRead();
    await loadAll();
    setNotifOpen(false);
  };

  const unreadCount = notifications.filter(n => !n.is_read).length;
  const avatarUrl = profile?.avatar_url || `https://ui-avatars.com/api/?name=${encodeURIComponent(profile?.full_name || user?.email || 'S')}&background=0866FF&color=fff&size=128`;
  const filteredJobs = jobs.filter(j => j.title?.toLowerCase().includes(jobSearch.toLowerCase()) || j.company_name?.toLowerCase().includes(jobSearch.toLowerCase()));
  const appliedJobIds = applications.map(a => a.job);

  const navItems = [
    { id: 'overview', icon: LayoutDashboard, label: 'Overview' },
    { id: 'jobs', icon: Sparkles, label: 'Semantic Job Matches', badge: jobs.length },
    { id: 'learning', icon: Target, label: 'Skill-Gaps & Recommendations', badge: learningPlans.length || matchResults.reduce((acc, m) => acc + (m.missing_skills?.length || 0), 0) },
    { id: 'applications', icon: FileText, label: 'My Applications', badge: applications.length },
    { id: 'drives', icon: Calendar, label: 'Campus Drives', badge: drives.length },
    { id: 'profile', icon: GraduationCap, label: 'Profile & Resume' },
  ];

  return (
    <div className="dash-root">
      <Toast msg={toast?.msg} type={toast?.type} onClose={() => setToast(null)} />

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
            <div
              className="d-flex align-items-center justify-content-center rounded-3"
              style={{ width: 36, height: 36, background: 'linear-gradient(135deg, #0866FF, #408CFF)' }}
            >
              <BrainCircuit size={18} color="#fff" />
            </div>
            <span className="fw-bold fs-5 text-white">Talent<span style={{ color: '#408CFF' }}>Mesh</span></span>
          </Link>
          <div className="d-flex align-items-center gap-2">
            <img src={avatarUrl} alt="avatar" className="rounded-circle border border-2"
              style={{ width: 38, height: 38, objectFit: 'cover', borderColor: 'rgba(255,255,255,0.25)' }} />
            <div className="overflow-hidden">
              <p className="mb-0 fw-semibold text-white text-truncate" style={{ fontSize: '0.85rem' }}>
                {profile?.full_name || user?.email?.split('@')[0]}
              </p>
              <p className="mb-0 text-truncate" style={{ fontSize: '0.75rem', color: '#94a3b8' }}>
                {profile?.college || 'Student'}
              </p>
            </div>
          </div>
        </div>

        {/* Nav */}
        <nav className="flex-grow-1 py-3">
          <p className="px-4 mb-2 text-uppercase fw-bold" style={{ fontSize: '0.68rem', color: '#94a3b8', letterSpacing: '0.08em' }}>
            Student Portal
          </p>
          {navItems.map(({ id, icon: Icon, label, badge }) => (
            <button
              key={id}
              onClick={() => { setTab(id); setSidebarOpen(false); }}
              className={`nav-item${tab === id ? ' active' : ''} d-flex align-items-center gap-2`}
            >
              <Icon size={17} />
              <span className="flex-grow-1 text-start">{label}</span>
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
          <div className="d-flex align-items-center gap-2 mb-2 px-2" style={{ fontSize: '0.78rem', color: '#34d399' }}>
            <span className="rounded-circle" style={{ width: 8, height: 8, background: '#10b981', display: 'inline-block' }} />
            AI Match Engine Active
          </div>
          <button
            onClick={() => { logout(); navigate('/login?logout=true'); }}
            className="nav-item text-danger d-flex align-items-center gap-2 w-100"
            style={{ color: '#f87171 !important' }}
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
            <button
              onClick={() => setSidebarOpen(true)}
              className="btn btn-light d-lg-none border-0"
            >
              <Menu size={20} />
            </button>
            <div>
              <h1 className="mb-0 fw-bold" style={{ fontSize: '1.1rem', color: '#102A56' }}>
                {navItems.find(n => n.id === tab)?.label || 'Dashboard'}
              </h1>
              <p className="mb-0" style={{ fontSize: '0.78rem', color: '#6b7c93' }}>Student Portal</p>
            </div>
          </div>
          <div className="d-flex align-items-center gap-2">
            <Link to="/" className="btn btn-light btn-sm d-none d-sm-inline-flex align-items-center gap-1 border">
              <Home size={14} /> Home
            </Link>
            <button onClick={handleRunMatching} disabled={runningMatch} className="btn btn-primary btn-sm d-flex align-items-center gap-1">
              {runningMatch
                ? <span className="spinner-border spinner-border-sm" />
                : <RefreshCw size={14} />}
              {runningMatch ? 'Running...' : 'Run AI Match'}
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
                    <button onClick={handleMarkAllRead} className="btn btn-link btn-sm p-0 text-primary" style={{ fontSize: '0.78rem' }}>
                      Mark all read
                    </button>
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
                    style={{ background: 'linear-gradient(135deg, #102A56 0%, #1a4080 50%, #0866FF 100%)' }}>
                    <div className="d-flex flex-column flex-sm-row justify-content-between align-items-sm-center gap-3">
                      <div className="d-flex align-items-center gap-3">
                        <img src={avatarUrl} alt="avatar" className="rounded-3"
                          style={{ width: 60, height: 60, objectFit: 'cover', border: '2px solid rgba(255,255,255,0.3)' }} />
                        <div>
                          <p className="mb-0 small" style={{ color: '#bfdbfe' }}>Welcome back</p>
                          <h2 className="mb-0 fw-extrabold fs-3">{profile?.full_name || user?.email?.split('@')[0] || 'Student'}</h2>
                          <p className="mb-0 small" style={{ color: '#bfdbfe' }}>
                            {profile?.course}{profile?.college ? ` · ${profile.college}` : ''}
                          </p>
                        </div>
                      </div>
                      <div className="d-flex align-items-center gap-2">
                        <span className="badge rounded-pill bg-white text-dark fw-bold px-3 py-2 shadow-sm" style={{ fontSize: '0.85rem' }}>
                          🎓 CGPA: {profile?.cgpa ? `${profile.cgpa} / 10` : 'Not Set'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* ── 4 CORE AI PLATFORM PILLARS ── */}
                  <div className="tm-card p-4 mb-4 border-primary border-opacity-25 shadow-sm" style={{ background: '#f8faff' }}>
                    <div className="d-flex align-items-center gap-2 mb-3">
                      <div className="p-2 rounded-3 text-white" style={{ background: 'linear-gradient(135deg, #0866FF, #7c3aed)' }}>
                        <BrainCircuit size={20} />
                      </div>
                      <div>
                        <h5 className="mb-0 fw-bold" style={{ color: '#102A56' }}>Core AI Platform Engine</h5>
                        <p className="mb-0 text-muted small">Python React Fullstack with AI — Production Placement Architecture</p>
                      </div>
                    </div>
                    <div className="row g-3">
                      <div className="col-12 col-sm-6 col-lg-3">
                        <div className="p-3 bg-white border rounded-3 h-100 shadow-sm hover-lift cursor-pointer" onClick={() => setTab('jobs')}>
                          <div className="d-flex align-items-center gap-2 mb-1.5 text-primary fw-bold" style={{ fontSize: '0.85rem' }}>
                            <Sparkles size={16} /> 1. Semantic Comparison
                          </div>
                          <p className="mb-0 text-muted" style={{ fontSize: '0.78rem', lineHeight: '1.4' }}>
                            Semantic comparison of resumes and job descriptions using NLP keyword vectors & cosine similarity.
                          </p>
                        </div>
                      </div>
                      <div className="col-12 col-sm-6 col-lg-3">
                        <div className="p-3 bg-white border rounded-3 h-100 shadow-sm hover-lift cursor-pointer" onClick={() => setTab('jobs')}>
                          <div className="d-flex align-items-center gap-2 mb-1.5 text-success fw-bold" style={{ fontSize: '0.85rem' }}>
                            <Award size={16} /> 2. Match Score & Skills
                          </div>
                          <p className="mb-0 text-muted" style={{ fontSize: '0.78rem', lineHeight: '1.4' }}>
                            Transparent match scores with instant breakdown of matched vs missing technical skills.
                          </p>
                        </div>
                      </div>
                      <div className="col-12 col-sm-6 col-lg-3">
                        <div className="p-3 bg-white border rounded-3 h-100 shadow-sm hover-lift cursor-pointer" onClick={() => setTab('learning')}>
                          <div className="d-flex align-items-center gap-2 mb-1.5 text-warning-emphasis fw-bold" style={{ fontSize: '0.85rem' }}>
                            <Target size={16} /> 3. Skill-Gap Feedback
                          </div>
                          <p className="mb-0 text-muted" style={{ fontSize: '0.78rem', lineHeight: '1.4' }}>
                            Actionable skill-gap feedback and curated learning recommendations tailored to campus drives.
                          </p>
                        </div>
                      </div>
                      <div className="col-12 col-sm-6 col-lg-3">
                        <div className="p-3 bg-white border rounded-3 h-100 shadow-sm hover-lift cursor-pointer" onClick={() => setTab('applications')}>
                          <div className="d-flex align-items-center gap-2 mb-1.5 text-info fw-bold" style={{ fontSize: '0.85rem' }}>
                            <CheckCircle2 size={16} /> 4. Human Review
                          </div>
                          <p className="mb-0 text-muted" style={{ fontSize: '0.78rem', lineHeight: '1.4' }}>
                            Human review of ranked candidates: recruiters & coordinators audit candidate ranks and schedule interviews.
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Scheduled Interviews Alert Banner in Overview */}
                  {applications.some(a => a.latest_interview || (a.interviews && a.interviews.length > 0)) && (
                    <div className="tm-card p-4 mb-4 border-primary border-opacity-25" style={{ background: '#f8faff' }}>
                      <div className="d-flex justify-content-between align-items-center mb-3">
                        <div className="d-flex align-items-center gap-2">
                          <div className="p-2 rounded-3 bg-primary text-white">
                            <Video size={18} />
                          </div>
                          <div>
                            <h5 className="mb-0 fw-bold" style={{ color: '#102A56' }}>Upcoming Campus Interviews</h5>
                            <p className="mb-0 text-muted small">Interviews scheduled by corporate recruitment partners</p>
                          </div>
                        </div>
                        <button onClick={() => setTab('applications')} className="btn btn-sm btn-link text-primary text-decoration-none">
                          View Applications
                        </button>
                      </div>
                      <div className="d-flex flex-column gap-3">
                        {applications.filter(a => a.latest_interview || (a.interviews && a.interviews.length > 0)).map(app => {
                          const iv = app.latest_interview || app.interviews[0];
                          return (
                            <div key={app.id} className="p-3 rounded-3 bg-white border d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-3 shadow-sm">
                              <div>
                                <div className="d-flex align-items-center gap-2 mb-1">
                                  <strong className="text-dark">{app.job_title}</strong>
                                  <span className="badge bg-primary-subtle text-primary border border-primary-subtle">{app.job_company}</span>
                                </div>
                                <div className="text-muted small d-flex flex-wrap gap-3">
                                  <span>📅 {new Date(iv.scheduled_at).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</span>
                                  {iv.venue && <span>📍 {iv.venue}</span>}
                                </div>
                                {iv.notes && <p className="mb-0 text-secondary small fst-italic mt-1">"{iv.notes}"</p>}
                              </div>
                              <div className="flex-shrink-0">
                                {iv.meeting_link ? (
                                  <a
                                    href={iv.meeting_link.startsWith('http') ? iv.meeting_link : `https://${iv.meeting_link}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="btn btn-sm btn-success d-inline-flex align-items-center gap-1.5 shadow-sm fw-bold px-3 py-1.5"
                                  >
                                    <Video size={15} />
                                    <span>Join Meeting</span>
                                    <ExternalLink size={12} />
                                  </a>
                                ) : (
                                  <span className="badge bg-light text-secondary border">Meeting link pending recruiter</span>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* KPI Cards */}
                  <div className="row g-3 mb-4">
                    {[
                      { label: 'AI Job Matches', value: matchResults.length || jobs.length, icon: Sparkles, colorClass: 'text-primary', bg: '#eff6ff', sub: 'Live campus openings' },
                      { label: 'Academic CGPA', value: profile?.cgpa ? `${profile.cgpa}` : '—', icon: GraduationCap, colorClass: 'text-info', bg: '#f0f9ff', sub: profile?.cgpa ? (parseFloat(profile.cgpa) >= 7.0 ? 'Eligible for all drives' : 'Academic score') : 'Set in profile' },
                      { label: 'Applications', value: applications.length, icon: FileText, colorClass: 'text-success', bg: '#f0fdf4', sub: `${stats.selected || 0} selected` },
                      { label: 'Skills Added', value: profile?.skills?.length || 0, icon: Award, colorClass: 'text-purple', bg: '#f5f3ff', sub: 'Verified & parsed' },
                      { label: 'Top Match Score', value: matchResults.length ? `${Math.round(matchResults[0]?.score || 0)}%` : '—', icon: TrendingUp, colorClass: 'text-warning', bg: '#fffbeb', sub: 'AI match accuracy' },
                    ].map(({ label, value, icon: Icon, colorClass, bg, sub }) => (
                      <div key={label} className="col-6 col-md-4 col-lg">
                        <div className="metric-card h-100">
                          <div className="d-flex align-items-center justify-content-center rounded-3 mb-2"
                            style={{ width: 44, height: 44, background: bg }}>
                            <Icon size={20} className={colorClass} />
                          </div>
                          <div className="fw-bold" style={{ fontSize: '1.5rem', color: '#102A56' }}>{value}</div>
                          <div className="fw-semibold" style={{ fontSize: '0.85rem', color: '#1a2332' }}>{label}</div>
                          <div className="text-muted" style={{ fontSize: '0.72rem' }}>{sub}</div>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Top AI Matches */}
                  <div className="tm-card p-4 mb-4">
                    <div className="d-flex justify-content-between align-items-center mb-3">
                      <h5 className="mb-0 fw-bold" style={{ color: '#102A56' }}>Top AI Job Matches</h5>
                      <button onClick={() => setTab('jobs')} className="btn btn-link p-0 text-primary fw-semibold d-flex align-items-center gap-1" style={{ fontSize: '0.85rem' }}>
                        View all <ChevronRight size={14} />
                      </button>
                    </div>
                    {(matchResults.length ? matchResults : jobs).slice(0, 4).map((item, i) => {
                      const isMatch = !!item.score;
                      return (
                        <div key={item.id || i} className="d-flex align-items-center justify-content-between p-3 rounded-3 border mb-2"
                          style={{ background: '#fafbfd' }}>
                          <div className="overflow-hidden">
                            <p className="mb-0 fw-semibold text-truncate" style={{ fontSize: '0.88rem', color: '#102A56' }}>
                              {item.job_title || item.title}
                            </p>
                            <p className="mb-0 text-muted text-truncate" style={{ fontSize: '0.78rem' }}>
                              {item.job_company || item.company_name} · {item.job_location || item.location}
                            </p>
                          </div>
                          {isMatch && (
                            <span className="badge bg-primary ms-2 flex-shrink-0" style={{ fontSize: '0.78rem' }}>
                              {Math.round(item.score)}% match
                            </span>
                          )}
                        </div>
                      );
                    })}
                    {!matchResults.length && !jobs.length && (
                      <div className="text-center py-5 text-muted">
                        <Sparkles size={30} className="mb-2 opacity-25" />
                        <p className="mb-0">Click <strong>Run AI Match</strong> to discover jobs</p>
                      </div>
                    )}
                  </div>

                  {/* Upcoming Campus Placement Drives */}
                  {drives.length > 0 && (
                    <div className="tm-card p-4 mb-4">
                      <div className="d-flex justify-content-between align-items-center mb-3">
                        <h5 className="mb-0 fw-bold d-flex align-items-center gap-2" style={{ color: '#102A56' }}>
                          <Calendar size={18} className="text-primary" /> Upcoming Campus Placement Drives
                        </h5>
                        <button onClick={() => setTab('drives')} className="btn btn-link p-0 text-primary fw-semibold d-flex align-items-center gap-1" style={{ fontSize: '0.85rem' }}>
                          View all ({drives.length}) <ChevronRight size={14} />
                        </button>
                      </div>
                      <div className="row g-3">
                        {drives.slice(0, 2).map((drive) => (
                          <div key={drive.id} className="col-12 col-md-6">
                            <div className="p-3 rounded-3 border bg-light h-100">
                              <div className="d-flex align-items-center gap-2 mb-1">
                                <Building2 size={16} className="text-primary" />
                                <h6 className="mb-0 fw-bold" style={{ color: '#102A56' }}>{drive.title}</h6>
                              </div>
                              <p className="mb-2 text-muted small text-truncate">{drive.description}</p>
                              <div className="d-flex flex-wrap gap-2 text-muted" style={{ fontSize: '0.75rem' }}>
                                <span className="d-flex align-items-center gap-1"><Calendar size={11} /> {drive.start_date}</span>
                                {drive.venue && <span className="d-flex align-items-center gap-1"><MapPin size={11} /> {drive.venue}</span>}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Application Pipeline */}
                  {applications.length > 0 && (
                    <div className="tm-card p-4">
                      <h5 className="mb-3 fw-bold" style={{ color: '#102A56' }}>Application Pipeline</h5>
                      <div className="row g-2">
                        {['applied', 'under_review', 'shortlisted', 'interview', 'selected', 'rejected'].map(s => (
                          <div key={s} className="col-4 col-sm-2 text-center">
                            <div className="fw-bold fs-4" style={{ color: '#102A56' }}>
                              {applications.filter(a => a.status === s).length}
                            </div>
                            <div className="text-muted text-capitalize" style={{ fontSize: '0.72rem' }}>
                              {s.replace('_', ' ')}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* ── JOBS ── */}
              {tab === 'jobs' && (
                <div>
                  <div className="d-flex flex-column flex-sm-row justify-content-between align-items-start align-items-sm-center gap-3 mb-4">
                    <div>
                      <h4 className="mb-0 fw-bold" style={{ color: '#102A56' }}>Campus Job Matches</h4>
                      <p className="mb-0 text-muted small">AI-ranked openings based on your skills</p>
                    </div>
                    <div className="d-flex gap-2">
                      <input
                        value={jobSearch}
                        onChange={e => setJobSearch(e.target.value)}
                        className="form-control form-control-sm"
                        placeholder="Search jobs..."
                        style={{ maxWidth: 220 }}
                      />
                      <button onClick={handleRunMatching} disabled={runningMatch} className="btn btn-primary btn-sm d-flex align-items-center gap-1">
                        {runningMatch ? <span className="spinner-border spinner-border-sm" /> : <RefreshCw size={14} />}
                        {runningMatch ? 'Running...' : 'Refresh AI Match'}
                      </button>
                    </div>
                  </div>

                  {/* AI Semantic Matching & Interview Callout */}
                  <div className="p-3 rounded-4 mb-4 text-white d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-3 shadow-sm"
                    style={{ background: 'linear-gradient(135deg, #102A56 0%, #1e1b4b 60%, #4338ca 100%)' }}>
                    <div className="d-flex align-items-center gap-3">
                      <div className="d-flex align-items-center justify-content-center rounded-3 text-white shadow-sm flex-shrink-0"
                        style={{ width: 44, height: 44, background: 'linear-gradient(135deg, #7c3aed, #0866FF)' }}>
                        <Bot size={24} />
                      </div>
                      <div>
                        <h6 className="mb-0 fw-bold">Semantic Comparison & AI Skill-Gap Recommendations</h6>
                        <p className="mb-0 text-white-50 small">Targeted mock interview questions, STAR practice, and learning roadmaps tailored to your course stack.</p>
                      </div>
                    </div>
                    <button
                      onClick={() => {
                        setTab('learning');
                        handleSendChat("Please analyze my skill gaps and give me mock interview questions for these campus jobs.");
                      }}
                      className="btn btn-sm btn-light text-primary fw-bold px-3 py-1.5 rounded-pill shadow-sm d-flex align-items-center gap-1.5 flex-shrink-0"
                    >
                      <Sparkles size={15} /> View Skill-Gap Feedback
                    </button>
                  </div>

                  <div className="row g-4">
                    {filteredJobs.map(job => {
                      const match = matchResults.find(m => m.job === job.id);
                      const applied = appliedJobIds.includes(job.id);
                      return (
                        <div key={job.id} className="col-12 col-lg-6">
                          <div className="tm-card hover-lift p-4 h-100 d-flex flex-column">
                            <div className="d-flex justify-content-between align-items-start mb-3">
                              <div className="overflow-hidden flex-grow-1">
                                <h5 className="mb-1 fw-bold" style={{ color: '#102A56' }}>{job.title}</h5>
                                <div className="d-flex gap-3 text-muted small">
                                  <span className="d-flex align-items-center gap-1"><Building2 size={12} />{job.company_name}</span>
                                  <span className="d-flex align-items-center gap-1"><MapPin size={12} />{job.location}</span>
                                </div>
                              </div>
                              {match && (
                                <div className="text-end flex-shrink-0 ms-3">
                                  <div className="fw-bold fs-5" style={{ color: '#0866FF' }}>{Math.round(match.score)}%</div>
                                  <div className="text-muted" style={{ fontSize: '0.72rem' }}>Match</div>
                                </div>
                              )}
                            </div>

                            {match && (match.matched_skills?.length > 0 || match.missing_skills?.length > 0) && (
                              <div className="p-3 rounded-3 border bg-light mb-3 small">
                                {match.matched_skills?.length > 0 && (
                                  <div className="d-flex flex-wrap gap-1 mb-1">
                                    <span className="text-success fw-semibold d-flex align-items-center gap-1 me-1">
                                      <CheckCircle2 size={12} />Matched:
                                    </span>
                                    {match.matched_skills.map(s => (
                                      <span key={s} className="badge bg-success bg-opacity-10 text-success border border-success border-opacity-25">{s}</span>
                                    ))}
                                  </div>
                                )}
                                {match.missing_skills?.length > 0 && (
                                  <div>
                                    <div className="d-flex flex-wrap gap-1 mb-1">
                                      <span className="text-warning fw-semibold d-flex align-items-center gap-1 me-1">
                                        <Target size={12} />Gaps:
                                      </span>
                                      {match.missing_skills.map(s => (
                                        <span key={s} className="badge bg-warning bg-opacity-10 text-warning border border-warning border-opacity-25">{s}</span>
                                      ))}
                                    </div>
                                    <button
                                      onClick={() => {
                                        setTab('learning');
                                        handleSendChat(`Help me close skill gaps for ${job.title} at ${job.company_name}. My missing skills: ${match.missing_skills.join(', ')}`);
                                      }}
                                      className="btn btn-link btn-sm p-0 text-decoration-none d-inline-flex align-items-center gap-1 text-primary fw-semibold"
                                      style={{ fontSize: '0.75rem' }}
                                    >
                                      <Sparkles size={12} /> Practice & close these gaps in Skill-Gap Hub →
                                    </button>
                                  </div>
                                )}
                              </div>
                            )}

                            <div className="d-flex flex-wrap gap-2 mb-3">
                              {job.salary && <span className="badge bg-secondary bg-opacity-10 text-secondary">{job.salary}</span>}
                              <span className="badge bg-secondary bg-opacity-10 text-secondary">{job.employment_type?.replace('_', ' ')}</span>
                              <span className="ms-auto text-muted" style={{ fontSize: '0.75rem' }}>Due: {job.application_deadline}</span>
                            </div>

                            <div className="mt-auto">
                              {applied ? (
                                <div className="alert alert-success py-2 mb-0 d-flex align-items-center gap-2">
                                  <CheckCircle2 size={16} /> Applied
                                </div>
                              ) : (
                                <button onClick={() => handleApply(job.id)} className="btn btn-primary w-100">
                                  Apply Now
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                    {filteredJobs.length === 0 && (
                      <div className="col-12 text-center py-5 text-muted">
                        <Sparkles size={36} className="mb-2 opacity-25" />
                        <p className="fw-semibold mb-1">No jobs found</p>
                        <p className="small">Try running AI matching or search with different terms</p>
                      </div>
                    )}
                  </div>
                </div>
              )}



              {/* ── APPLICATIONS ── */}
              {tab === 'applications' && (
                <div>
                  <div className="mb-4">
                    <h4 className="mb-0 fw-bold" style={{ color: '#102A56' }}>My Applications</h4>
                    <p className="mb-0 text-muted small">{applications.length} application{applications.length !== 1 ? 's' : ''} submitted</p>
                  </div>
                  {applications.length === 0 ? (
                    <div className="tm-card p-5 text-center text-muted">
                      <FileText size={36} className="mb-3 opacity-25" />
                      <p className="fw-semibold mb-3">No applications yet</p>
                      <button onClick={() => setTab('jobs')} className="btn btn-primary">Browse Jobs</button>
                    </div>
                  ) : (
                    <div className="d-flex flex-column gap-3">
                      {applications.map(app => {
                        const iv = app.latest_interview || (app.interviews && app.interviews[0]);
                        return (
                          <div key={app.id} className="tm-card p-4">
                            <div className="d-flex flex-column flex-sm-row align-items-sm-center gap-3">
                              <div className="flex-grow-1">
                                <div className="d-flex align-items-center flex-wrap gap-2 mb-1">
                                  <h5 className="mb-0 fw-bold" style={{ color: '#102A56' }}>{app.job_title}</h5>
                                  <span className={`badge ${
                                    app.status === 'selected' ? 'bg-success' :
                                    app.status === 'rejected' ? 'bg-danger' :
                                    app.status === 'shortlisted' ? 'bg-info' :
                                    app.status === 'interview' ? 'bg-warning text-dark' :
                                    app.status === 'under_review' ? 'bg-warning text-dark' : 'bg-primary'
                                  }`}>
                                    {app.status?.replace('_', ' ')}
                                  </span>
                                </div>
                                <p className="mb-0 text-muted small">{app.job_company} · {app.job_location}</p>
                                <p className="mb-0 text-muted" style={{ fontSize: '0.75rem' }}>
                                  Applied {new Date(app.applied_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                                </p>
                              </div>
                              <div className="d-flex gap-2 flex-wrap">
                                {app.job_salary && <span className="badge bg-secondary bg-opacity-10 text-secondary">{app.job_salary}</span>}
                                {app.job_employment_type && <span className="badge bg-secondary bg-opacity-10 text-secondary">{app.job_employment_type.replace('_', ' ')}</span>}
                              </div>
                            </div>

                            {/* Scheduled Interview Details with Direct Join Meeting Link */}
                            {iv && (
                              <div className="mt-3 p-3 rounded-3 border bg-primary bg-opacity-10 border-primary border-opacity-25">
                                <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-3">
                                  <div>
                                    <div className="d-flex align-items-center gap-2 mb-1">
                                      <span className="badge bg-primary text-white">Interview Scheduled</span>
                                      <span className="fw-bold small text-dark">
                                        📅 {new Date(iv.scheduled_at).toLocaleString('en-IN', {
                                          day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'
                                        })}
                                      </span>
                                    </div>
                                    {iv.venue && (
                                      <p className="mb-1 small text-secondary">
                                        <strong>Venue / Mode:</strong> {iv.venue}
                                      </p>
                                    )}
                                    {iv.notes && (
                                      <p className="mb-0 small text-muted fst-italic">
                                        "{iv.notes}"
                                      </p>
                                    )}
                                  </div>
                                  <div className="flex-shrink-0">
                                    {iv.meeting_link ? (
                                      <a
                                        href={iv.meeting_link.startsWith('http') ? iv.meeting_link : `https://${iv.meeting_link}`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="btn btn-sm btn-success d-inline-flex align-items-center gap-1.5 shadow-sm fw-bold px-3 py-1.5"
                                      >
                                        <Video size={15} />
                                        <span>Join Meeting</span>
                                        <ExternalLink size={12} />
                                      </a>
                                    ) : (
                                      <span className="badge bg-light text-secondary border">Meeting link pending recruiter</span>
                                    )}
                                  </div>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* ── CAMPUS DRIVES ── */}
              {tab === 'drives' && (
                <div>
                  <div className="mb-4">
                    <h4 className="mb-0 fw-bold" style={{ color: '#102A56' }}>Campus Placement Drives</h4>
                    <p className="mb-0 text-muted small">Active drives organised by your placement cell</p>
                  </div>
                  {drives.length === 0 ? (
                    <div className="tm-card p-5 text-center text-muted">
                      <Calendar size={36} className="mb-3 opacity-25" />
                      <p className="fw-semibold mb-1">No active drives</p>
                      <p className="small">Check back soon for upcoming campus placement drives</p>
                    </div>
                  ) : (
                    <div className="row g-4">
                      {drives.map(drive => (
                        <div key={drive.id} className="col-12 col-md-6">
                          <div className="tm-card p-4 h-100">
                            <div className="d-flex gap-3 mb-3">
                              <div className="d-flex align-items-center justify-content-center rounded-3 flex-shrink-0"
                                style={{ width: 44, height: 44, background: '#eff6ff' }}>
                                <Building2 size={20} className="text-primary" />
                              </div>
                              <div>
                                <h5 className="mb-0 fw-bold" style={{ color: '#102A56' }}>{drive.title}</h5>
                                <p className="mb-0 text-muted small">{drive.description}</p>
                              </div>
                            </div>
                            <div className="d-flex flex-wrap gap-3 text-muted small mb-2">
                              <span className="d-flex align-items-center gap-1">
                                <Calendar size={12} />{drive.start_date} &rarr; {drive.end_date}
                              </span>
                              {drive.venue && (
                                <span className="d-flex align-items-center gap-1"><MapPin size={12} />{drive.venue}</span>
                              )}
                            </div>
                            {drive.companies?.length > 0 && (
                              <div className="d-flex flex-wrap gap-1 mt-2">
                                {drive.companies.map(c => (
                                  <span key={c.id} className="badge bg-primary bg-opacity-10 text-primary border border-primary border-opacity-25">
                                    {c.company_name}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* ── SKILL-GAP FEEDBACK & LEARNING RECOMMENDATIONS (CORE AI PILLAR 3) ── */}
              {tab === 'learning' && (
                <div>
                  <div className="d-flex flex-column flex-sm-row justify-content-between align-items-start align-items-sm-center gap-3 mb-4">
                    <div>
                      <div className="d-flex align-items-center gap-2 mb-1">
                        <span className="badge bg-primary-subtle text-primary border border-primary-subtle small fw-bold">
                          Core AI Feature 3
                        </span>
                        <span className="badge text-white small" style={{ backgroundColor: '#7c3aed' }}>
                          Python React Fullstack with AI
                        </span>
                      </div>
                      <h4 className="mb-0 fw-bold" style={{ color: '#102A56' }}>Skill-Gap Feedback & Learning Recommendations</h4>
                      <p className="mb-0 text-muted small">Personalized skill gap diagnosis, curated learning roadmaps, and interactive AI interview coach</p>
                    </div>
                    <button
                      onClick={() => handleSendChat("Please analyze my skill gaps across all active campus jobs and give me a 4-week Python React Fullstack roadmap.")}
                      className="btn btn-primary btn-sm d-flex align-items-center gap-1.5 shadow-sm"
                      style={{ background: 'linear-gradient(135deg, #7c3aed, #0866FF)', border: 'none' }}
                    >
                      <Sparkles size={14} /> Run AI Gap Analysis
                    </button>
                  </div>

                  {/* ── 1. Identified Skill Gaps from Active Campus Jobs ── */}
                  <div className="tm-card p-4 mb-4">
                    <div className="d-flex justify-content-between align-items-center mb-3">
                      <div className="d-flex align-items-center gap-2">
                        <div className="p-2 rounded-3 bg-warning bg-opacity-10 text-warning">
                          <Target size={18} />
                        </div>
                        <div>
                          <h6 className="mb-0 fw-bold" style={{ color: '#102A56' }}>Identified Skill Gaps from Active Campus Drives</h6>
                          <p className="mb-0 text-muted small">Technologies requested by recruiters that are currently missing from your resume/profile</p>
                        </div>
                      </div>
                    </div>

                    {(() => {
                      const allMissing = Array.from(new Set(matchResults.flatMap(m => m.missing_skills || [])));
                      if (allMissing.length === 0) {
                        return (
                          <div className="p-3 rounded-3 bg-light text-center small text-muted">
                            <CheckCircle2 size={18} className="text-success me-1" />
                            No major skill gaps identified! Your profile strongly covers all requirements for current campus job openings.
                          </div>
                        );
                      }
                      return (
                        <div>
                          <div className="d-flex flex-wrap gap-2 mb-3">
                            {allMissing.map(skill => (
                              <div key={skill} className="badge bg-warning bg-opacity-10 text-dark border border-warning border-opacity-50 p-2 d-flex align-items-center gap-2 rounded-3">
                                <span className="fw-bold">{skill}</span>
                                <button
                                  type="button"
                                  onClick={() => handleSendChat(`How can I quickly learn and master ${skill} for campus placement interviews? Give me a study guide and interview questions.`)}
                                  className="btn btn-xs btn-outline-primary bg-white py-0 px-1.5 rounded"
                                  style={{ fontSize: '0.7rem' }}
                                >
                                  Ask AI Coach →
                                </button>
                              </div>
                            ))}
                          </div>
                          <p className="mb-0 text-muted small">
                            💡 Click <strong>Ask AI Coach</strong> on any missing skill above to instantly generate interview questions, implementation guides, and curated roadmaps.
                          </p>
                        </div>
                      );
                    })()}
                  </div>

                  {/* ── 2. Active AI Learning Plans ── */}
                  {learningPlans.length > 0 && (
                    <div className="tm-card p-4 mb-4">
                      <h6 className="mb-3 fw-bold d-flex align-items-center gap-2" style={{ color: '#102A56' }}>
                        <BookOpen size={18} className="text-primary" /> Active Learning Roadmaps ({learningPlans.length})
                      </h6>
                      <div className="d-flex flex-column gap-3">
                        {learningPlans.map(plan => (
                          <div key={plan.id} className="p-3 rounded-3 border bg-light">
                            <div className="d-flex justify-content-between align-items-center mb-2">
                              <h6 className="mb-0 fw-bold" style={{ color: '#102A56' }}>{plan.title}</h6>
                              <span className="badge bg-primary">{plan.progress}%</span>
                            </div>
                            <div className="progress mb-2" style={{ height: 6 }}>
                              <div className="progress-bar" role="progressbar" style={{ width: `${plan.progress}%`, background: '#0866FF' }} />
                            </div>
                            <p className="mb-0 text-muted small" style={{ lineHeight: 1.6 }}>
                              {plan.description?.slice(0, 300)}{plan.description?.length > 300 ? '...' : ''}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* ── 3. Interactive AI Placement & Skill Assistant Chatbot ── */}
                  <div className="tm-card p-4 p-md-5">
                    <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-3 pb-3 mb-4 border-bottom">
                      <div className="d-flex align-items-center gap-3">
                        <div className="d-flex align-items-center justify-content-center rounded-3 shadow-sm text-white"
                          style={{ width: 48, height: 48, background: 'linear-gradient(135deg, #7c3aed, #0866FF)' }}>
                          <Bot size={24} />
                        </div>
                        <div>
                          <h5 className="mb-0 fw-bold" style={{ color: '#102A56' }}>AI Skill-Gap & Mock Interview Assistant</h5>
                          <p className="mb-0 text-muted small">Ask any question on Python, React, Fullstack, AI, DSA, skill gaps, or practice mock interview rounds</p>
                        </div>
                      </div>
                      <div className="d-flex align-items-center gap-2">
                        <button
                          onClick={() => { setTempApiKey(aiApiKey); setTempProvider(aiProvider); setShowApiKeyModal(true); }}
                          className="btn btn-sm rounded-pill d-flex align-items-center gap-1.5 shadow-sm px-3 py-1.5"
                          style={{
                            background: aiApiKey ? 'rgba(16, 185, 129, 0.12)' : 'rgba(124, 58, 237, 0.08)',
                            color: aiApiKey ? '#059669' : '#7c3aed',
                            border: aiApiKey ? '1px solid rgba(16, 185, 129, 0.3)' : '1px solid rgba(124, 58, 237, 0.25)',
                            fontSize: '0.82rem',
                            fontWeight: '600'
                          }}
                          title="Configure Gemini or ChatGPT"
                        >
                          <Sparkles size={14} />
                          <span>{aiApiKey ? (aiProvider === 'openai' ? 'ChatGPT (Active)' : aiProvider === 'groq' ? 'Groq Llama 3 (Active)' : 'Google Gemini (Active)') : 'Connect Gemini / ChatGPT'}</span>
                          <Settings size={13} className="ms-0.5 opacity-75" />
                        </button>
                        <button
                          onClick={() => setChatMessages([{
                            id: Date.now(),
                            sender: 'bot',
                            text: "👋 Hi! I am your AI Skill-Gap & Mock Interview Assistant. What topic or interview round would you like to prepare for today?",
                            time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                            quick_actions: [
                              "🎯 Mock Interview: Python Fullstack",
                              "⚛️ React & Hooks Deep Dive",
                              "🤖 AI & Machine Learning Q&A",
                              "🔍 Analyze my Skill Gaps",
                              "🌟 Behavioral STAR Interview Practice"
                            ]
                          }])}
                          className="btn btn-sm btn-light border text-secondary rounded-pill"
                        >
                          Reset
                        </button>
                      </div>
                    </div>

                    {/* Chat Messages Container */}
                    <div className="p-3 rounded-4 bg-light border mb-3 overflow-y-auto" style={{ maxHeight: '500px', minHeight: '340px' }}>
                      {chatMessages.map(msg => (
                        <div key={msg.id} className={`d-flex gap-2 mb-3 ${msg.sender === 'user' ? 'justify-content-end' : 'justify-content-start'}`}>
                          {msg.sender === 'bot' && (
                            <div className="d-flex align-items-center justify-content-center rounded-circle flex-shrink-0 text-white shadow-sm mt-1"
                              style={{ width: 34, height: 34, background: 'linear-gradient(135deg, #7c3aed, #0866FF)' }}>
                              <Bot size={18} />
                            </div>
                          )}
                          <div style={{ maxWidth: '82%' }}>
                            <div className={`p-3 rounded-4 shadow-sm ${
                              msg.sender === 'user'
                                ? 'bg-primary text-white rounded-bottom-end-0'
                                : 'bg-white text-dark rounded-bottom-start-0 border'
                            }`}>
                              <div className="small" style={{ lineHeight: '1.6', fontSize: '0.9rem' }}>
                                {renderChatBody(msg.text)}
                              </div>
                            </div>
                            <div className={`text-muted mt-1 d-flex align-items-center gap-2 ${msg.sender === 'user' ? 'justify-content-end' : 'justify-content-start'}`} style={{ fontSize: '0.7rem' }}>
                              {msg.sender === 'bot' && (
                                <span className="badge bg-white text-secondary border px-1.5 py-0.5" style={{ fontSize: '0.64rem' }}>
                                  ⚡ {msg.model_used || (aiApiKey ? 'Live AI' : 'TalentMesh Engine')}
                                </span>
                              )}
                              <span>{msg.time}</span>
                            </div>

                            {/* Quick Actions inside Bot message */}
                            {msg.quick_actions && msg.quick_actions.length > 0 && (
                              <div className="d-flex flex-wrap gap-2 mt-2">
                                {msg.quick_actions.map(qa => (
                                  <button
                                    key={qa}
                                    onClick={() => handleSendChat(qa)}
                                    disabled={chatLoading}
                                    className="btn btn-sm btn-outline-primary bg-white shadow-sm rounded-pill py-1 px-2.5"
                                    style={{ fontSize: '0.78rem' }}
                                  >
                                    {qa}
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                      {chatLoading && (
                        <div className="d-flex gap-2 align-items-center text-muted small p-2">
                          <div className="spinner-grow spinner-grow-sm text-primary" role="status" />
                          <span className="fst-italic">AI Placement Assistant is analyzing & formulating response...</span>
                        </div>
                      )}
                    </div>

                    {/* Quick Action Suggestion Chips */}
                    <div className="d-flex flex-wrap gap-2 mb-3">
                      <span className="text-muted small align-self-center me-1">Try asking:</span>
                      {[
                        "🎯 Mock Interview: Python Fullstack",
                        "⚛️ React & Hooks Deep Dive",
                        "🤖 AI & Machine Learning Q&A",
                        "🔍 Analyze my Skill Gaps",
                        "🌟 Behavioral STAR Interview Practice"
                      ].map(prompt => (
                        <button
                          key={prompt}
                          onClick={() => handleSendChat(prompt)}
                          disabled={chatLoading}
                          className="btn btn-sm btn-light border rounded-pill text-dark"
                          style={{ fontSize: '0.78rem' }}
                        >
                          {prompt}
                        </button>
                      ))}
                    </div>

                    {/* Chat Input Bar */}
                    <form onSubmit={(e) => { e.preventDefault(); handleSendChat(); }} className="d-flex gap-2">
                      <input
                        type="text"
                        className="form-control"
                        placeholder="Ask any question on Python, React, Fullstack, AI, skill gaps, or practice mock interviews..."
                        value={chatInput}
                        onChange={(e) => setChatInput(e.target.value)}
                        disabled={chatLoading}
                        style={{ borderRadius: '12px', fontSize: '0.92rem' }}
                      />
                      <button
                        type="submit"
                        disabled={chatLoading || !chatInput.trim()}
                        className="btn btn-primary d-flex align-items-center gap-1.5 px-4 shadow-sm"
                        style={{ borderRadius: '12px', background: 'linear-gradient(135deg, #7c3aed, #0866FF)', border: 'none' }}
                      >
                        <Send size={16} />
                        <span>Send</span>
                      </button>
                    </form>
                  </div>
                </div>
              )}

              {/* ── PROFILE ── */}
              {tab === 'profile' && (
                <div className="mx-auto" style={{ maxWidth: 760 }}>
                  {/* Avatar header */}
                  <div className="tm-card p-4 d-flex align-items-center gap-4 mb-4">
                    <img src={avatarUrl} alt="avatar" className="rounded-3"
                      style={{ width: 80, height: 80, objectFit: 'cover', border: '3px solid rgba(8,102,255,0.15)' }} />
                    <div>
                      <h4 className="mb-0 fw-bold" style={{ color: '#102A56' }}>{profile?.full_name || 'Your Profile'}</h4>
                      <p className="mb-0 text-muted small">{profile?.email}</p>
                      <p className="mb-0 text-muted small">{profile?.course}{profile?.college ? ` · ${profile.college}` : ''}</p>
                    </div>
                  </div>

                  {/* Resume */}
                  <div className="tm-card p-4 mb-4">
                    <h5 className="mb-3 fw-bold d-flex align-items-center gap-2" style={{ color: '#102A56' }}>
                      <UploadCloud size={18} />Resume
                    </h5>
                    {profile?.resume_url ? (
                      <div className="alert alert-success d-flex align-items-center gap-3 py-2 mb-3">
                        <CheckCircle2 size={18} />
                        <span className="fw-semibold flex-grow-1">Resume uploaded & parsed</span>
                        <a href={profile.resume_url} target="_blank" rel="noreferrer" className="btn btn-sm btn-outline-success d-flex align-items-center gap-1">
                          View <ExternalLink size={12} />
                        </a>
                      </div>
                    ) : (
                      <div className="alert alert-warning small mb-3">
                        No resume uploaded. Upload a PDF or DOCX for AI skill extraction.
                      </div>
                    )}
                    <label className="btn btn-secondary d-inline-flex align-items-center gap-2 cursor-pointer">
                      <UploadCloud size={16} /> Upload / Replace Resume
                      <input type="file" className="d-none" accept=".pdf,.docx" onChange={handleResumeUpload} />
                    </label>
                  </div>

                  {/* Profile form */}
                  <div className="tm-card p-4 mb-4">
                    <div className="d-flex justify-content-between align-items-center mb-3">
                      <h5 className="mb-0 fw-bold d-flex align-items-center gap-2" style={{ color: '#102A56' }}>
                        <User size={18} />Personal Info
                      </h5>
                      {!editingProfile && (
                        <button onClick={() => setEditingProfile(true)} className="btn btn-secondary btn-sm">Edit</button>
                      )}
                    </div>
                    {editingProfile ? (
                      <form onSubmit={handleSaveProfile}>
                        <div className="row g-3 mb-3">
                          <div className="col-12 col-md-6">
                            <label className="form-label fw-semibold small">Full Name</label>
                            <input className="form-control" value={profileForm.full_name} onChange={e => setProfileForm(p => ({ ...p, full_name: e.target.value }))} placeholder="Enter your full name" />
                          </div>
                          <div className="col-12 col-md-6">
                            <label className="form-label fw-semibold small">Phone (10+ digits, numbers only)</label>
                            <input
                              type="tel"
                              inputMode="numeric"
                              pattern="[0-9]{10,15}"
                              className={`form-control ${profileForm.phone && profileForm.phone.length < 10 ? 'is-invalid' : (profileForm.phone && profileForm.phone.length >= 10 ? 'is-valid' : '')}`}
                              value={profileForm.phone}
                              onChange={e => {
                                const onlyNums = e.target.value.replace(/\D/g, '').slice(0, 15);
                                setProfileForm(p => ({ ...p, phone: onlyNums }));
                              }}
                              onKeyDown={e => {
                                if (['Backspace', 'Delete', 'Tab', 'ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
                                if (e.ctrlKey || e.metaKey) return;
                                if (!/^[0-9]$/.test(e.key)) {
                                  e.preventDefault();
                                }
                              }}
                              placeholder="e.g. 9876543210"
                              maxLength={15}
                            />
                            {profileForm.phone && profileForm.phone.length < 10 && (
                              <div className="text-danger mt-1" style={{ fontSize: '0.72rem' }}>
                                Minimum 10 digits required ({profileForm.phone.length}/10 entered)
                              </div>
                            )}
                            {profileForm.phone && profileForm.phone.length >= 10 && (
                              <div className="text-success mt-1" style={{ fontSize: '0.72rem' }}>
                                ✓ Valid {profileForm.phone.length}-digit phone number
                              </div>
                            )}
                          </div>
                          <div className="col-12 col-md-6">
                            <label className="form-label fw-semibold small">College</label>
                            <input className="form-control" value={profileForm.college} onChange={e => setProfileForm(p => ({ ...p, college: e.target.value }))} placeholder="Enter college name" />
                          </div>
                          <div className="col-12 col-md-6">
                            <label className="form-label fw-semibold small">Course</label>
                            <input className="form-control" value={profileForm.course} onChange={e => setProfileForm(p => ({ ...p, course: e.target.value }))} placeholder="B.Tech / BCA / MCA" />
                          </div>
                          <div className="col-12 col-md-6">
                            <label className="form-label fw-semibold small">Graduation Year</label>
                            <input type="number" className="form-control" value={profileForm.graduation_year} onChange={e => setProfileForm(p => ({ ...p, graduation_year: e.target.value }))} placeholder="2025" />
                          </div>
                          <div className="col-12 col-md-6">
                            <label className="form-label fw-semibold small">CGPA</label>
                            <input type="number" step="0.01" className="form-control" value={profileForm.cgpa} onChange={e => setProfileForm(p => ({ ...p, cgpa: e.target.value }))} placeholder="8.5" />
                          </div>
                          <div className="col-12">
                            <label className="form-label fw-semibold small">LinkedIn URL</label>
                            <input className="form-control" value={profileForm.linkedin_url} onChange={e => setProfileForm(p => ({ ...p, linkedin_url: e.target.value }))} placeholder="https://linkedin.com/in/..." />
                          </div>
                          <div className="col-12">
                            <label className="form-label fw-semibold small">GitHub URL</label>
                            <input className="form-control" value={profileForm.github_url} onChange={e => setProfileForm(p => ({ ...p, github_url: e.target.value }))} placeholder="https://github.com/..." />
                          </div>
                          <div className="col-12">
                            <label className="form-label fw-semibold small">Bio</label>
                            <textarea className="form-control" rows={3} value={profileForm.bio} onChange={e => setProfileForm(p => ({ ...p, bio: e.target.value }))} placeholder="Write a short bio..." />
                          </div>
                        </div>
                        <div className="d-flex gap-2">
                          <button type="submit" disabled={profileSaving} className="btn btn-primary d-flex align-items-center gap-2">
                            {profileSaving && <span className="spinner-border spinner-border-sm" />}
                            {profileSaving ? 'Saving...' : 'Save Changes'}
                          </button>
                          <button type="button" onClick={() => setEditingProfile(false)} className="btn btn-secondary">Cancel</button>
                        </div>
                      </form>
                    ) : (
                      <div className="row g-2">
                        {[
                          ['Full Name', profile?.full_name],
                          ['Email', profile?.email],
                          ['Phone', profile?.phone || '—'],
                          ['College', profile?.college],
                          ['Course', profile?.course],
                          ['Grad Year', profile?.graduation_year],
                          ['CGPA', profile?.cgpa || '—'],
                        ].map(([k, v]) => (
                          <div key={k} className="col-6">
                            <span className="text-muted small">{k}: </span>
                            <span className="fw-semibold small" style={{ color: '#102A56' }}>{v}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Skills */}
                  <div className="tm-card p-4 mb-4">
                    <h5 className="mb-3 fw-bold d-flex align-items-center gap-2" style={{ color: '#102A56' }}>
                      <Award size={18} />Skills
                    </h5>
                    <div className="d-flex flex-wrap gap-2 mb-3">
                      {profile?.skills?.map(sk => (
                        <span key={sk.id} className="badge bg-primary bg-opacity-10 text-primary border border-primary border-opacity-25 d-inline-flex align-items-center gap-1 px-2 py-1">
                          {sk.skill_name}
                          <span className="text-primary opacity-75" style={{ fontSize: '0.7rem' }}>· {sk.level}</span>
                          <button onClick={() => handleDeleteSkill(sk.id)} className="btn-close btn-close-sm ms-1" style={{ fontSize: '0.5rem' }} />
                        </span>
                      ))}
                      {(!profile?.skills || profile.skills.length === 0) && (
                        <p className="text-muted small mb-0">No skills added yet.</p>
                      )}
                    </div>
                    <form onSubmit={handleAddSkill} className="d-flex gap-2">
                      <select className="form-select form-select-sm flex-grow-1" value={newSkill.skill_id} onChange={e => setNewSkill(p => ({ ...p, skill_id: e.target.value }))}>
                        <option value="">Select a skill</option>
                        {allSkills.filter(s => !profile?.skills?.find(ps => ps.skill_name === s.name)).map(s => (
                          <option key={s.id} value={s.id}>{s.name}</option>
                        ))}
                      </select>
                      <select className="form-select form-select-sm" style={{ width: 130 }} value={newSkill.level} onChange={e => setNewSkill(p => ({ ...p, level: e.target.value }))}>
                        <option value="beginner">Beginner</option>
                        <option value="intermediate">Intermediate</option>
                        <option value="advanced">Advanced</option>
                      </select>
                      <button type="submit" className="btn btn-primary btn-sm d-flex align-items-center gap-1">
                        <Plus size={16} />
                      </button>
                    </form>
                  </div>

                  {/* Projects */}
                  <div className="tm-card p-4">
                    <div className="d-flex justify-content-between align-items-center mb-3">
                      <h5 className="mb-0 fw-bold d-flex align-items-center gap-2" style={{ color: '#102A56' }}>
                        <ExternalLink size={18} />Projects
                      </h5>
                      <button onClick={() => setAddingProject(p => !p)} className="btn btn-secondary btn-sm d-flex align-items-center gap-1">
                        <Plus size={15} /> Add
                      </button>
                    </div>

                    {addingProject && (
                      <form onSubmit={handleAddProject} className="border rounded-3 p-3 mb-3 bg-light">
                        <div className="mb-2">
                          <label className="form-label fw-semibold small">Title</label>
                          <input required className="form-control form-control-sm" value={newProject.title} onChange={e => setNewProject(p => ({ ...p, title: e.target.value }))} placeholder="Enter project title" />
                        </div>
                        <div className="mb-2">
                          <label className="form-label fw-semibold small">Technologies</label>
                          <input required className="form-control form-control-sm" value={newProject.technologies} onChange={e => setNewProject(p => ({ ...p, technologies: e.target.value }))} placeholder="React, Python, MySQL" />
                        </div>
                        <div className="mb-2">
                          <label className="form-label fw-semibold small">Description</label>
                          <textarea required className="form-control form-control-sm" rows={2} value={newProject.description} onChange={e => setNewProject(p => ({ ...p, description: e.target.value }))} placeholder="Describe the project..." />
                        </div>
                        <div className="mb-3">
                          <label className="form-label fw-semibold small">Project URL</label>
                          <input className="form-control form-control-sm" value={newProject.project_url} onChange={e => setNewProject(p => ({ ...p, project_url: e.target.value }))} placeholder="https://github.com/..." />
                        </div>
                        <div className="d-flex gap-2">
                          <button type="submit" className="btn btn-primary btn-sm">Save Project</button>
                          <button type="button" onClick={() => setAddingProject(false)} className="btn btn-secondary btn-sm">Cancel</button>
                        </div>
                      </form>
                    )}

                    <div className="d-flex flex-column gap-3">
                      {profile?.projects?.map(proj => (
                        <div key={proj.id} className="p-3 rounded-3 border bg-light d-flex justify-content-between align-items-start gap-3">
                          <div className="overflow-hidden">
                            <h6 className="mb-0 fw-semibold" style={{ color: '#102A56' }}>{proj.title}</h6>
                            <p className="mb-0 text-muted" style={{ fontSize: '0.78rem' }}>{proj.technologies}</p>
                            <p className="mb-0 text-muted small">{proj.description?.slice(0, 100)}{proj.description?.length > 100 ? '...' : ''}</p>
                            {proj.project_url && (
                              <a href={proj.project_url} target="_blank" rel="noreferrer"
                                className="d-inline-flex align-items-center gap-1 text-primary text-decoration-none" style={{ fontSize: '0.78rem' }}>
                                <ExternalLink size={12} /> View
                              </a>
                            )}
                          </div>
                          <button onClick={() => handleDeleteProject(proj.id)} className="btn btn-sm btn-outline-danger border-0 flex-shrink-0">
                            <Trash2 size={15} />
                          </button>
                        </div>
                      ))}
                      {(!profile?.projects || profile.projects.length === 0) && !addingProject && (
                        <p className="text-muted small mb-0">No projects added yet.</p>
                      )}
                    </div>
                  </div>
                </div>
              )}

            </div>
          )}
        </main>
      </div>

      {/* ── FLOATING AI PLACEMENT & SKILL ASSISTANT CHATBOT WIDGET ── */}
      <div className="position-fixed" style={{ bottom: '24px', right: '24px', zIndex: 1050 }}>
        {/* Floating Chat Window Modal */}
        {showFloatingChat && (
          <div
            className="card shadow-lg border-0 mb-3 overflow-hidden d-flex flex-column"
            style={{
              width: '390px',
              maxWidth: 'calc(100vw - 32px)',
              height: '540px',
              maxHeight: 'calc(100vh - 100px)',
              borderRadius: '20px',
              boxShadow: '0 20px 45px rgba(16, 42, 86, 0.28)',
              border: '1px solid rgba(124, 58, 237, 0.25)'
            }}
          >
            {/* Header */}
            <div
              className="p-3 text-white d-flex align-items-center justify-content-between flex-shrink-0"
              style={{ background: 'linear-gradient(135deg, #7c3aed 0%, #0866FF 100%)' }}
            >
              <div className="d-flex align-items-center gap-2.5">
                <div
                  className="rounded-circle d-flex align-items-center justify-content-center bg-white text-primary shadow-sm"
                  style={{ width: 38, height: 38 }}
                >
                  <Bot size={22} style={{ color: '#7c3aed' }} />
                </div>
                <div>
                  <h6 className="mb-0 fw-bold d-flex align-items-center gap-2" style={{ fontSize: '0.94rem' }}>
                    AI Placement Assistant
                    <span className="badge bg-success rounded-pill px-1.5 py-0.5" style={{ fontSize: '0.62rem' }}>Online</span>
                  </h6>
                  <p className="mb-0 text-white-50" style={{ fontSize: '0.72rem' }}>Mock Interview & Skill Gap Coach</p>
                </div>
              </div>
              <div className="d-flex align-items-center gap-1.5">
                <button
                  onClick={() => { setTempApiKey(aiApiKey); setTempProvider(aiProvider); setShowApiKeyModal(true); }}
                  className="btn btn-xs rounded-pill px-2 py-0.5 text-white border border-white border-opacity-25"
                  style={{ background: 'rgba(255,255,255,0.18)', fontSize: '0.68rem', fontWeight: 600 }}
                  title="Configure Gemini or ChatGPT API Key"
                >
                  <Sparkles size={11} className="me-1" />
                  {aiApiKey ? (aiProvider === 'openai' ? 'ChatGPT' : aiProvider === 'groq' ? 'Groq' : 'Gemini') : 'AI Key'}
                </button>
                <button
                  onClick={() => { setTab('learning'); setShowFloatingChat(false); }}
                  className="btn btn-sm btn-link text-white p-1 text-decoration-none"
                  title="Expand to Full Skill-Gap & Learning View"
                >
                  <Maximize2 size={16} />
                </button>
                <button
                  onClick={() => setShowFloatingChat(false)}
                  className="btn btn-sm btn-link text-white p-1 text-decoration-none"
                  title="Close Assistant"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {/* Chat Body */}
            <div
              className="p-3 flex-grow-1 overflow-y-auto bg-light"
              style={{ fontSize: '0.86rem', scrollBehavior: 'smooth' }}
            >
              {chatMessages.map(msg => (
                <div key={msg.id} className={`d-flex gap-2 mb-3 ${msg.sender === 'user' ? 'justify-content-end' : 'justify-content-start'}`}>
                  {msg.sender === 'bot' && (
                    <div
                      className="d-flex align-items-center justify-content-center rounded-circle flex-shrink-0 text-white shadow-sm mt-1"
                      style={{ width: 28, height: 28, background: 'linear-gradient(135deg, #7c3aed, #0866FF)' }}
                    >
                      <Bot size={15} />
                    </div>
                  )}
                  <div style={{ maxWidth: '85%' }}>
                    <div
                      className={`p-2.5 rounded-3 shadow-sm ${
                        msg.sender === 'user'
                          ? 'bg-primary text-white rounded-bottom-end-0'
                          : 'bg-white text-dark rounded-bottom-start-0 border'
                      }`}
                      style={{ lineHeight: '1.55' }}
                    >
                      {renderChatBody(msg.text)}
                    </div>
                    <div className={`text-muted mt-1 d-flex align-items-center gap-1.5 ${msg.sender === 'user' ? 'justify-content-end' : 'justify-content-start'}`} style={{ fontSize: '0.68rem' }}>
                      {msg.sender === 'bot' && (
                        <span className="badge bg-white text-secondary border px-1.5 py-0.5" style={{ fontSize: '0.62rem' }}>
                          ⚡ {msg.model_used || (aiApiKey ? 'Live AI' : 'TalentMesh Engine')}
                        </span>
                      )}
                      <span>{msg.time}</span>
                    </div>

                    {/* Quick action buttons within message */}
                    {msg.quick_actions && msg.quick_actions.length > 0 && (
                      <div className="d-flex flex-wrap gap-1.5 mt-1.5">
                        {msg.quick_actions.map(qa => (
                          <button
                            key={qa}
                            onClick={() => handleSendChat(qa)}
                            disabled={chatLoading}
                            className="btn btn-xs btn-outline-primary bg-white shadow-sm rounded-pill py-1 px-2"
                            style={{ fontSize: '0.72rem' }}
                          >
                            {qa}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ))}
              {chatLoading && (
                <div className="d-flex gap-2 align-items-center text-muted small p-2">
                  <div className="spinner-grow spinner-grow-sm text-primary" role="status" />
                  <span className="fst-italic" style={{ fontSize: '0.78rem' }}>AI Assistant is preparing feedback...</span>
                </div>
              )}
              <div ref={floatingChatEndRef} />
            </div>

            {/* Quick Suggestions Strip */}
            <div className="px-3 py-1.5 bg-white border-top border-bottom d-flex gap-1.5 overflow-x-auto flex-shrink-0" style={{ whiteSpace: 'nowrap' }}>
              {[
                "🎯 Mock Interview",
                "🔍 My Skill Gaps",
                "💻 Technical Prep",
                "📄 Optimize Resume"
              ].map(prompt => (
                <button
                  key={prompt}
                  onClick={() => handleSendChat(prompt)}
                  disabled={chatLoading}
                  className="btn btn-xs btn-light border rounded-pill text-dark py-0.5 px-2 flex-shrink-0"
                  style={{ fontSize: '0.72rem' }}
                >
                  {prompt}
                </button>
              ))}
            </div>

            {/* Input Bar */}
            <form
              onSubmit={(e) => { e.preventDefault(); handleSendChat(); }}
              className="p-2.5 bg-white d-flex gap-2 align-items-center flex-shrink-0"
            >
              <input
                type="text"
                className="form-control form-control-sm"
                placeholder="Ask about skill gaps, practice interviews..."
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                disabled={chatLoading}
                style={{ borderRadius: '10px', fontSize: '0.84rem' }}
              />
              <button
                type="submit"
                disabled={chatLoading || !chatInput.trim()}
                className="btn btn-primary btn-sm d-flex align-items-center justify-content-center shadow-sm"
                style={{
                  borderRadius: '10px',
                  width: 36,
                  height: 34,
                  background: 'linear-gradient(135deg, #7c3aed, #0866FF)',
                  border: 'none',
                  flexShrink: 0
                }}
              >
                <Send size={15} />
              </button>
            </form>
          </div>
        )}

        {/* Floating Toggle Launcher Button */}
        <button
          onClick={() => setShowFloatingChat(p => !p)}
          className="btn text-white rounded-pill shadow-lg d-flex align-items-center gap-2 px-3.5 py-2.5 border-0 position-relative"
          style={{
            background: 'linear-gradient(135deg, #7c3aed 0%, #0866FF 100%)',
            boxShadow: '0 8px 24px rgba(124, 58, 237, 0.45)',
            transition: 'transform 0.2s ease, box-shadow 0.2s ease',
            cursor: 'pointer'
          }}
          onMouseEnter={(e) => e.currentTarget.style.transform = 'translateY(-2px)'}
          onMouseLeave={(e) => e.currentTarget.style.transform = 'translateY(0)'}
        >
          <div className="position-relative">
            <Bot size={22} />
            <span
              className="position-absolute top-0 start-100 translate-middle p-1 bg-success border border-light rounded-circle"
              style={{ width: 8, height: 8 }}
            />
          </div>
          <span className="fw-bold" style={{ fontSize: '0.88rem', letterSpacing: '0.01em' }}>
            {showFloatingChat ? 'Close Assistant' : 'AI Placement Assistant'}
          </span>
          <span className="badge bg-white text-primary rounded-pill px-1.5 py-0.5 fw-bold" style={{ fontSize: '0.65rem' }}>
            AI
          </span>
        </button>
      </div>

      {/* ── AI MODEL SETTINGS MODAL (GEMINI / CHATGPT / GROQ) ── */}
      {showApiKeyModal && (
        <div
          className="modal d-block"
          tabIndex="-1"
          style={{ backgroundColor: 'rgba(15, 23, 42, 0.65)', backdropFilter: 'blur(4px)', zIndex: 1100 }}
        >
          <div className="modal-dialog modal-dialog-centered" style={{ maxWidth: '540px' }}>
            <div className="modal-content border-0 shadow-lg" style={{ borderRadius: '20px', overflow: 'hidden' }}>
              {/* Modal Header */}
              <div
                className="p-3.5 text-white d-flex align-items-center justify-content-between"
                style={{ background: 'linear-gradient(135deg, #7c3aed 0%, #0866FF 100%)' }}
              >
                <div className="d-flex align-items-center gap-2.5">
                  <div className="p-2 rounded-circle bg-white text-primary shadow-sm">
                    <Sparkles size={20} style={{ color: '#7c3aed' }} />
                  </div>
                  <div>
                    <h5 className="modal-title fw-bold mb-0 text-white" style={{ fontSize: '1.05rem' }}>
                      AI Model Configuration
                    </h5>
                    <p className="mb-0 text-white-50 small" style={{ fontSize: '0.74rem' }}>
                      Connect Google Gemini or OpenAI ChatGPT for live AI intelligence
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowApiKeyModal(false)}
                  className="btn btn-link text-white p-1 text-decoration-none"
                >
                  <X size={20} />
                </button>
              </div>

              {/* Modal Body */}
              <form onSubmit={handleSaveAiSettings} className="modal-body p-4">
                <label className="form-label fw-bold small text-dark mb-2">
                  Select Your AI Provider:
                </label>
                <div className="row g-2 mb-3">
                  <div className="col-4">
                    <button
                      type="button"
                      onClick={() => setTempProvider('gemini')}
                      className={`btn w-100 p-2.5 rounded-3 text-center border ${tempProvider === 'gemini' ? 'border-primary bg-primary bg-opacity-10 fw-bold text-primary shadow-sm' : 'btn-light text-secondary'}`}
                      style={{ fontSize: '0.78rem' }}
                    >
                      🌟 Google Gemini
                      <span className="d-block text-success fw-semibold" style={{ fontSize: '0.68rem' }}>100% Free</span>
                    </button>
                  </div>
                  <div className="col-4">
                    <button
                      type="button"
                      onClick={() => setTempProvider('openai')}
                      className={`btn w-100 p-2.5 rounded-3 text-center border ${tempProvider === 'openai' ? 'border-primary bg-primary bg-opacity-10 fw-bold text-primary shadow-sm' : 'btn-light text-secondary'}`}
                      style={{ fontSize: '0.78rem' }}
                    >
                      🤖 OpenAI ChatGPT
                      <span className="d-block text-muted" style={{ fontSize: '0.68rem' }}>GPT-4o-mini</span>
                    </button>
                  </div>
                  <div className="col-4">
                    <button
                      type="button"
                      onClick={() => setTempProvider('groq')}
                      className={`btn w-100 p-2.5 rounded-3 text-center border ${tempProvider === 'groq' ? 'border-primary bg-primary bg-opacity-10 fw-bold text-primary shadow-sm' : 'btn-light text-secondary'}`}
                      style={{ fontSize: '0.78rem' }}
                    >
                      ⚡ Groq Cloud
                      <span className="d-block text-muted" style={{ fontSize: '0.68rem' }}>Llama-3.1</span>
                    </button>
                  </div>
                </div>

                {/* Helpful instructions for Free Gemini API Key */}
                {tempProvider === 'gemini' && (
                  <div className="p-3 rounded-3 bg-light border mb-3 small" style={{ fontSize: '0.8rem', lineHeight: 1.5 }}>
                    <div className="d-flex align-items-center gap-1.5 fw-bold text-primary mb-1">
                      <Sparkles size={14} /> How to get a FREE Google Gemini Key in 10 seconds:
                    </div>
                    <ol className="mb-2 ps-3 text-muted">
                      <li>Go to <a href="https://aistudio.google.com/app/apikey" target="_blank" rel="noreferrer" className="fw-bold text-primary">Google AI Studio (aistudio.google.com)</a></li>
                      <li>Sign in with your Google account & click <strong>Create API Key</strong></li>
                      <li>Copy your key and paste it below. <em>No credit card required!</em></li>
                    </ol>
                  </div>
                )}

                {tempProvider === 'openai' && (
                  <div className="p-3 rounded-3 bg-light border mb-3 small" style={{ fontSize: '0.8rem', lineHeight: 1.5 }}>
                    <div className="d-flex align-items-center gap-1.5 fw-bold text-primary mb-1">
                      🤖 OpenAI API Key:
                    </div>
                    <p className="mb-0 text-muted">
                      Get your API key from <a href="https://platform.openai.com/api-keys" target="_blank" rel="noreferrer" className="fw-bold text-primary">platform.openai.com/api-keys</a>. Requires an active OpenAI account with API credits.
                    </p>
                  </div>
                )}

                {tempProvider === 'groq' && (
                  <div className="p-3 rounded-3 bg-light border mb-3 small" style={{ fontSize: '0.8rem', lineHeight: 1.5 }}>
                    <div className="d-flex align-items-center gap-1.5 fw-bold text-primary mb-1">
                      ⚡ Groq Cloud API Key:
                    </div>
                    <p className="mb-0 text-muted">
                      Get your ultra-fast free API key from <a href="https://console.groq.com/keys" target="_blank" rel="noreferrer" className="fw-bold text-primary">console.groq.com/keys</a>.
                    </p>
                  </div>
                )}

                <div className="mb-3">
                  <label className="form-label fw-bold small text-dark">
                    API Key:
                  </label>
                  <input
                    type="password"
                    className="form-control"
                    placeholder={tempProvider === 'gemini' ? 'AIzaSy...' : tempProvider === 'openai' ? 'sk-...' : 'gsk_...'}
                    value={tempApiKey}
                    onChange={(e) => setTempApiKey(e.target.value)}
                    style={{ borderRadius: '10px', fontSize: '0.88rem' }}
                  />
                  <div className="form-text small" style={{ fontSize: '0.74rem' }}>
                    Your key is stored securely in your browser's local storage and used only to power this chat assistant.
                  </div>
                </div>

                <div className="d-flex justify-content-between align-items-center pt-2 border-top">
                  {aiApiKey ? (
                    <button
                      type="button"
                      onClick={handleDisconnectAi}
                      className="btn btn-outline-danger btn-sm rounded-pill px-3"
                    >
                      Disconnect Key
                    </button>
                  ) : (
                    <span className="text-muted small" style={{ fontSize: '0.75rem' }}>
                      No key set (using Local Engine)
                    </span>
                  )}

                  <div className="d-flex gap-2">
                    <button
                      type="button"
                      onClick={() => setShowApiKeyModal(false)}
                      className="btn btn-light btn-sm rounded-pill px-3"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="btn btn-primary btn-sm rounded-pill px-4 shadow-sm text-white"
                      style={{ background: 'linear-gradient(135deg, #7c3aed, #0866FF)', border: 'none' }}
                    >
                      Save & Connect
                    </button>
                  </div>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
