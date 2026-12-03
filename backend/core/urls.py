"""TalentMesh — Core URL Patterns"""
from django.urls import path
from .views import (
    RegisterView, LoginView, LogoutView, CurrentUserView, CookieTokenRefreshView,
    SkillListCreateView,
    JobListCreateView, JobDetailView, JobSubmitForApprovalView, JobPublishView,
    StudentProfileView, StudentResumeUploadView,
    StudentSkillListCreateView, StudentSkillDeleteView,
    StudentProjectListCreateView, StudentProjectDetailView,
    StudentApplicationListCreateView, StudentApplicationDetailView,
    StudentMatchResultsView, StudentRunMatchingView, StudentRunMatchingForJobView,
    StudentLearningPlansView, StudentLearningPlanDetailView, StudentGenerateLearningPlanView,
    StudentNotificationsView, StudentNotificationMarkReadView,
    StudentDashboardView, StudentPlacementDriveListView,
    StudentCareerCopilotView,
    RecruiterProfileView, RecruiterJobListView, RecruiterJobApplicationsView,
    RecruiterApplicationStatusView, RecruiterScheduleInterviewView,
    RecruiterDashboardView, RecruiterNotificationsView,
    CoordinatorProfileView,
    CoordinatorStudentListView, CoordinatorStudentDetailView,
    CoordinatorCompanyListView, CoordinatorCompanyVerifyView,
    CoordinatorJobListView, CoordinatorJobApproveView, CoordinatorJobRejectView,
    CoordinatorPlacementDriveListCreateView, CoordinatorPlacementDriveDetailView,
    CoordinatorApplicationListView,
    CoordinatorDashboardView, CoordinatorRunMatchingView,
    CoordinatorNotificationsView, CoordinatorSendNotificationView, CoordinatorNotificationMarkReadView,
    NotificationMarkReadView, NotificationMarkAllReadView,
    # Admin API
    AdminDashboardView, AdminUserListView, AdminUserDetailView, AdminCreateUserView,
    AdminSkillListCreateView, AdminSkillDeleteView,
    AdminJobListView, AdminCompanyListView, AdminCompanyVerifyView,
)

urlpatterns = [
    # ── AUTH ──────────────────────────────────
    path('auth/register/', RegisterView.as_view(), name='auth-register'),
    path('auth/login/', LoginView.as_view(), name='auth-login'),
    path('auth/logout/', LogoutView.as_view(), name='auth-logout'),
    path('auth/token/refresh/', CookieTokenRefreshView.as_view(), name='token-refresh'),
    path('auth/me/', CurrentUserView.as_view(), name='auth-me'),

    # ── SKILLS ────────────────────────────────
    path('skills/', SkillListCreateView.as_view(), name='skill-list-create'),

    # ── JOBS ──────────────────────────────────
    path('jobs/', JobListCreateView.as_view(), name='job-list-create'),
    path('jobs/<int:pk>/', JobDetailView.as_view(), name='job-detail'),
    path('jobs/<int:pk>/submit-for-approval/', JobSubmitForApprovalView.as_view(), name='job-submit-approval'),
    path('jobs/<int:pk>/publish/', JobPublishView.as_view(), name='job-publish'),

    # ── STUDENT ───────────────────────────────
    path('student/profile/', StudentProfileView.as_view(), name='student-profile'),
    path('student/profile/upload-resume/', StudentResumeUploadView.as_view(), name='student-upload-resume'),
    path('student/skills/', StudentSkillListCreateView.as_view(), name='student-skills'),
    path('student/skills/<int:pk>/', StudentSkillDeleteView.as_view(), name='student-skill-delete'),
    path('student/projects/', StudentProjectListCreateView.as_view(), name='student-projects'),
    path('student/projects/<int:pk>/', StudentProjectDetailView.as_view(), name='student-project-detail'),
    path('student/applications/', StudentApplicationListCreateView.as_view(), name='student-applications'),
    path('student/applications/<int:pk>/', StudentApplicationDetailView.as_view(), name='student-application-detail'),
    path('student/match-results/', StudentMatchResultsView.as_view(), name='student-match-results'),
    path('student/run-matching/', StudentRunMatchingView.as_view(), name='student-run-matching'),
    path('student/run-matching/<int:pk>/', StudentRunMatchingForJobView.as_view(), name='student-run-matching-job'),
    path('student/learning-plans/', StudentLearningPlansView.as_view(), name='student-learning-plans'),
    path('student/learning-plans/<int:pk>/', StudentLearningPlanDetailView.as_view(), name='student-learning-plan-detail'),
    path('student/generate-learning-plan/', StudentGenerateLearningPlanView.as_view(), name='student-generate-learning-plan'),
    path('student/notifications/', StudentNotificationsView.as_view(), name='student-notifications'),
    path('student/notifications/<int:pk>/mark-read/', StudentNotificationMarkReadView.as_view(), name='student-notif-mark-read'),
    path('student/dashboard/', StudentDashboardView.as_view(), name='student-dashboard'),
    path('student/placement-drives/', StudentPlacementDriveListView.as_view(), name='student-placement-drives'),
    path('student/career-copilot/', StudentCareerCopilotView.as_view(), name='student-career-copilot'),

    # ── RECRUITER ─────────────────────────────
    path('recruiter/profile/', RecruiterProfileView.as_view(), name='recruiter-profile'),
    path('recruiter/jobs/', RecruiterJobListView.as_view(), name='recruiter-jobs'),
    path('recruiter/jobs/<int:pk>/applications/', RecruiterJobApplicationsView.as_view(), name='recruiter-job-applications'),
    path('recruiter/applications/<int:pk>/status/', RecruiterApplicationStatusView.as_view(), name='recruiter-application-status'),
    path('recruiter/applications/<int:pk>/schedule-interview/', RecruiterScheduleInterviewView.as_view(), name='recruiter-schedule-interview'),
    path('recruiter/dashboard/', RecruiterDashboardView.as_view(), name='recruiter-dashboard'),
    path('recruiter/notifications/', RecruiterNotificationsView.as_view(), name='recruiter-notifications'),

    # ── COORDINATOR ───────────────────────────
    path('coordinator/profile/', CoordinatorProfileView.as_view(), name='coordinator-profile'),
    path('coordinator/students/', CoordinatorStudentListView.as_view(), name='coordinator-students'),
    path('coordinator/students/<int:pk>/', CoordinatorStudentDetailView.as_view(), name='coordinator-student-detail'),
    path('coordinator/companies/', CoordinatorCompanyListView.as_view(), name='coordinator-companies'),
    path('coordinator/companies/<int:pk>/verify/', CoordinatorCompanyVerifyView.as_view(), name='coordinator-company-verify'),
    path('coordinator/jobs/', CoordinatorJobListView.as_view(), name='coordinator-jobs'),
    path('coordinator/jobs/<int:pk>/approve/', CoordinatorJobApproveView.as_view(), name='coordinator-job-approve'),
    path('coordinator/jobs/<int:pk>/reject/', CoordinatorJobRejectView.as_view(), name='coordinator-job-reject'),
    path('coordinator/placement-drives/', CoordinatorPlacementDriveListCreateView.as_view(), name='coordinator-placement-drives'),
    path('coordinator/placement-drives/<int:pk>/', CoordinatorPlacementDriveDetailView.as_view(), name='coordinator-placement-drive-detail'),
    path('coordinator/applications/', CoordinatorApplicationListView.as_view(), name='coordinator-applications'),
    path('coordinator/dashboard/', CoordinatorDashboardView.as_view(), name='coordinator-dashboard'),
    path('coordinator/run-matching/', CoordinatorRunMatchingView.as_view(), name='coordinator-run-matching'),
    path('coordinator/notifications/', CoordinatorNotificationsView.as_view(), name='coordinator-notifications'),
    path('coordinator/notifications/send/', CoordinatorSendNotificationView.as_view(), name='coordinator-send-notification'),
    path('coordinator/notifications/<int:pk>/mark-read/', CoordinatorNotificationMarkReadView.as_view(), name='coordinator-notif-mark-read'),

    # ── GENERIC NOTIFICATIONS ─────────────────
    path('notifications/<int:pk>/mark-read/', NotificationMarkReadView.as_view(), name='notif-mark-read'),
    path('notifications/mark-all-read/', NotificationMarkAllReadView.as_view(), name='notif-mark-all-read'),

    # ── SITE ADMIN API ────────────────────────
    path('admin-api/dashboard/', AdminDashboardView.as_view(), name='admin-dashboard'),
    path('admin-api/users/', AdminUserListView.as_view(), name='admin-users'),
    path('admin-api/users/create/', AdminCreateUserView.as_view(), name='admin-create-user'),
    path('admin-api/users/<int:pk>/', AdminUserDetailView.as_view(), name='admin-user-detail'),
    path('admin-api/skills/', AdminSkillListCreateView.as_view(), name='admin-skills'),
    path('admin-api/skills/<int:pk>/', AdminSkillDeleteView.as_view(), name='admin-skill-delete'),
    path('admin-api/jobs/', AdminJobListView.as_view(), name='admin-jobs'),
    path('admin-api/companies/', AdminCompanyListView.as_view(), name='admin-companies'),
    path('admin-api/companies/<int:pk>/verify/', AdminCompanyVerifyView.as_view(), name='admin-company-verify'),
]
