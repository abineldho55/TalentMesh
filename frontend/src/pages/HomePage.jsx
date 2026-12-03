import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import {
  BrainCircuit,
  ArrowRight,
  GraduationCap,
  Building2,
  ShieldCheck,
  Sparkles,
  Target,
  Users,
  Calendar,
  CheckCircle2,
  ChevronRight,
  BarChart3,
  BookOpen,
  Award,
  FileText,
  Briefcase
} from 'lucide-react';

const workflowStages = [
  { step: '01', title: 'Profile & Resume Parsing', desc: 'Students upload resumes; NLP extractors parse skills, coursework, CGPA, and portfolio links.', tag: 'NLP Parsing' },
  { step: '02', title: 'AI Semantic Job Matching', desc: 'Contextual embeddings match candidate profiles to open campus roles with explainable scores.', tag: 'Cosine Similarity' },
  { step: '03', title: 'Application Submission', desc: 'Students submit one-click applications with transparent visibility into skill match evidence.', tag: 'Direct Apply' },
  { step: '04', title: 'AI Applicant Ranking', desc: 'Recruiters receive an AI-ranked talent pool ordered by relevance, skill overlap, and readiness.', tag: 'Semantic Ranking' },
  { step: '05', title: 'Coordinator Shortlisting', desc: 'Placement coordinators verify company credentials and audit candidate shortlists for fairness.', tag: 'Human Governance' },
  { step: '06', title: 'Interview & Selection', desc: 'Campus interview slots are scheduled and final hiring decisions are recorded transparently.', tag: 'Placement Drive' },
];

const stats = [
  { label: 'Students Placed', value: '2,400+' },
  { label: 'Corporate Partners', value: '180+' },
  { label: 'Avg Match Accuracy', value: '94%' },
  { label: 'Placement Drives', value: '300+' },
];

export default function HomePage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  return (
    <div style={{ minHeight: '100vh', backgroundColor: 'var(--tm-background)' }}>
      {/* ── TOP NAVBAR ── */}
      <nav className="navbar navbar-expand-lg bg-white border-bottom sticky-top py-3" style={{ borderColor: 'var(--tm-border)' }}>
        <div className="container">
          <Link to="/" className="navbar-brand d-flex align-items-center gap-2">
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
                boxShadow: '0 4px 10px rgba(8, 102, 255, 0.3)'
              }}
            >
              <BrainCircuit size={20} />
            </div>
            <span style={{ fontSize: '1.4rem', fontWeight: 800, color: 'var(--tm-dark-navy)' }}>
              Talent<span style={{ color: 'var(--tm-primary)' }}>Mesh</span>
            </span>
            <span className="badge ms-2" style={{ backgroundColor: 'rgba(8, 102, 255, 0.1)', color: 'var(--tm-primary)', fontSize: '0.72rem', fontWeight: 700 }}>
              AI PLATFORM
            </span>
          </Link>

          <div className="d-flex align-items-center gap-3">
            {user ? (
              <>
                <button onClick={() => navigate('/dashboard')} className="btn btn-primary btn-sm px-3">
                  Open Dashboard <ArrowRight size={14} />
                </button>
                <button onClick={() => { logout(); navigate('/login?logout=true'); }} className="btn btn-outline-secondary btn-sm">
                  Sign Out
                </button>
              </>
            ) : (
              <>
                <Link to="/login" className="btn btn-outline-primary btn-sm px-3">
                  Sign In
                </Link>
                <Link to="/register" className="btn btn-primary btn-sm px-3">
                  Get Started <ArrowRight size={14} />
                </Link>
              </>
            )}
          </div>
        </div>
      </nav>

      {/* ── HERO BANNER ── */}
      <section className="tm-hero-gradient text-white py-5 position-relative overflow-hidden" style={{ minHeight: '480px', display: 'flex', alignItems: 'center' }}>
        <div className="container py-4 text-center">
          <div className="d-inline-flex align-items-center gap-2 px-3 py-1.5 rounded-pill mb-4" style={{ backgroundColor: 'rgba(255,255,255,0.15)', backdropFilter: 'blur(10px)', border: '1px solid rgba(255,255,255,0.25)', fontSize: '0.85rem', fontWeight: 600 }}>
            <Sparkles size={15} style={{ color: '#408CFF' }} /> Institutional Campus Placement Suite
          </div>

          <h1 className="display-4 fw-bold mb-3" style={{ letterSpacing: '-0.02em', maxWidth: '850px', margin: '0 auto' }}>
            The Intelligent Campus Recruitment & <span style={{ color: '#408CFF' }}>AI Matching</span> Platform
          </h1>

          <p className="lead opacity-85 mb-4 mx-auto" style={{ maxWidth: '680px', fontSize: '1.15rem' }}>
            TalentMesh bridges candidates, corporate recruiters, and central placement cells through NLP resume parsing, vector skill gap analysis, and auditable governance.
          </p>

          <div className="d-flex flex-wrap justify-content-center gap-3 mt-4">
            <Link to="/register" className="btn btn-primary btn-lg px-4" style={{ backgroundColor: 'var(--tm-secondary)', borderColor: 'var(--tm-secondary)', fontWeight: 700 }}>
              Join Campus Drive <ArrowRight size={18} />
            </Link>
            <Link to="/login" className="btn btn-outline-light btn-lg px-4" style={{ fontWeight: 600 }}>
              Access Portal
            </Link>
          </div>
        </div>
      </section>

      {/* ── STATS BAR ── */}
      <section className="bg-white border-bottom py-4" style={{ borderColor: 'var(--tm-border)' }}>
        <div className="container">
          <div className="row text-center g-4">
            {stats.map((s, idx) => (
              <div key={idx} className="col-6 col-md-3">
                <div style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--tm-dark-navy)' }}>{s.value}</div>
                <div className="text-muted small fw-semibold text-uppercase tracking-wider mt-1">{s.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── ROLE PORTALS SHOWCASE ── */}
      <section className="py-5">
        <div className="container py-3">
          <div className="text-center mb-5">
            <span className="text-uppercase fw-bold text-primary small tracking-wider">Multi-Role Architecture</span>
            <h2 className="fw-bold mt-1" style={{ color: 'var(--tm-dark-navy)', fontSize: '2.2rem' }}>
              Built for Every Stakeholder
            </h2>
            <p className="text-muted mx-auto" style={{ maxWidth: '600px' }}>
              Tailored workspaces engineered to optimize the end-to-end recruitment lifecycle.
            </p>
          </div>

          <div className="row g-4">
            {/* Student Card */}
            <div className="col-md-4">
              <div className="tm-card hover-lift h-100 p-4 d-flex flex-column">
                <div
                  className="mb-3 d-flex align-items-center justify-content-center"
                  style={{ width: 48, height: 48, borderRadius: 12, backgroundColor: 'rgba(8, 102, 255, 0.1)', color: 'var(--tm-primary)' }}
                >
                  <GraduationCap size={24} />
                </div>
                <h4 className="fw-bold mb-2" style={{ color: 'var(--tm-dark-navy)' }}>Students</h4>
                <p className="text-muted small mb-4 flex-grow-1">
                  Upload resumes to automatically extract skills, receive ranked job recommendations with percentage match scores, and prepare for interviews with the AI Career Copilot.
                </p>
                <ul className="list-unstyled small text-muted mb-4 space-y-2">
                  <li className="d-flex align-items-center gap-2 mb-2">
                    <CheckCircle2 size={16} className="text-success" /> NLP Resume Parsing (.pdf/.docx)
                  </li>
                  <li className="d-flex align-items-center gap-2 mb-2">
                    <CheckCircle2 size={16} className="text-success" /> Explainable Skill Gap Roadmaps
                  </li>
                  <li className="d-flex align-items-center gap-2">
                    <CheckCircle2 size={16} className="text-success" /> AI Career Copilot & Mock Interviews
                  </li>
                </ul>
                <Link to="/register" className="btn btn-outline-primary w-100 btn-sm fw-semibold mt-auto">
                  Student Sign Up <ChevronRight size={14} />
                </Link>
              </div>
            </div>

            {/* Recruiter Card */}
            <div className="col-md-4">
              <div className="tm-card hover-lift h-100 p-4 d-flex flex-column">
                <div
                  className="mb-3 d-flex align-items-center justify-content-center"
                  style={{ width: 48, height: 48, borderRadius: 12, backgroundColor: 'rgba(16, 185, 129, 0.1)', color: '#059669' }}
                >
                  <Building2 size={24} />
                </div>
                <h4 className="fw-bold mb-2" style={{ color: 'var(--tm-dark-navy)' }}>Corporate Recruiters</h4>
                <p className="text-muted small mb-4 flex-grow-1">
                  Post vacancy profiles, set CGPA and skill criteria, view AI-ranked applicant leaderboards, and schedule interviews seamlessly.
                </p>
                <ul className="list-unstyled small text-muted mb-4">
                  <li className="d-flex align-items-center gap-2 mb-2">
                    <CheckCircle2 size={16} className="text-success" /> Automated Applicant Scoring
                  </li>
                  <li className="d-flex align-items-center gap-2 mb-2">
                    <CheckCircle2 size={16} className="text-success" /> Pipeline Stage Management
                  </li>
                  <li className="d-flex align-items-center gap-2">
                    <CheckCircle2 size={16} className="text-success" /> Calendar Interview Scheduling & Links
                  </li>
                </ul>
                <Link to="/register" className="btn btn-outline-primary w-100 btn-sm fw-semibold mt-auto">
                  Recruiter Sign Up <ChevronRight size={14} />
                </Link>
              </div>
            </div>

            {/* Coordinator Card */}
            <div className="col-md-4">
              <div className="tm-card hover-lift h-100 p-4 d-flex flex-column">
                <div
                  className="mb-3 d-flex align-items-center justify-content-center"
                  style={{ width: 48, height: 48, borderRadius: 12, backgroundColor: 'rgba(139, 92, 246, 0.1)', color: '#7c3aed' }}
                >
                  <ShieldCheck size={24} />
                </div>
                <h4 className="fw-bold mb-2" style={{ color: 'var(--tm-dark-navy)' }}>Placement Cell</h4>
                <p className="text-muted small mb-4 flex-grow-1">
                  Verify employer credentials, approve job openings, organize campus placement drives, and broadcast notifications to student cohorts.
                </p>
                <ul className="list-unstyled small text-muted mb-4">
                  <li className="d-flex align-items-center gap-2 mb-2">
                    <CheckCircle2 size={16} className="text-success" /> Partner Verification & Job Audit
                  </li>
                  <li className="d-flex align-items-center gap-2 mb-2">
                    <CheckCircle2 size={16} className="text-success" /> Central Placement Drive Events
                  </li>
                  <li className="d-flex align-items-center gap-2">
                    <CheckCircle2 size={16} className="text-success" /> Institutional Placement Reports
                  </li>
                </ul>
                <Link to="/login" className="btn btn-outline-primary w-100 btn-sm fw-semibold mt-auto">
                  Coordinator Access <ChevronRight size={14} />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── WORKFLOW SECTION ── */}
      <section className="bg-white border-top border-bottom py-5" style={{ borderColor: 'var(--tm-border)' }}>
        <div className="container py-3">
          <div className="text-center mb-5">
            <span className="text-uppercase fw-bold text-primary small tracking-wider">Placement Pipeline</span>
            <h2 className="fw-bold mt-1" style={{ color: 'var(--tm-dark-navy)' }}>
              How TalentMesh Works
            </h2>
            <p className="text-muted mx-auto" style={{ maxWidth: '620px' }}>
              A systematic 6-stage algorithmic workflow ensuring speed, accuracy, and institutional transparency.
            </p>
          </div>

          <div className="row g-4">
            {workflowStages.map((wf) => (
              <div key={wf.step} className="col-md-4 col-sm-6">
                <div className="tm-card p-4 h-100">
                  <div className="d-flex justify-content-between align-items-start mb-3">
                    <span style={{ fontSize: '1.75rem', fontWeight: 900, color: 'var(--tm-primary)', opacity: 0.85 }}>
                      {wf.step}
                    </span>
                    <span className="badge" style={{ backgroundColor: 'rgba(8, 102, 255, 0.08)', color: 'var(--tm-primary)', fontSize: '0.72rem' }}>
                      {wf.tag}
                    </span>
                  </div>
                  <h5 className="fw-bold mb-2" style={{ color: 'var(--tm-dark-navy)' }}>{wf.title}</h5>
                  <p className="text-muted small mb-0">{wf.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── FOOTER ── */}
      <footer className="py-5 text-muted small border-top bg-white" style={{ borderColor: 'var(--tm-border)' }}>
        <div className="container">
          <div className="row g-4 mb-4">
            <div className="col-12 col-md-5">
              <div className="d-flex align-items-center gap-2 mb-2">
                <div
                  style={{
                    width: 30,
                    height: 30,
                    background: 'linear-gradient(135deg, var(--tm-dark-navy) 0%, var(--tm-primary) 100%)',
                    borderRadius: 8,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#fff',
                  }}
                >
                  <BrainCircuit size={16} />
                </div>
                <span style={{ fontSize: '1.2rem', fontWeight: 800, color: 'var(--tm-dark-navy)' }}>
                  Talent<span style={{ color: 'var(--tm-primary)' }}>Mesh</span>
                </span>
              </div>
              <p className="text-secondary mb-2" style={{ maxWidth: '360px', lineHeight: 1.6 }}>
                Unified campus recruitment platform empowering universities, corporate recruiters, and students with explainable AI talent matching and mock interview coaching.
              </p>
              <div className="d-flex align-items-center gap-2 text-muted" style={{ fontSize: '0.75rem' }}>
                <span className="badge bg-success-subtle text-success border border-success-subtle">
                  ✓ Enterprise Placement Suite
                </span>
                <span>Academic Year 2026</span>
              </div>
            </div>

            <div className="col-6 col-md-3">
              <h6 className="fw-bold text-dark mb-3">Portal Workspaces</h6>
              <ul className="list-unstyled space-y-2 mb-0">
                <li className="mb-2"><Link to="/login" className="text-decoration-none text-secondary">Student Portal</Link></li>
                <li className="mb-2"><Link to="/login" className="text-decoration-none text-secondary">Recruiter Workspace</Link></li>
                <li className="mb-2"><Link to="/login" className="text-decoration-none text-secondary">Placement Cell Admin</Link></li>
                <li><Link to="/login" className="text-decoration-none text-secondary">Campus Drives</Link></li>
              </ul>
            </div>

            <div className="col-6 col-md-4">
              <h6 className="fw-bold text-dark mb-3">AI Engine Capabilities</h6>
              <ul className="list-unstyled space-y-2 mb-0">
                <li className="mb-2 text-secondary">✓ Semantic Resume Parser (PDF & DOCX)</li>
                <li className="mb-2 text-secondary">✓ Cosine Vector Skill Gap Analyzer</li>
                <li className="mb-2 text-secondary">✓ AI Career Copilot & Interview Simulation</li>
                <li className="text-secondary">✓ Audit-Proof Fairness Governance</li>
              </ul>
            </div>
          </div>

          <div className="pt-4 border-top d-flex flex-wrap justify-content-between align-items-center" style={{ borderColor: 'var(--tm-border)' }}>
            <div className="text-muted" style={{ fontSize: '0.8rem' }}>
              &copy; {new Date().getFullYear()} TalentMesh Systems. All rights reserved.
            </div>
            <div className="d-flex gap-3 mt-2 mt-sm-0" style={{ fontSize: '0.8rem' }}>
              <Link to="/login" className="text-decoration-none text-secondary">Sign In</Link>
              <Link to="/register" className="text-decoration-none text-secondary">Create Account</Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
