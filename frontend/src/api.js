/* ─────────────────────────────────────────────────────
   TalentMesh API Service Layer
   All HTTP calls to Django REST backend via Vite proxy
───────────────────────────────────────────────────── */

const API_ROOT = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');
const BASE = API_ROOT ? `${API_ROOT}/api` : '/api';

// Token helpers
export const getAccessToken  = () => localStorage.getItem('tm_access');
export const saveTokens = ({ access }) => {
  localStorage.setItem('tm_access', access);
};
export const clearTokens = () => {
  localStorage.removeItem('tm_access');
  localStorage.removeItem('tm_user');
};
export const saveUser  = (u) => localStorage.setItem('tm_user', JSON.stringify(u));
export const getUser   = () => { try { return JSON.parse(localStorage.getItem('tm_user')); } catch { return null; } };

// Core request
async function request(method, path, body = null, auth = true) {
  const headers = { 'Content-Type': 'application/json' };
  if (auth) {
    const token = getAccessToken();
    if (token) headers['Authorization'] = `Bearer ${token}`;
  }
  const opts = { method, headers };
  if (body) opts.body = JSON.stringify(body);
  let res = await fetch(`${BASE}${path}`, { ...opts, credentials: 'include' });

  // Auto-refresh on 401
  if (res.status === 401 && auth) {
    const ok = await _refreshToken();
    if (ok) {
      headers['Authorization'] = `Bearer ${getAccessToken()}`;
      res = await fetch(`${BASE}${path}`, { ...opts, headers, credentials: 'include' });
    } else {
      clearTokens();
      window.location.href = '/login';
      return;
    }
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw data;
  return data;
}

async function _refreshToken() {
  try {
    const res = await fetch(`${BASE}/auth/token/refresh/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({}),
    });
    if (!res.ok) return false;
    const data = await res.json();
    saveTokens({ access: data.access });
    return true;
  } catch { return false; }
}

// ── AUTH ──────────────────────────────────────────────
export const register    = (d) => request('POST', '/auth/register/', d, false);
export const login       = (email, password) => request('POST', '/auth/login/', { email, password }, false);
export const logout      = () => request('POST', '/auth/logout/');
export const getCurrentUser = () => request('GET', '/auth/me/');

// ── SKILLS ────────────────────────────────────────────
export const listSkills  = (search = '') => request('GET', `/skills/${search ? '?search=' + search : ''}`, null, false);
export const createSkill = (data) => request('POST', '/skills/', data);

// ── JOBS ──────────────────────────────────────────────
export const listJobs    = (params = {}) => request('GET', `/jobs/?${new URLSearchParams(params)}`, null, false);
export const getJob      = (id) => request('GET', `/jobs/${id}/`, null, false);
export const createJob   = (data) => request('POST', '/jobs/', data);
export const updateJob   = (id, data) => request('PUT', `/jobs/${id}/`, data);
export const deleteJob   = (id) => request('DELETE', `/jobs/${id}/`);
export const submitJobForApproval = (id) => request('POST', `/jobs/${id}/submit-for-approval/`);
export const publishJob  = (id) => request('POST', `/jobs/${id}/publish/`);

// ── STUDENT ───────────────────────────────────────────
export const getStudentProfile    = () => request('GET', '/student/profile/');
export const updateStudentProfile = (data) => request('PUT', '/student/profile/', data);
export const uploadResume = (file) => {
  const token = getAccessToken();
  const fd = new FormData();
  fd.append('resume', file);
  return fetch(`${BASE}/student/profile/upload-resume/`, {
    method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: fd,
  }).then(r => r.json());
};
export const listStudentSkills    = () => request('GET', '/student/skills/');
export const addStudentSkill      = (skill_id, level = 'beginner') => request('POST', '/student/skills/', { skill_id, level });
export const deleteStudentSkill   = (id) => request('DELETE', `/student/skills/${id}/`);
export const listStudentProjects  = () => request('GET', '/student/projects/');
export const addStudentProject    = (data) => request('POST', '/student/projects/', data);
export const updateStudentProject = (id, data) => request('PUT', `/student/projects/${id}/`, data);
export const deleteStudentProject = (id) => request('DELETE', `/student/projects/${id}/`);
export const listStudentApplications = () => request('GET', '/student/applications/');
export const applyToJob           = (job_id, cover_note = '') => request('POST', '/student/applications/', { job_id, cover_note });
export const applyForJob          = applyToJob;  // alias
export const getStudentMatchResults = () => request('GET', '/student/match-results/');
export const runMatching          = () => request('POST', '/student/run-matching/');
export const studentRunMatching   = runMatching; // alias
export const runMatchingForJob    = (jobId) => request('POST', `/student/run-matching/${jobId}/`);
export const listLearningPlans    = () => request('GET', '/student/learning-plans/');
export const generateLearningPlan = (job_id) => request('POST', '/student/generate-learning-plan/', { job_id });
export const updateLearningPlanProgress = (id, progress) => request('PATCH', `/student/learning-plans/${id}/`, { progress });
export const deleteLearningPlan   = (id) => request('DELETE', `/student/learning-plans/${id}/`);
export const listStudentPlacementDrives = () => request('GET', '/student/placement-drives/');
export const sendCareerCopilotMessage   = (message, history = [], target_job_id = null, extra_params = {}) => request('POST', '/student/career-copilot/', { message, history, target_job_id, ...extra_params });
export const listStudentNotifications   = () => request('GET', '/student/notifications/');
export const markNotificationRead = (id) => request('POST', `/student/notifications/${id}/mark-read/`);
export const markAllNotificationsRead   = () => request('POST', '/notifications/mark-all-read/');
export const getStudentDashboard  = () => request('GET', '/student/dashboard/');

// ── RECRUITER ─────────────────────────────────────────
export const getRecruiterProfile    = () => request('GET', '/recruiter/profile/');
export const updateRecruiterProfile = (data) => request('PUT', '/recruiter/profile/', data);
export const listRecruiterJobs      = (params = {}) => request('GET', `/recruiter/jobs/?${new URLSearchParams(params)}`);
export const getJobApplications     = (jobId, params = {}) => request('GET', `/recruiter/jobs/${jobId}/applications/?${new URLSearchParams(params)}`);
export const updateApplicationStatus= (appId, status) => request('PUT', `/recruiter/applications/${appId}/status/`, { status });
export const scheduleInterview      = (appId, data) => request('POST', `/recruiter/applications/${appId}/schedule-interview/`, data);
export const getRecruiterDashboard  = () => request('GET', '/recruiter/dashboard/');
export const listRecruiterNotifications = () => request('GET', '/recruiter/notifications/');

// ── COORDINATOR ───────────────────────────────────────
export const getCoordinatorProfile  = () => request('GET', '/coordinator/profile/');
export const updateCoordinatorProfile = (data) => request('PUT', '/coordinator/profile/', data);
export const listCoordinatorStudents = (params = {}) => request('GET', `/coordinator/students/?${new URLSearchParams(params)}`);
export const getStudentDetail        = (id) => request('GET', `/coordinator/students/${id}/`);
export const listCoordinatorCompanies = (params = {}) => request('GET', `/coordinator/companies/?${new URLSearchParams(params)}`);
export const verifyCompany           = (id, is_verified) => request('PUT', `/coordinator/companies/${id}/verify/`, { is_verified });
export const listCoordinatorJobs     = (params = {}) => request('GET', `/coordinator/jobs/?${new URLSearchParams(params)}`);
export const approveJob              = (id) => request('PUT', `/coordinator/jobs/${id}/approve/`);
export const rejectJob               = (id, reason = '') => request('PUT', `/coordinator/jobs/${id}/reject/`, { reason });
export const listPlacementDrives     = () => request('GET', '/coordinator/placement-drives/');
export const createPlacementDrive    = (data) => request('POST', '/coordinator/placement-drives/', data);
export const updatePlacementDrive    = (id, data) => request('PUT', `/coordinator/placement-drives/${id}/`, data);
export const deletePlacementDrive    = (id) => request('DELETE', `/coordinator/placement-drives/${id}/`);
export const runBulkMatching         = (params = {}) => request('POST', '/coordinator/run-matching/', params);
export const getCoordinatorDashboard = () => request('GET', '/coordinator/dashboard/');
export const listCoordinatorNotifications = () => request('GET', '/coordinator/notifications/');
export const sendNotification        = (data) => request('POST', '/coordinator/notifications/send/', data);
export const listCoordinatorApplications = (params = {}) => request('GET', `/coordinator/applications/?${new URLSearchParams(params)}`);

// ── SITE ADMIN API ────────────────────────────
export const getAdminDashboard     = () => request('GET', '/admin-api/dashboard/');
export const listAdminUsers        = (params = {}) => request('GET', `/admin-api/users/?${new URLSearchParams(params)}`);
export const getAdminUser          = (id) => request('GET', `/admin-api/users/${id}/`);
export const updateAdminUser       = (id, data) => request('PATCH', `/admin-api/users/${id}/`, data);
export const deleteAdminUser       = (id) => request('DELETE', `/admin-api/users/${id}/`);
export const adminCreateUser       = (data) => request('POST', '/admin-api/users/create/', data);
export const listAdminSkills       = () => request('GET', '/admin-api/skills/');
export const adminCreateSkill      = (data) => request('POST', '/admin-api/skills/', data);
export const adminDeleteSkill      = (id) => request('DELETE', `/admin-api/skills/${id}/`);
export const listAdminJobs         = (params = {}) => request('GET', `/admin-api/jobs/?${new URLSearchParams(params)}`);
export const listAdminCompanies    = () => request('GET', '/admin-api/companies/');
export const adminVerifyCompany    = (id, is_verified) => request('PATCH', `/admin-api/companies/${id}/verify/`, { is_verified });
