/* ============================================================
   CoordinatorDashboardPage.jsx — TALENTMESH CENTRAL PLACEMENT CELL
   ============================================================
   Dedicated administrator & placement coordinator portal:
   • Corporate Partner Verification & Job Vacancy Approvals
   • Centralized Campus Placement Drive Organizing
   • Institutional Placement Analytics & CSV Export
   • AI Fairness Governance, Attribute Masking & Audit Logs
   ============================================================ */

import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import * as api from "../api.js";
import {
  ShieldCheck,
  LayoutDashboard,
  BrainCircuit,
  FileText,
  Users,
  Calendar,
  CheckCircle2,
  AlertCircle,
  TrendingUp,
  Plus,
  Clock,
  X,
  Menu,
  Bell,
  Home,
  LogOut,
  Building2,
  ExternalLink,
  ChevronRight,
  MapPin,
  Award,
  BarChart3,
  Download,
  FileSpreadsheet,
  Check,
  Briefcase,
} from "lucide-react";

export default function CoordinatorDashboardPage() {
  const navigate = useNavigate();
  const { user, logout } = useAuth();

  // Navigation & UI State
  const [activeTab, setActiveTab] = useState("overview");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [toast, setToast] = useState(null);

  // Coordinator Data State
  const [coordinator, setCoordinator] = useState(() => {
    const profile = user?.profile || {};
    const name = profile.full_name || `${user?.first_name || ""} ${user?.last_name || ""}`.trim();
    return {
      institution: profile.institution || "",
      coordinatorName: name || "Placement Coordinator",
      department: profile.department || "",
      email: user?.email || "",
    };
  });
  const [stats, setStats] = useState(null);
  const [pendingCompanies, setPendingCompanies] = useState([]);
  const [approvedCompanies, setApprovedCompanies] = useState([]);
  const [drives, setDrives] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [jobFilter, setJobFilter] = useState("all");
  const [showDriveModal, setShowDriveModal] = useState(false);

  const [newDriveForm, setNewDriveForm] = useState({
    company: "",
    roles: "",
    date: new Date().toISOString().slice(0, 10),
    mode: "",
    eligibility: "",
  });

  const showToast = (message, type = "info") => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  };

  // ── LOAD COORDINATOR DATA FROM BACKEND ──
  useEffect(() => {
    let isMounted = true;
    async function loadData() {
      try {
        const [coordProf, compRes, drivesRes, statsRes, jobsRes] = await Promise.allSettled([
          api.getCoordinatorProfile(),
          api.listCoordinatorCompanies(),
          api.listPlacementDrives(),
          api.getCoordinatorDashboard(),
          api.listCoordinatorJobs(),
        ]);

        if (coordProf.status === "fulfilled" && coordProf.value && isMounted) {
          const val = coordProf.value;
          setCoordinator((prev) => ({
            ...prev,
            coordinatorName: val.full_name || prev.coordinatorName,
            institution: val.institution || prev.institution,
            department: val.department || prev.department,
          }));
        }

        if (compRes.status === "fulfilled" && compRes.value && isMounted) {
          const comps = Array.isArray(compRes.value) ? compRes.value : (compRes.value?.results || []);
          setPendingCompanies(comps.filter((company) => !company.is_verified).map((company) => ({
            id: company.id,
            companyName: company.company_name,
            website: company.website || "",
            roles: company.industry || "",
          })));
          setApprovedCompanies(comps.filter((company) => company.is_verified).map((company) => ({
            id: company.id,
            companyName: company.company_name,
            website: company.website || "",
            roles: company.industry || "",
          })));
        }

        if (drivesRes.status === "fulfilled" && drivesRes.value && isMounted) {
          const driveData = Array.isArray(drivesRes.value) ? drivesRes.value : (drivesRes.value?.results || []);
          setDrives(driveData.map((drive) => ({
            id: drive.id,
            company: drive.title,
            roles: drive.description,
            date: drive.start_date === drive.end_date
              ? drive.start_date
              : `${drive.start_date} to ${drive.end_date}`,
            mode: drive.venue || "",
            isActive: drive.is_active,
          })));
        }
        if (jobsRes.status === "fulfilled" && jobsRes.value && isMounted) {
          const jobData = Array.isArray(jobsRes.value) ? jobsRes.value : (jobsRes.value?.results || []);
          setJobs(jobData);
        }
        if (statsRes.status === "fulfilled" && isMounted) setStats(statsRes.value);
      } catch (err) {
        console.error("Could not load coordinator dashboard data:", err);
      }
    }
    loadData();
    return () => { isMounted = false; };
  }, [user]);

  // ── HANDLERS ──
  const handleVerifyCompany = async (companyId) => {
    try {
      await api.verifyCompany(companyId, true);
      const verifiedComp = pendingCompanies.find((c) => c.id === companyId);
      if (verifiedComp) {
        setPendingCompanies((companies) => companies.filter((company) => company.id !== companyId));
        setApprovedCompanies((companies) => [verifiedComp, ...companies]);
      }
      showToast("Company verified & authorized for campus recruitment!", "success");
    } catch {
      showToast("Could not verify company. Please try again.", "error");
    }
  };

  const handleCreateDrive = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        title: newDriveForm.company,
        description: [newDriveForm.roles, newDriveForm.eligibility && `Eligibility: ${newDriveForm.eligibility}`]
          .filter(Boolean)
          .join("\n"),
        start_date: newDriveForm.date,
        end_date: newDriveForm.date,
        venue: newDriveForm.mode,
      };
      const createdDrive = await api.createPlacementDrive(payload);
      const newD = {
        id: createdDrive.id,
        company: createdDrive.title,
        roles: createdDrive.description,
        date: createdDrive.start_date,
        mode: createdDrive.venue,
        isActive: createdDrive.is_active,
      };
      setDrives((currentDrives) => [newD, ...currentDrives]);
      setShowDriveModal(false);
      showToast("Campus recruitment drive scheduled successfully!", "success");
    } catch (error) {
      const message = Object.values(error || {}).flat().join(" ");
      showToast(message || "Could not create placement drive.", "error");
    }
  };

  const handleExportCSV = () => {
    const rows = [
      ["Metric", "Count"],
      ["Students", stats?.total_students ?? 0],
      ["Companies", stats?.total_companies ?? 0],
      ["Verified companies", stats?.verified_companies ?? 0],
      ["Jobs", stats?.total_jobs ?? 0],
      ["Published jobs", stats?.published_jobs ?? 0],
      ["Applications", stats?.total_applications ?? 0],
      ["Selected applications", stats?.placements ?? 0],
      ["Placement drives", stats?.total_drives ?? 0],
    ];
    const csvContent = rows.map((row) => row.map((value) => {
      const escaped = String(value).replaceAll('"', '""');
      return `"${escaped}"`;
    }).join(",")).join("\r\n");
    const fileUrl = URL.createObjectURL(new Blob([csvContent], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.setAttribute("href", fileUrl);
    link.setAttribute("download", `TalentMesh_Placement_Report_${new Date().getFullYear()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(fileUrl);
    showToast("Placement CSV report downloaded!", "success");
  };

  const handleApproveJob = async (jobId) => {
    try {
      await api.approveJob(jobId);
      setJobs((prev) => prev.map((j) => (j.id === jobId ? { ...j, status: "published" } : j)));
      showToast("Job approved and published to students!", "success");
    } catch (err) {
      const message = typeof err === "object" ? Object.values(err).flat().join(" ") : "Could not approve job.";
      showToast(message || "Could not approve job.", "error");
    }
  };

  const handleRejectJob = async (jobId) => {
    try {
      await api.rejectJob(jobId, "Placement cell rejected the job posting.");
      setJobs((prev) => prev.map((j) => (j.id === jobId ? { ...j, status: "draft" } : j)));
      showToast("Job returned to draft / unpublished.", "info");
    } catch (err) {
      const message = typeof err === "object" ? Object.values(err).flat().join(" ") : "Could not update job.";
      showToast(message || "Could not update job.", "error");
    }
  };

  const handleSignOut = () => {
    logout();
    navigate("/login?logout=true");
  };

  return (
    <div className="dash-root">
      {/* ── TOAST ── */}
      {toast && (
        <div className="position-fixed top-0 end-0 p-3" style={{ zIndex: 2050 }}>
          <div className="toast show align-items-center text-bg-dark border-0 shadow-lg rounded-3">
            <div className="d-flex">
              <div className="toast-body small fw-medium">{toast.message}</div>
              <button type="button" className="btn-close btn-close-white me-2 m-auto" onClick={() => setToast(null)} />
            </div>
          </div>
        </div>
      )}

      {/* ── SIDEBAR OVERLAY (mobile) ── */}
      {sidebarOpen && (
        <div
          className="position-fixed top-0 start-0 w-100 h-100"
          style={{ background: "rgba(0,0,0,0.45)", zIndex: 999 }}
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* ── SIDEBAR ── */}
      <aside className={`dash-sidebar${sidebarOpen ? " translate-x-0" : ""}`}>
        {/* Brand */}
        <div className="p-4" style={{ borderBottom: "1px solid rgba(255,255,255,0.08)" }}>
          <Link to="/" className="d-flex align-items-center gap-2 text-decoration-none mb-3">
            <div
              className="d-flex align-items-center justify-content-center rounded-3 shadow-sm"
              style={{ width: 36, height: 36, background: "linear-gradient(135deg, #7c3aed, #0866FF)" }}
            >
              <BrainCircuit size={18} color="#fff" />
            </div>
            <span className="fw-bold fs-5 text-white">Talent<span style={{ color: "#a78bfa" }}>Mesh</span></span>
          </Link>
          <div>
            <p className="mb-0 fw-semibold text-white text-truncate" style={{ fontSize: "0.88rem" }}>
              {coordinator.coordinatorName || "Placement Cell"}
            </p>
            <span className="badge rounded-pill tm-badge-coordinator mt-1">
              Placement Cell Admin
            </span>
          </div>
        </div>

        {/* Nav Items */}
        <nav className="flex-grow-1 py-3 px-2">
          <p className="px-3 mb-2 text-uppercase fw-bold" style={{ fontSize: "0.68rem", color: "#94a3b8", letterSpacing: "0.08em" }}>
            Placement Cell
          </p>

          <button
            onClick={() => { setActiveTab("overview"); setSidebarOpen(false); }}
            className={`nav-item${activeTab === "overview" ? " coordinator-active" : ""} d-flex align-items-center gap-2`}
          >
            <LayoutDashboard size={17} />
            <span className="flex-grow-1 text-start">Overview</span>
          </button>

          <button
            onClick={() => { setActiveTab("approvals"); setSidebarOpen(false); }}
            className={`nav-item${activeTab === "approvals" ? " coordinator-active" : ""} d-flex align-items-center gap-2`}
          >
            <CheckCircle2 size={17} />
            <span className="flex-grow-1 text-start">Company Approvals</span>
            {pendingCompanies.length > 0 && (
              <span className="badge rounded-pill bg-warning text-dark" style={{ fontSize: "0.72rem" }}>
                {pendingCompanies.length}
              </span>
            )}
          </button>

          <button
            onClick={() => { setActiveTab("jobs"); setSidebarOpen(false); }}
            className={`nav-item${activeTab === "jobs" ? " coordinator-active" : ""} d-flex align-items-center gap-2`}
          >
            <Briefcase size={17} />
            <span className="flex-grow-1 text-start">Job Vacancies</span>
            {jobs.filter((j) => j.status === "pending").length > 0 ? (
              <span className="badge rounded-pill bg-warning text-dark" style={{ fontSize: "0.72rem" }}>
                {jobs.filter((j) => j.status === "pending").length}
              </span>
            ) : jobs.length > 0 ? (
              <span className="badge rounded-pill" style={{ background: "rgba(255,255,255,0.15)", fontSize: "0.72rem" }}>
                {jobs.length}
              </span>
            ) : null}
          </button>

          <button
            onClick={() => { setActiveTab("drives"); setSidebarOpen(false); }}
            className={`nav-item${activeTab === "drives" ? " coordinator-active" : ""} d-flex align-items-center gap-2`}
          >
            <Calendar size={17} />
            <span className="flex-grow-1 text-start">Placement Drives</span>
            {drives.length > 0 && (
              <span className="badge rounded-pill" style={{ background: "rgba(255,255,255,0.15)", fontSize: "0.72rem" }}>
                {drives.length}
              </span>
            )}
          </button>

          <button
            onClick={() => { setActiveTab("analytics"); setSidebarOpen(false); }}
            className={`nav-item${activeTab === "analytics" ? " coordinator-active" : ""} d-flex align-items-center gap-2`}
          >
            <BarChart3 size={17} />
            <span className="flex-grow-1 text-start">Placement Analytics</span>
          </button>

          <button
            onClick={() => { setActiveTab("fairness"); setSidebarOpen(false); }}
            className={`nav-item${activeTab === "fairness" ? " coordinator-active" : ""} d-flex align-items-center gap-2`}
          >
            <ShieldCheck size={17} />
            <span className="flex-grow-1 text-start">AI Fairness Governance</span>
          </button>
        </nav>

        {/* Footer */}
        <div className="p-3" style={{ borderTop: "1px solid rgba(255,255,255,0.08)" }}>
          <div className="d-flex align-items-center gap-2 mb-2 px-2" style={{ fontSize: "0.78rem", color: "#a78bfa" }}>
            <span className="rounded-circle" style={{ width: 8, height: 8, background: "#a78bfa", display: "inline-block" }} />
            Bias Governance Active
          </div>
          <button
            onClick={handleSignOut}
            className="nav-item text-danger d-flex align-items-center gap-2 w-100"
            style={{ color: "#f87171 !important" }}
          >
            <LogOut size={16} /> Sign Out
          </button>
        </div>
      </aside>

      {/* ── MAIN CONTENT ── */}
      <div className="dash-content">
        {/* Topbar */}
        <div className="dash-topbar d-flex align-items-center justify-content-between">
          <div className="d-flex align-items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="btn btn-light d-lg-none border-0 p-1"
              aria-label="Toggle sidebar"
            >
              <Menu size={20} />
            </button>
            <div>
              <h1 className="mb-0 fw-bold" style={{ fontSize: "1.1rem", color: "#102A56" }}>
                {activeTab === "overview" && "Cell Overview & Metrics"}
                {activeTab === "approvals" && "Corporate Partner Accreditation"}
                {activeTab === "jobs" && "Job Vacancies & Approvals"}
                {activeTab === "drives" && "Campus Placement Drives"}
                {activeTab === "analytics" && "Institutional Placement Analytics"}
                {activeTab === "fairness" && "AI Matching Governance"}
              </h1>
              <p className="mb-0 text-secondary" style={{ fontSize: "0.78rem" }}>
                {coordinator.institution || "Central Placement Cell"}
              </p>
            </div>
          </div>

          <div className="d-flex align-items-center gap-2">
            <Link to="/" className="btn btn-light btn-sm d-none d-sm-inline-flex align-items-center gap-1 border">
              <Home size={14} /> Home
            </Link>
            <button
              onClick={() => setShowDriveModal(true)}
              className="btn btn-primary btn-sm d-flex align-items-center gap-1.5 shadow-sm"
              style={{ background: "linear-gradient(135deg, #7c3aed, #0866FF)", border: "none" }}
            >
              <Plus size={14} /> Organize Drive
            </button>

            {/* Notifications Dropdown */}
            <div className="position-relative">
              <button
                onClick={() => setNotifOpen(!notifOpen)}
                className="btn btn-light btn-sm border position-relative"
                title="Notifications"
              >
                <Bell size={16} />
                <span className="position-absolute top-0 start-100 translate-middle p-1 bg-danger border border-light rounded-circle" />
              </button>
              {notifOpen && (
                <div className="tm-notif-menu">
                  <div className="d-flex justify-content-between align-items-center mb-2 pb-2 border-bottom">
                    <span className="fw-bold small text-dark">Live Updates</span>
                    <span className="badge bg-primary-subtle text-primary">New</span>
                  </div>
                  <div className="d-flex flex-column gap-2 text-secondary small">
                    <div className="p-2 rounded bg-light">
                      <strong>Accreditations:</strong> {pendingCompanies.length} company requests pending review.
                    </div>
                    <div className="p-2 rounded bg-light">
                      <strong>Job Vacancies:</strong> {jobs.filter((j) => j.status === "pending").length} awaiting approval.
                    </div>
                    <div className="p-2 rounded bg-light">
                      <strong>Placements:</strong> {stats?.placements ?? 0} students selected.
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Profile Info */}
            <div className="d-flex align-items-center gap-2 ms-1 ps-2 border-start">
              <div
                className="rounded-circle d-flex align-items-center justify-content-center fw-bold text-white shadow-sm"
                style={{ width: "32px", height: "32px", background: "linear-gradient(135deg, #7c3aed, #0866FF)", fontSize: "0.85rem" }}
              >
                {coordinator.coordinatorName?.charAt(0)?.toUpperCase() || "C"}
              </div>
              <div className="d-none d-md-block text-start" style={{ lineHeight: "1.2" }}>
                <span className="fw-semibold small text-dark d-block">
                  {coordinator.coordinatorName || "Placement Cell"}
                </span>
                <span className="text-secondary" style={{ fontSize: "0.72rem" }}>
                  {coordinator.department || "Admin"}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Content Area */}
        <main className="p-3 p-md-4 p-xl-5 flex-grow-1">
          {/* Coordinator Hero */}
          <div className="tm-dash-hero d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-3 mb-4">
            <div>
              <div className="d-flex align-items-center gap-2 mb-1">
                <span className="badge text-white small" style={{ backgroundColor: "#6d28d9" }}>Central Placement Cell</span>
                <span className="text-secondary small">{coordinator.institution || "Placement team"}</span>
              </div>
              <h1 className="h3 fw-bold text-dark mb-1">
                Campus Recruitment Management & Governance
              </h1>
              <p className="text-secondary small mb-0">
                Coordinated by <strong>{coordinator.coordinatorName}</strong>{coordinator.department ? ` · ${coordinator.department}` : ""}
              </p>
            </div>
            <div className="d-flex gap-2">
              <button
                onClick={() => setShowDriveModal(true)}
                className="btn btn-sm btn-primary d-flex align-items-center gap-1.5 shadow-sm"
                style={{ background: "linear-gradient(135deg, #7c3aed, #0866FF)", border: "none" }}
              >
                <Plus size={15} />
                <span>Organize Campus Drive</span>
              </button>
            </div>
          </div>

          {/* ════════════════════════════════════════
              TAB: OVERVIEW
              ════════════════════════════════════════ */}
          {activeTab === "overview" && (
            <div className="tm-dash-fade-in d-flex flex-column gap-4">
              {/* Metric KPI Cards */}
              <div className="row g-3">
                <div className="col-12 col-sm-6 col-lg-3">
                  <div className="tm-metric-card">
                    <div className="d-flex justify-content-between align-items-start">
                      <div>
                        <span className="text-secondary small fw-medium">Registered Students</span>
                        <h3 className="h2 fw-bold text-dark mb-0 mt-1">{stats?.total_students ?? 0}</h3>
                      </div>
                      <div className="tm-metric-icon bg-success-subtle text-success">
                        <TrendingUp size={22} />
                      </div>
                    </div>
                    <div className="mt-3 pt-2 border-top border-light d-flex align-items-center justify-content-between text-secondary small">
                      <span>Selected applications</span>
                      <span className="text-success fw-medium">{stats?.placements ?? 0}</span>
                    </div>
                  </div>
                </div>

                <div className="col-12 col-sm-6 col-lg-3">
                  <div className="tm-metric-card">
                    <div className="d-flex justify-content-between align-items-start">
                      <div>
                        <span className="text-secondary small fw-medium">Verified Companies</span>
                        <h3 className="h2 fw-bold text-dark mb-0 mt-1">{stats?.verified_companies ?? 0}</h3>
                      </div>
                      <div className="tm-metric-icon bg-primary-subtle text-primary">
                        <Award size={22} />
                      </div>
                    </div>
                    <div className="mt-3 pt-2 border-top border-light d-flex align-items-center justify-content-between text-secondary small">
                      <span>Registered companies</span>
                      <span className="text-primary fw-medium">{stats?.total_companies ?? 0} total</span>
                    </div>
                  </div>
                </div>

                <div className="col-12 col-sm-6 col-lg-3">
                  <div className="tm-metric-card">
                    <div className="d-flex justify-content-between align-items-start">
                      <div>
                        <span className="text-secondary small fw-medium">Published Jobs</span>
                        <h3 className="h2 fw-bold text-dark mb-0 mt-1">{stats?.published_jobs ?? 0}</h3>
                      </div>
                      <div className="tm-metric-icon bg-info-subtle text-info">
                        <BarChart3 size={22} />
                      </div>
                    </div>
                    <div className="mt-3 pt-2 border-top border-light d-flex align-items-center justify-content-between text-secondary small">
                      <span>Total jobs</span>
                      <span className="text-info fw-medium">{stats?.total_jobs ?? 0}</span>
                    </div>
                  </div>
                </div>

                <div className="col-12 col-sm-6 col-lg-3">
                  <div className="tm-metric-card">
                    <div className="d-flex justify-content-between align-items-start">
                      <div>
                        <span className="text-secondary small fw-medium">Live Drives</span>
                        <h3 className="h2 fw-bold text-dark mb-0 mt-1">{drives.length}</h3>
                      </div>
                      <div className="tm-metric-icon bg-warning-subtle text-warning">
                        <Calendar size={22} />
                      </div>
                    </div>
                    <div className="mt-3 pt-2 border-top border-light d-flex align-items-center justify-content-between text-secondary small">
                      <span>All drives</span>
                      <span className="text-warning fw-medium">{stats?.total_drives ?? 0} scheduled</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Pending Approvals Quick Snippet */}
              <div className="tm-card p-4">
                <div className="d-flex justify-content-between align-items-center mb-3">
                  <div>
                    <h2 className="h5 fw-bold text-dark mb-0">Pending Company Accreditations ({pendingCompanies.length})</h2>
                    <span className="text-secondary small">Corporate recruiters awaiting cell verification before publishing drives</span>
                  </div>
                  <button onClick={() => setActiveTab("approvals")} className="btn btn-sm btn-link text-primary text-decoration-none">
                    View All Approvals
                  </button>
                </div>

                {pendingCompanies.length === 0 ? (
                  <div className="p-3 bg-light rounded-3 text-secondary small text-center">
                    No pending company approvals.
                  </div>
                ) : (
                  <div className="d-flex flex-column gap-2">
                    {pendingCompanies.map((comp) => (
                      <div key={comp.id} className="p-3 border rounded-3 bg-white d-flex justify-content-between align-items-center">
                        <div>
                          <span className="fw-bold text-dark d-block">{comp.companyName}</span>
                              <span className="text-secondary small">{comp.roles || "Company profile"}</span>
                        </div>
                        <button
                          onClick={() => handleVerifyCompany(comp.id)}
                          className="btn btn-sm btn-primary"
                        >
                          Verify & Authorize
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Job Vacancies Quick Snippet */}
              <div className="tm-card p-4">
                <div className="d-flex justify-content-between align-items-center mb-3">
                  <div>
                    <h2 className="h5 fw-bold text-dark mb-0">Job Vacancy Approvals ({jobs.length})</h2>
                    <span className="text-secondary small">Corporate job postings published to campus students or awaiting review</span>
                  </div>
                  <button onClick={() => setActiveTab("jobs")} className="btn btn-sm btn-link text-primary text-decoration-none">
                    View All Jobs
                  </button>
                </div>

                {jobs.length === 0 ? (
                  <div className="p-3 bg-light rounded-3 text-secondary small text-center">
                    No job postings recorded yet.
                  </div>
                ) : (
                  <div className="d-flex flex-column gap-2">
                    {jobs.slice(0, 4).map((j) => (
                      <div key={j.id} className="p-3 border rounded-3 bg-white d-flex justify-content-between align-items-center">
                        <div>
                          <div className="d-flex align-items-center gap-2">
                            <span className="fw-bold text-dark">{j.title}</span>
                            <span className={`badge ${j.status === 'published' ? 'bg-success-subtle text-success' : j.status === 'pending' ? 'bg-warning-subtle text-warning-emphasis' : 'bg-secondary-subtle text-secondary'} small`}>
                              {j.status === 'published' ? 'Published' : j.status === 'pending' ? 'Pending Approval' : 'Draft'}
                            </span>
                          </div>
                          <span className="text-secondary small">{j.company_name} · {j.location || 'Campus / Remote'}</span>
                        </div>
                        <div className="d-flex gap-2">
                          {j.status !== 'published' ? (
                            <button
                              onClick={() => handleApproveJob(j.id)}
                              className="btn btn-sm btn-outline-success"
                            >
                              Approve & Publish
                            </button>
                          ) : (
                            <span className="badge bg-success-subtle text-success border border-success-subtle">
                              Live for Students
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ════════════════════════════════════════
              TAB: APPROVALS
              ════════════════════════════════════════ */}
          {activeTab === "approvals" && (
            <div className="tm-dash-fade-in d-flex flex-column gap-4">
              <div>
                <h1 className="h4 fw-bold text-dark mb-1">Company Accreditation & Verification</h1>
                <p className="text-secondary small mb-0">
                  Verify corporate partner credentials before they are authorized to post campus vacancies and conduct drives.
                </p>
              </div>

              <div className="row g-4">
                {/* Pending */}
                <div className="col-12 col-lg-6">
                  <div className="tm-card p-4 h-100">
                    <h2 className="h5 fw-bold text-dark mb-3">
                      Pending Verifications ({pendingCompanies.length})
                    </h2>
                    {pendingCompanies.length === 0 ? (
                      <p className="text-secondary small mb-0">No pending requests at this time.</p>
                    ) : (
                      <div className="d-flex flex-column gap-3">
                        {pendingCompanies.map((c) => (
                          <div key={c.id} className="p-3 border rounded-3 bg-light d-flex justify-content-between align-items-center">
                            <div>
                              <span className="fw-bold text-dark d-block">{c.companyName}</span>
                              <span className="text-secondary small">{c.website}</span>
                            </div>
                            <button
                              onClick={() => handleVerifyCompany(c.id)}
                              className="btn btn-sm btn-primary"
                            >
                              Verify Company
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Approved */}
                <div className="col-12 col-lg-6">
                  <div className="tm-card p-4 h-100">
                    <h2 className="h5 fw-bold text-dark mb-3">
                      Accredited Partners ({approvedCompanies.length})
                    </h2>
                    <div className="d-flex flex-column gap-3">
                      {approvedCompanies.map((c) => (
                        <div key={c.id} className="p-3 border rounded-3 bg-white d-flex justify-content-between align-items-center">
                          <div>
                            <span className="fw-bold text-dark d-block">{c.companyName}</span>
                            <span className="text-secondary small">{c.roles}</span>
                          </div>
                          <span className="badge bg-success-subtle text-success border border-success-subtle">
                            Verified Partner
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ════════════════════════════════════════
              TAB: JOBS
              ════════════════════════════════════════ */}
          {activeTab === "jobs" && (
            <div className="tm-dash-fade-in d-flex flex-column gap-4">
              <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-3">
                <div>
                  <h1 className="h4 fw-bold text-dark mb-1">Campus Job Vacancies & Approvals</h1>
                  <p className="text-secondary small mb-0">
                    Review, approve, and authorize job vacancies posted by corporate recruiters to ensure campus eligibility.
                  </p>
                </div>
                <div className="d-flex gap-2">
                  <button
                    onClick={() => setJobFilter("all")}
                    className={`btn btn-sm ${jobFilter === "all" ? "btn-primary" : "btn-outline-secondary"}`}
                  >
                    All ({jobs.length})
                  </button>
                  <button
                    onClick={() => setJobFilter("pending")}
                    className={`btn btn-sm ${jobFilter === "pending" ? "btn-warning" : "btn-outline-secondary"}`}
                  >
                    Pending ({jobs.filter((j) => j.status === "pending").length})
                  </button>
                  <button
                    onClick={() => setJobFilter("published")}
                    className={`btn btn-sm ${jobFilter === "published" ? "btn-success" : "btn-outline-secondary"}`}
                  >
                    Published ({jobs.filter((j) => j.status === "published").length})
                  </button>
                </div>
              </div>

              {jobs
                .filter((j) => {
                  if (jobFilter === "pending") return j.status === "pending";
                  if (jobFilter === "published") return j.status === "published";
                  return true;
                })
                .length === 0 ? (
                <div className="tm-card p-5 text-center text-secondary">
                  <Briefcase size={36} className="mx-auto mb-2 text-muted opacity-50" />
                  <p className="mb-0">No job vacancies found for the selected filter.</p>
                </div>
              ) : (
                <div className="d-flex flex-column gap-3">
                  {jobs
                    .filter((j) => {
                      if (jobFilter === "pending") return j.status === "pending";
                      if (jobFilter === "published") return j.status === "published";
                      return true;
                    })
                    .map((j) => (
                      <div key={j.id} className="tm-card p-4">
                        <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-start gap-3">
                          <div className="flex-grow-1">
                            <div className="d-flex flex-wrap align-items-center gap-2 mb-1">
                              <h2 className="h5 fw-bold text-dark mb-0">{j.title}</h2>
                              <span
                                className={`badge ${
                                  j.status === "published"
                                    ? "bg-success-subtle text-success border border-success-subtle"
                                    : j.status === "pending"
                                    ? "bg-warning-subtle text-warning-emphasis border border-warning-subtle"
                                    : "bg-secondary-subtle text-secondary border"
                                } small`}
                              >
                                {j.status === "published"
                                  ? "Published (Visible to Students)"
                                  : j.status === "pending"
                                  ? "Pending Cell Approval"
                                  : "Draft / Inactive"}
                              </span>
                            </div>

                            <div className="text-secondary small mb-2">
                              <strong className="text-dark">{j.company_name}</strong>
                              {j.location && ` · ${j.location}`}
                              {j.employment_type && ` · ${j.employment_type}`}
                              {j.salary && ` · ₹${j.salary}`}
                            </div>

                            <p className="text-secondary small mb-2" style={{ maxHeight: "60px", overflow: "hidden" }}>
                              {j.description}
                            </p>

                            <div className="d-flex flex-wrap gap-2 align-items-center mt-2">
                              {j.minimum_cgpa && (
                                <span className="badge bg-light text-secondary border small">
                                  Min CGPA: <strong>{j.minimum_cgpa}</strong>
                                </span>
                              )}
                              {j.eligible_courses && (
                                <span className="badge bg-light text-secondary border small">
                                  Courses: {j.eligible_courses}
                                </span>
                              )}
                              {j.required_skills &&
                                j.required_skills.map((s) => (
                                  <span key={s.id || s.name} className="badge bg-primary-subtle text-primary border border-primary-subtle small">
                                    {s.name}
                                  </span>
                                ))}
                            </div>
                          </div>

                          <div className="d-flex flex-column flex-sm-row gap-2 align-self-start flex-shrink-0">
                            {j.status !== "published" ? (
                              <button
                                onClick={() => handleApproveJob(j.id)}
                                className="btn btn-sm btn-success d-flex align-items-center gap-1 shadow-sm"
                              >
                                <Check size={15} />
                                <span>Approve & Publish</span>
                              </button>
                            ) : (
                              <button
                                onClick={() => handleRejectJob(j.id)}
                                className="btn btn-sm btn-outline-danger d-flex align-items-center gap-1"
                              >
                                <X size={15} />
                                <span>Unpublish to Draft</span>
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

          {/* ════════════════════════════════════════
              TAB: DRIVES
              ════════════════════════════════════════ */}
          {activeTab === "drives" && (
            <div className="tm-dash-fade-in d-flex flex-column gap-4">
              <div className="d-flex justify-content-between align-items-center">
                <div>
                  <h1 className="h4 fw-bold text-dark mb-1">Campus Placement Drives</h1>
                  <p className="text-secondary small mb-0">
                    Organize, schedule, and announce on-campus recruitment events for student batches.
                  </p>
                </div>
                <button
                  onClick={() => setShowDriveModal(true)}
                  className="btn btn-sm btn-primary d-flex align-items-center gap-1.5"
                >
                  <Plus size={15} />
                  <span>Organize Drive</span>
                </button>
              </div>

              <div className="row g-4">
                {drives.map((d) => (
                  <div key={d.id} className="col-12 col-md-6 col-lg-4">
                    <div className="tm-card hover-lift p-4 h-100 d-flex flex-column justify-content-between">
                      <div>
                        <div className="d-flex justify-content-between align-items-start mb-2">
                          <span className="badge bg-primary-subtle text-primary border border-primary-subtle small">
                            Campus Drive
                          </span>
                          <span className="badge bg-light text-secondary border small">{d.mode}</span>
                        </div>
                        <h2 className="h5 fw-bold text-dark mb-1">{d.company}</h2>
                        <span className="text-secondary small fw-medium d-block mb-3">{d.roles}</span>

                        <div className="p-2.5 bg-light rounded-3 text-secondary small d-flex flex-column gap-1.5 mb-3">
                          <div className="d-flex align-items-center gap-2">
                            <Calendar size={13} className="text-primary" />
                            <span>Date: <strong>{d.date}</strong></span>
                          </div>
                          <div className="d-flex align-items-center gap-2">
                            <Award size={13} className="text-warning" />
                            <span>{d.eligibility}</span>
                          </div>
                        </div>
                      </div>

                      <span className="text-success small fw-semibold">
                        Drive Active & Visible to Students
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ════════════════════════════════════════
              TAB: ANALYTICS
              ════════════════════════════════════════ */}
          {activeTab === "analytics" && (
            <div className="tm-dash-fade-in d-flex flex-column gap-4">
              <div className="d-flex justify-content-between align-items-center">
                <div>
                  <h1 className="h4 fw-bold text-dark mb-1">Institutional Placement Analytics</h1>
                  <p className="text-secondary small mb-0">
                    Department-wise placement statistics, package distributions, and institutional reporting.
                  </p>
                </div>
                <button onClick={handleExportCSV} className="btn btn-sm btn-outline-primary d-flex align-items-center gap-1.5">
                  <Download size={15} />
                  <span>Export CSV Report</span>
                </button>
              </div>

              <div className="tm-card p-4">
                <h2 className="h5 fw-bold text-dark mb-3">Placement Overview</h2>
                <div className="table-responsive">
                  <table className="table table-hover align-middle mb-0">
                    <thead className="table-light text-secondary small text-uppercase">
                      <tr>
                        <th className="py-3 px-3">Measure</th>
                        <th className="py-3">Count</th>
                      </tr>
                    </thead>
                    <tbody>
                      {[
                        ["Students", stats?.total_students],
                        ["Companies", stats?.total_companies],
                        ["Verified companies", stats?.verified_companies],
                        ["Pending companies", stats?.pending_companies],
                        ["Jobs", stats?.total_jobs],
                        ["Published jobs", stats?.published_jobs],
                        ["Applications", stats?.total_applications],
                        ["Selected applications", stats?.placements],
                        ["Placement drives", stats?.total_drives],
                      ].map(([label, count]) => (
                        <tr key={label}>
                          <td className="py-3 px-3 fw-bold text-dark">{label}</td>
                          <td className="py-3">{count ?? 0}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ════════════════════════════════════════
              TAB: FAIRNESS & BIAS GOVERNANCE
              ════════════════════════════════════════ */}
          {activeTab === "fairness" && (
            <div className="tm-dash-fade-in d-flex flex-column gap-4">
              <div>
                <h1 className="h4 fw-bold text-dark mb-1">Matching Review & Governance</h1>
                <p className="text-secondary small mb-0">
                  Matching results are advisory. Review candidate profiles and make recruitment decisions through the application workflow.
                </p>
              </div>

              <div className="row g-4">
                <div className="col-12 col-lg-6">
                  <div className="tm-card p-4 h-100">
                    <h2 className="h5 fw-bold text-dark mb-3">How matching works</h2>
                    <div className="d-flex flex-column gap-3">
                      <div className="p-3 bg-light rounded-3 border d-flex gap-3 align-items-start">
                        <CheckCircle2 size={20} className="text-success flex-shrink-0 mt-0.5" />
                        <div>
                          <strong className="text-dark d-block">Profile-based comparison</strong>
                          The current local matcher compares listed skills, course eligibility, and CGPA requirements.
                        </div>
                      </div>
                      <div className="p-3 bg-light rounded-3 border d-flex gap-3 align-items-start">
                        <CheckCircle2 size={20} className="text-success flex-shrink-0 mt-0.5" />
                        <div>
                          <strong className="text-dark d-block">Explainable results</strong>
                          Results include matched skills, missing skills, and a short explanation of the score.
                        </div>
                      </div>
                      <div className="p-3 bg-light rounded-3 border d-flex gap-3 align-items-start">
                        <CheckCircle2 size={20} className="text-success flex-shrink-0 mt-0.5" />
                        <div>
                          <strong className="text-dark d-block">Human decisions</strong>
                          The matcher does not accept, reject, or shortlist candidates. Recruiters manage application statuses.
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="col-12 col-lg-6">
                  <div className="tm-card p-4 h-100">
                    <h2 className="h5 fw-bold text-dark mb-3">Available audit data</h2>
                    <div className="d-flex flex-column gap-3">
                      <div className="p-3 border rounded-3 bg-white d-flex justify-content-between align-items-center">
                        <span className="text-secondary small fw-medium">Demographic fairness metrics</span>
                        <span className="badge bg-secondary-subtle text-secondary fs-6 fw-bold">Not collected</span>
                      </div>
                      <div className="p-3 border rounded-3 bg-white d-flex justify-content-between align-items-center">
                        <span className="text-secondary small fw-medium">Matching method</span>
                        <span className="text-dark fw-bold small">Weighted profile rules</span>
                      </div>
                      <div className="p-3 border rounded-3 bg-white d-flex justify-content-between align-items-center">
                        <span className="text-secondary small fw-medium">Selected applications</span>
                        <span className="badge bg-primary-subtle text-primary fs-6 fw-bold">{stats?.placements ?? 0}</span>
                      </div>
                      <div className="p-3 border rounded-3 bg-white d-flex justify-content-between align-items-center">
                        <span className="text-secondary small fw-medium">Automatic candidate rejection</span>
                        <span className="badge bg-success-subtle text-success fs-6 fw-bold">Disabled</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* ════════════════════════════════════════
          MODAL: ORGANIZE CAMPUS DRIVE
          ════════════════════════════════════════ */}
      {showDriveModal && (
        <div className="tm-modal-backdrop">
          <div className="modal-dialog modal-dialog-centered" style={{ maxWidth: "540px", width: "100%" }}>
            <div className="modal-content shadow-lg border-0 rounded-4">
              <div className="modal-header">
                <h5 className="modal-title fw-bold">Organize Campus Placement Drive</h5>
                <button className="btn-close" onClick={() => setShowDriveModal(false)} />
              </div>
              <form onSubmit={handleCreateDrive}>
                <div className="modal-body">
                  <div className="row g-3">
                    <div className="col-12">
                      <label className="form-label small fw-semibold">Company / Partner Name</label>
                      <input
                        type="text"
                        required
                        className="form-control"
                        placeholder="e.g. Apex Global Tech"
                        value={newDriveForm.company}
                        onChange={(e) => setNewDriveForm({ ...newDriveForm, company: e.target.value })}
                      />
                    </div>
                    <div className="col-12">
                      <label className="form-label small fw-semibold">Recruitment Roles</label>
                      <input
                        type="text"
                        required
                        className="form-control"
                        placeholder="e.g. Associate Software Engineer, Cloud Trainee"
                        value={newDriveForm.roles}
                        onChange={(e) => setNewDriveForm({ ...newDriveForm, roles: e.target.value })}
                      />
                    </div>
                    <div className="col-12 col-md-6">
                      <label className="form-label small fw-semibold">Drive Date</label>
                      <input
                        type="date"
                        className="form-control"
                        min={new Date().toISOString().slice(0, 10)}
                        value={newDriveForm.date}
                        onChange={(e) => setNewDriveForm({ ...newDriveForm, date: e.target.value })}
                      />
                    </div>
                    <div className="col-12 col-md-6">
                      <label className="form-label small fw-semibold">Venue / Mode</label>
                      <input
                        type="text"
                        className="form-control"
                        placeholder="Main Auditorium & Labs"
                        value={newDriveForm.mode}
                        onChange={(e) => setNewDriveForm({ ...newDriveForm, mode: e.target.value })}
                      />
                    </div>
                    <div className="col-12">
                      <label className="form-label small fw-semibold">Eligibility Criteria</label>
                      <input
                        type="text"
                        className="form-control"
                        placeholder="B.Tech CSE/IT · Min CGPA: 7.0"
                        value={newDriveForm.eligibility}
                        onChange={(e) => setNewDriveForm({ ...newDriveForm, eligibility: e.target.value })}
                      />
                    </div>
                  </div>
                </div>
                <div className="modal-footer">
                  <button type="button" className="btn btn-secondary" onClick={() => setShowDriveModal(false)}>
                    Cancel
                  </button>
                  <button type="submit" className="btn btn-primary">
                    Announce Campus Drive
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

