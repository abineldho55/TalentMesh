"""
TalentMesh — Core API Views
Full REST API: Auth + Student + Recruiter + Coordinator
"""
from django.contrib.auth import authenticate, get_user_model
from django.conf import settings
from django.db.models import Q
from django.shortcuts import get_object_or_404

from rest_framework import status
from rest_framework.pagination import PageNumberPagination
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.serializers import TokenRefreshSerializer

from .models import (
    StudentProfile, CompanyProfile, CoordinatorProfile,
    Skill, StudentSkill, Project, Job, Application, Interview,
    PlacementDrive, MatchResult, LearningPlan, Notification,
)
from .permissions import IsStudent, IsRecruiter, IsCoordinator, IsAdminUser
from .serializers import (
    RegisterSerializer, UserSerializer,
    StudentProfileSerializer, CompanyProfileSerializer, CoordinatorProfileSerializer,
    SkillSerializer, StudentSkillSerializer, ProjectSerializer,
    JobSerializer, ApplicationSerializer, InterviewSerializer,
    PlacementDriveSerializer, MatchResultSerializer, LearningPlanSerializer,
    NotificationSerializer,
)
from .ai_engine import (
    compute_match_score, generate_learning_plan, parse_resume,
    extract_skills_from_text, extract_cgpa_from_text, get_career_copilot_response
)

User = get_user_model()


# ══════════════════════════════════════════════
# PAGINATION
# ══════════════════════════════════════════════
class StandardPagination(PageNumberPagination):
    page_size = 10
    page_size_query_param = 'page_size'
    max_page_size = 100


# ══════════════════════════════════════════════
# HELPERS
# ══════════════════════════════════════════════
def _notify(user, title, message, link=''):
    Notification.objects.create(user=user, title=title, message=message, link=link)


# ══════════════════════════════════════════════
# AUTH VIEWS
# ══════════════════════════════════════════════
class RegisterView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = RegisterSerializer(data=request.data, context={'request': request})
        if serializer.is_valid():
            user = serializer.save()
            return Response({
                'message': 'Registration successful.',
                'user': UserSerializer(user, context={'request': request}).data,
            }, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class LoginView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        identifier = request.data.get('email', '').strip()
        password = request.data.get('password', '')

        if not identifier or not password:
            return Response({'error': 'Email or username and password required.'}, status=status.HTTP_400_BAD_REQUEST)

        # Allow logging in with either email OR username
        user = User.objects.filter(email__iexact=identifier).first()
        if not user:
            user = User.objects.filter(username__iexact=identifier).first()

        if not user:
            return Response({'error': 'Invalid email/username or password.'}, status=status.HTTP_401_UNAUTHORIZED)

        auth_user = authenticate(request, username=user.email, password=password)
        if not auth_user:
            # Also try authenticating by user.username
            auth_user = authenticate(request, username=user.username, password=password)

        if not auth_user:
            return Response({'error': 'Invalid email/username or password.'}, status=status.HTTP_401_UNAUTHORIZED)

        # Block unverified recruiters
        if auth_user.role == 'recruiter' and not auth_user.is_staff and not auth_user.is_superuser:
            profile = getattr(auth_user, 'company_profile', None)
            if profile and not profile.is_verified:
                return Response({
                    'error': 'Your company account is pending verification by the Placement Coordinator.',
                    'pending_verification': True,
                }, status=status.HTTP_403_FORBIDDEN)

        refresh = RefreshToken.for_user(auth_user)
        response = Response({
            'message': 'Login successful.',
            'access': str(refresh.access_token),
            'user': UserSerializer(auth_user, context={'request': request}).data,
        })
        response.set_cookie(
            settings.JWT_REFRESH_COOKIE_NAME,
            str(refresh),
            max_age=int(settings.SIMPLE_JWT['REFRESH_TOKEN_LIFETIME'].total_seconds()),
            httponly=True,
            secure=settings.JWT_REFRESH_COOKIE_SECURE,
            samesite=settings.JWT_REFRESH_COOKIE_SAMESITE,
            path=settings.JWT_REFRESH_COOKIE_PATH,
        )
        return response


class LogoutView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        try:
            refresh = request.COOKIES.get(settings.JWT_REFRESH_COOKIE_NAME)
            if refresh:
                RefreshToken(refresh).blacklist()
        except Exception:
            pass
        response = Response({'message': 'Logged out successfully.'})
        response.delete_cookie(
            settings.JWT_REFRESH_COOKIE_NAME,
            path=settings.JWT_REFRESH_COOKIE_PATH,
            samesite=settings.JWT_REFRESH_COOKIE_SAMESITE,
        )
        return response


class CookieTokenRefreshView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        refresh = request.COOKIES.get(settings.JWT_REFRESH_COOKIE_NAME)
        serializer = TokenRefreshSerializer(data={'refresh': refresh})
        serializer.is_valid(raise_exception=True)
        response = Response({'access': serializer.validated_data['access']})

        rotated_refresh = serializer.validated_data.get('refresh')
        if rotated_refresh:
            response.set_cookie(
                settings.JWT_REFRESH_COOKIE_NAME,
                rotated_refresh,
                max_age=int(settings.SIMPLE_JWT['REFRESH_TOKEN_LIFETIME'].total_seconds()),
                httponly=True,
                secure=settings.JWT_REFRESH_COOKIE_SECURE,
                samesite=settings.JWT_REFRESH_COOKIE_SAMESITE,
                path=settings.JWT_REFRESH_COOKIE_PATH,
            )
        return response


class CurrentUserView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response({'user': UserSerializer(request.user, context={'request': request}).data})


# ══════════════════════════════════════════════
# SKILLS (PUBLIC)
# ══════════════════════════════════════════════
class SkillListCreateView(APIView):

    def get_permissions(self):
        return [AllowAny()] if self.request.method == 'GET' else [IsAuthenticated(), IsCoordinator()]

    def get(self, request):
        qs = Skill.objects.all().order_by('name')
        search = request.query_params.get('search', '')
        if search:
            qs = qs.filter(name__icontains=search)
        paginator = StandardPagination()
        result = paginator.paginate_queryset(qs, request)
        return paginator.get_paginated_response(SkillSerializer(result, many=True).data)

    def post(self, request):
        if not (request.user.is_authenticated and (request.user.role == 'coordinator' or request.user.is_staff)):
            return Response({'error': 'Permission denied.'}, status=status.HTTP_403_FORBIDDEN)
        s = SkillSerializer(data=request.data)
        if s.is_valid():
            s.save()
            return Response(s.data, status=status.HTTP_201_CREATED)
        return Response(s.errors, status=status.HTTP_400_BAD_REQUEST)


# ══════════════════════════════════════════════
# JOBS (PUBLIC LIST / ROLE-BASED CRUD)
# ══════════════════════════════════════════════
class JobListCreateView(APIView):

    def get_permissions(self):
        return [AllowAny()] if self.request.method == 'GET' else [IsAuthenticated(), IsRecruiter()]

    def get(self, request):
        user = request.user
        if user.is_authenticated and user.role == 'coordinator':
            qs = Job.objects.all()
        elif user.is_authenticated and user.role == 'recruiter':
            qs = Job.objects.filter(recruiter=user)
        else:
            qs = Job.objects.filter(status='published')

        for param, field in [('employment_type', 'employment_type'), ('location', 'location__icontains')]:
            val = request.query_params.get(param)
            if val:
                qs = qs.filter(**{field: val})

        search = request.query_params.get('search')
        if search:
            qs = qs.filter(Q(title__icontains=search) | Q(description__icontains=search))

        qs = qs.order_by('-created_at')
        paginator = StandardPagination()
        result = paginator.paginate_queryset(qs, request)
        return paginator.get_paginated_response(JobSerializer(result, many=True, context={'request': request}).data)

    def post(self, request):
        s = JobSerializer(data=request.data, context={'request': request})
        if s.is_valid():
            is_verified = False
            try:
                is_verified = bool(request.user.company_profile.is_verified)
            except Exception:
                pass
            # If company is verified by coordinator, publish immediately to students!
            status_val = 'published' if is_verified else 'pending'
            job = s.save(recruiter=request.user, status=status_val)
            return Response(JobSerializer(job, context={'request': request}).data, status=status.HTTP_201_CREATED)
        return Response(s.errors, status=status.HTTP_400_BAD_REQUEST)


class JobDetailView(APIView):

    def get_permissions(self):
        return [AllowAny()] if self.request.method == 'GET' else [IsAuthenticated(), IsRecruiter()]

    def get(self, request, pk):
        job = get_object_or_404(Job, pk=pk)
        if not request.user.is_authenticated or request.user.role == 'student':
            if job.status != 'published':
                return Response({'error': 'Not found.'}, status=status.HTTP_404_NOT_FOUND)
        return Response(JobSerializer(job, context={'request': request}).data)

    def put(self, request, pk):
        job = get_object_or_404(Job, pk=pk, recruiter=request.user)
        s = JobSerializer(job, data=request.data, partial=True, context={'request': request})
        if s.is_valid():
            s.save()
            return Response(s.data)
        return Response(s.errors, status=status.HTTP_400_BAD_REQUEST)

    def delete(self, request, pk):
        job = get_object_or_404(Job, pk=pk, recruiter=request.user)
        job.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class JobSubmitForApprovalView(APIView):
    permission_classes = [IsAuthenticated, IsRecruiter]

    def post(self, request, pk):
        job = get_object_or_404(Job, pk=pk, recruiter=request.user)
        if job.status not in ('draft', 'rejected'):
            return Response({'error': 'Only draft jobs can be submitted.'}, status=status.HTTP_400_BAD_REQUEST)
        job.status = 'pending'
        job.save()
        return Response({'message': 'Job submitted for approval.', 'status': job.status})


class JobPublishView(APIView):
    """Allows verified recruiters to publish their draft/pending jobs directly to students."""
    permission_classes = [IsAuthenticated, IsRecruiter]

    def post(self, request, pk):
        job = get_object_or_404(Job, pk=pk, recruiter=request.user)
        is_verified = getattr(getattr(request.user, 'company_profile', None), 'is_verified', False)
        if not (is_verified or request.user.is_staff):
            return Response(
                {'error': 'Your company must be verified by the coordinator before you can publish jobs directly.'},
                status=status.HTTP_403_FORBIDDEN
            )
        job.status = 'published'
        job.save()
        return Response({'message': 'Job published! Now visible to all students.', 'status': job.status})


# ══════════════════════════════════════════════
# STUDENT VIEWS
# ══════════════════════════════════════════════
class StudentProfileView(APIView):
    permission_classes = [IsAuthenticated, IsStudent]

    def get(self, request):
        profile = get_object_or_404(StudentProfile, user=request.user)
        return Response(StudentProfileSerializer(profile, context={'request': request}).data)

    def put(self, request):
        profile = get_object_or_404(StudentProfile, user=request.user)
        # Update full_name on User model
        full_name = request.data.get('full_name', '').strip()
        if full_name:
            parts = full_name.split(' ', 1)
            request.user.first_name = parts[0]
            request.user.last_name = parts[1] if len(parts) > 1 else ''
            request.user.save()
        s = StudentProfileSerializer(profile, data=request.data, partial=True, context={'request': request})
        if s.is_valid():
            s.save()
            return Response(s.data)
        return Response(s.errors, status=status.HTTP_400_BAD_REQUEST)


class StudentResumeUploadView(APIView):
    permission_classes = [IsAuthenticated, IsStudent]

    def post(self, request):
        profile = get_object_or_404(StudentProfile, user=request.user)
        resume_file = request.FILES.get('resume')
        if not resume_file:
            return Response({'error': 'No resume file provided.'}, status=status.HTTP_400_BAD_REQUEST)
        profile.resume = resume_file
        parsed_text = parse_resume(resume_file)
        profile.parsed_resume_text = parsed_text

        # 1. Automatically extract skills from parsed resume text & save to student skills
        detected_skills = extract_skills_from_text(parsed_text)
        newly_added = 0
        for s_name in detected_skills:
            skill_obj = Skill.objects.filter(name__iexact=s_name).first()
            if not skill_obj:
                skill_obj = Skill.objects.create(name=s_name)
            _, created = StudentSkill.objects.get_or_create(
                student=profile,
                skill=skill_obj,
                defaults={'level': 'intermediate'}
            )
            if created:
                newly_added += 1

        # 2. Extract CGPA if not already set
        if not profile.cgpa:
            extracted_cgpa = extract_cgpa_from_text(parsed_text)
            if extracted_cgpa:
                profile.cgpa = extracted_cgpa

        profile.save()

        # 3. Automatically re-compute AI matches for all published campus jobs
        published_jobs = Job.objects.filter(status='published').prefetch_related('required_skills')
        for job in published_jobs:
            data = compute_match_score(profile, job)
            MatchResult.objects.update_or_create(
                student=profile, job=job,
                defaults={
                    'score': data['score'],
                    'matched_skills': data['matched_skills'],
                    'missing_skills': data['missing_skills'],
                    'explanation': data['explanation'],
                }
            )

        return Response({
            'message': f'Resume parsed! Extracted {len(detected_skills)} skill(s) ({newly_added} newly registered) and recalculated AI job matches.',
            'profile': StudentProfileSerializer(profile, context={'request': request}).data,
            'extracted_skills': detected_skills,
        })


class StudentSkillListCreateView(APIView):
    permission_classes = [IsAuthenticated, IsStudent]

    def get(self, request):
        profile = get_object_or_404(StudentProfile, user=request.user)
        return Response(StudentSkillSerializer(profile.skills.all(), many=True).data)

    def post(self, request):
        profile = get_object_or_404(StudentProfile, user=request.user)
        s = StudentSkillSerializer(data=request.data)
        if s.is_valid():
            skill = s.validated_data['skill']
            if StudentSkill.objects.filter(student=profile, skill=skill).exists():
                return Response({'error': 'Skill already added.'}, status=status.HTTP_400_BAD_REQUEST)
            s.save(student=profile)
            return Response(s.data, status=status.HTTP_201_CREATED)
        return Response(s.errors, status=status.HTTP_400_BAD_REQUEST)


class StudentSkillDeleteView(APIView):
    permission_classes = [IsAuthenticated, IsStudent]

    def delete(self, request, pk):
        profile = get_object_or_404(StudentProfile, user=request.user)
        skill_entry = get_object_or_404(StudentSkill, pk=pk, student=profile)
        skill_entry.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class StudentProjectListCreateView(APIView):
    permission_classes = [IsAuthenticated, IsStudent]

    def get(self, request):
        profile = get_object_or_404(StudentProfile, user=request.user)
        return Response(ProjectSerializer(profile.projects.all().order_by('-created_at'), many=True).data)

    def post(self, request):
        profile = get_object_or_404(StudentProfile, user=request.user)
        s = ProjectSerializer(data=request.data)
        if s.is_valid():
            s.save(student=profile)
            return Response(s.data, status=status.HTTP_201_CREATED)
        return Response(s.errors, status=status.HTTP_400_BAD_REQUEST)


class StudentProjectDetailView(APIView):
    permission_classes = [IsAuthenticated, IsStudent]

    def _get(self, request, pk):
        profile = get_object_or_404(StudentProfile, user=request.user)
        return get_object_or_404(Project, pk=pk, student=profile)

    def put(self, request, pk):
        s = ProjectSerializer(self._get(request, pk), data=request.data, partial=True)
        if s.is_valid():
            s.save()
            return Response(s.data)
        return Response(s.errors, status=status.HTTP_400_BAD_REQUEST)

    def delete(self, request, pk):
        self._get(request, pk).delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class StudentApplicationListCreateView(APIView):
    permission_classes = [IsAuthenticated, IsStudent]

    def get(self, request):
        profile = get_object_or_404(StudentProfile, user=request.user)
        qs = profile.applications.all().order_by('-applied_at')
        paginator = StandardPagination()
        result = paginator.paginate_queryset(qs, request)
        return paginator.get_paginated_response(ApplicationSerializer(result, many=True).data)

    def post(self, request):
        profile = get_object_or_404(StudentProfile, user=request.user)
        job_id = request.data.get('job_id')
        if not job_id:
            return Response({'error': 'job_id is required.'}, status=status.HTTP_400_BAD_REQUEST)
        job = get_object_or_404(Job, pk=job_id, status='published')
        if Application.objects.filter(student=profile, job=job).exists():
            return Response({'error': 'Already applied to this job.'}, status=status.HTTP_400_BAD_REQUEST)
        app = Application.objects.create(student=profile, job=job,
                                         cover_note=request.data.get('cover_note', ''))
        _notify(job.recruiter, 'New Application',
                f"{profile.user.first_name} {profile.user.last_name} applied for {job.title}.")
        return Response(ApplicationSerializer(app).data, status=status.HTTP_201_CREATED)


class StudentApplicationDetailView(APIView):
    permission_classes = [IsAuthenticated, IsStudent]

    def get(self, request, pk):
        profile = get_object_or_404(StudentProfile, user=request.user)
        app = get_object_or_404(Application, pk=pk, student=profile)
        return Response(ApplicationSerializer(app).data)


class StudentMatchResultsView(APIView):
    permission_classes = [IsAuthenticated, IsStudent]

    def get(self, request):
        profile = get_object_or_404(StudentProfile, user=request.user)
        # 1. Synchronize skills from parsed resume text if student profile has resume but no skills
        if profile.parsed_resume_text and profile.skills.count() == 0:
            for s_name in extract_skills_from_text(profile.parsed_resume_text):
                skill_obj = Skill.objects.filter(name__iexact=s_name).first()
                if not skill_obj:
                    skill_obj = Skill.objects.create(name=s_name)
                StudentSkill.objects.get_or_create(
                    student=profile,
                    skill=skill_obj,
                    defaults={'level': 'intermediate'}
                )

        # 2. Ensure every published campus job has an accurate AI match evaluated
        published_jobs = Job.objects.filter(status='published').prefetch_related('required_skills')
        for j in published_jobs:
            data = compute_match_score(profile, j)
            MatchResult.objects.update_or_create(
                student=profile, job=j,
                defaults={
                    'score': data['score'],
                    'matched_skills': data['matched_skills'],
                    'missing_skills': data['missing_skills'],
                    'explanation': data['explanation'],
                }
            )

        qs = profile.match_results.all().order_by('-score')
        paginator = StandardPagination()
        result = paginator.paginate_queryset(qs, request)
        return paginator.get_paginated_response(MatchResultSerializer(result, many=True).data)


class StudentRunMatchingView(APIView):
    permission_classes = [IsAuthenticated, IsStudent]

    def post(self, request):
        profile = get_object_or_404(StudentProfile, user=request.user)
        # Synchronize skills from parsed resume text if present
        if profile.parsed_resume_text:
            for s_name in extract_skills_from_text(profile.parsed_resume_text):
                skill_obj = Skill.objects.filter(name__iexact=s_name).first()
                if not skill_obj:
                    skill_obj = Skill.objects.create(name=s_name)
                StudentSkill.objects.get_or_create(
                    student=profile,
                    skill=skill_obj,
                    defaults={'level': 'intermediate'}
                )

        jobs = Job.objects.filter(status='published').prefetch_related('required_skills')
        results = []
        for job in jobs:
            data = compute_match_score(profile, job)
            obj, _ = MatchResult.objects.update_or_create(
                student=profile, job=job,
                defaults={'score': data['score'], 'matched_skills': data['matched_skills'],
                          'missing_skills': data['missing_skills'], 'explanation': data['explanation']},
            )
            results.append(obj)
        return Response({
            'message': f'AI Matching complete. {len(results)} job(s) evaluated.',
            'results': MatchResultSerializer(results, many=True).data,
        })


class StudentCareerCopilotView(APIView):
    permission_classes = [IsAuthenticated, IsStudent]

    def post(self, request):
        profile = get_object_or_404(StudentProfile, user=request.user)
        message = request.data.get('message', '').strip()
        history = request.data.get('history', [])
        target_job_id = request.data.get('target_job_id')
        user_api_key = request.data.get('api_key') or request.data.get('apiKey')
        provider = request.data.get('provider', 'auto')
        target_job = None
        if target_job_id:
            target_job = Job.objects.filter(pk=target_job_id, status='published').first()

        data = get_career_copilot_response(
            profile, message, history, target_job, user_api_key=user_api_key, provider=provider
        )
        return Response(data)


class StudentRunMatchingForJobView(APIView):
    permission_classes = [IsAuthenticated, IsStudent]

    def post(self, request, pk):
        profile = get_object_or_404(StudentProfile, user=request.user)
        job = get_object_or_404(Job, pk=pk, status='published')
        data = compute_match_score(profile, job)
        obj, _ = MatchResult.objects.update_or_create(
            student=profile, job=job,
            defaults={'score': data['score'], 'matched_skills': data['matched_skills'],
                      'missing_skills': data['missing_skills'], 'explanation': data['explanation']},
        )
        return Response(MatchResultSerializer(obj).data)


class StudentLearningPlansView(APIView):
    permission_classes = [IsAuthenticated, IsStudent]

    def get(self, request):
        profile = get_object_or_404(StudentProfile, user=request.user)
        qs = profile.learning_plans.all().order_by('-created_at')
        paginator = StandardPagination()
        result = paginator.paginate_queryset(qs, request)
        return paginator.get_paginated_response(LearningPlanSerializer(result, many=True).data)


class StudentLearningPlanDetailView(APIView):
    permission_classes = [IsAuthenticated, IsStudent]

    def _get(self, request, pk):
        profile = get_object_or_404(StudentProfile, user=request.user)
        return get_object_or_404(LearningPlan, pk=pk, student=profile)

    def get(self, request, pk):
        return Response(LearningPlanSerializer(self._get(request, pk)).data)

    def patch(self, request, pk):
        plan = self._get(request, pk)
        progress = request.data.get('progress')
        if progress is None:
            return Response({'error': 'progress required.'}, status=status.HTTP_400_BAD_REQUEST)
        try:
            progress = int(progress)
            assert 0 <= progress <= 100
        except Exception:
            return Response({'error': 'progress must be 0–100.'}, status=status.HTTP_400_BAD_REQUEST)
        plan.progress = progress
        plan.save()
        return Response(LearningPlanSerializer(plan).data)

    def delete(self, request, pk):
        self._get(request, pk).delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class StudentGenerateLearningPlanView(APIView):
    permission_classes = [IsAuthenticated, IsStudent]

    def post(self, request):
        profile = get_object_or_404(StudentProfile, user=request.user)
        job_id = request.data.get('job_id')
        if not job_id:
            return Response({'error': 'job_id is required.'}, status=status.HTTP_400_BAD_REQUEST)
        job = get_object_or_404(Job, pk=job_id, status='published')
        data = compute_match_score(profile, job)
        plan_data = generate_learning_plan(profile, data['missing_skills'])
        plan = LearningPlan.objects.create(
            student=profile, title=plan_data['title'],
            description=plan_data['description'], target_job=job,
        )
        return Response(LearningPlanSerializer(plan).data, status=status.HTTP_201_CREATED)


class StudentNotificationsView(APIView):
    permission_classes = [IsAuthenticated, IsStudent]

    def get(self, request):
        qs = request.user.notifications.all().order_by('-created_at')
        paginator = StandardPagination()
        result = paginator.paginate_queryset(qs, request)
        return paginator.get_paginated_response(NotificationSerializer(result, many=True).data)


class StudentNotificationMarkReadView(APIView):
    permission_classes = [IsAuthenticated, IsStudent]

    def post(self, request, pk):
        notif = get_object_or_404(Notification, pk=pk, user=request.user)
        notif.is_read = True
        notif.save()
        return Response({'message': 'Marked as read.'})


class StudentDashboardView(APIView):
    permission_classes = [IsAuthenticated, IsStudent]

    def get(self, request):
        profile = get_object_or_404(StudentProfile, user=request.user)
        apps = profile.applications.all()
        return Response({
            'total_applications': apps.count(),
            'applied': apps.filter(status='applied').count(),
            'under_review': apps.filter(status='under_review').count(),
            'shortlisted': apps.filter(status='shortlisted').count(),
            'interview': apps.filter(status='interview').count(),
            'selected': apps.filter(status='selected').count(),
            'rejected': apps.filter(status='rejected').count(),
            'total_skills': profile.skills.count(),
            'total_projects': profile.projects.count(),
            'total_matches': profile.match_results.count(),
            'top_match_score': profile.match_results.order_by('-score').values_list('score', flat=True).first() or 0,
            'unread_notifications': request.user.notifications.filter(is_read=False).count(),
        })


class StudentPlacementDriveListView(APIView):
    permission_classes = [IsAuthenticated, IsStudent]

    def get(self, request):
        qs = PlacementDrive.objects.filter(is_active=True).order_by('-start_date')
        paginator = StandardPagination()
        result = paginator.paginate_queryset(qs, request)
        return paginator.get_paginated_response(PlacementDriveSerializer(result, many=True).data)


# ══════════════════════════════════════════════
# RECRUITER VIEWS
# ══════════════════════════════════════════════
class RecruiterProfileView(APIView):
    permission_classes = [IsAuthenticated, IsRecruiter]

    def get(self, request):
        profile = get_object_or_404(CompanyProfile, user=request.user)
        return Response(CompanyProfileSerializer(profile).data)

    def put(self, request):
        profile = get_object_or_404(CompanyProfile, user=request.user)
        s = CompanyProfileSerializer(profile, data=request.data, partial=True)
        if s.is_valid():
            s.save()
            return Response(s.data)
        return Response(s.errors, status=status.HTTP_400_BAD_REQUEST)


class RecruiterJobListView(APIView):
    permission_classes = [IsAuthenticated, IsRecruiter]

    def get(self, request):
        qs = Job.objects.filter(recruiter=request.user).order_by('-created_at')
        status_filter = request.query_params.get('status')
        if status_filter:
            qs = qs.filter(status=status_filter)
        paginator = StandardPagination()
        result = paginator.paginate_queryset(qs, request)
        return paginator.get_paginated_response(JobSerializer(result, many=True, context={'request': request}).data)


class RecruiterJobApplicationsView(APIView):
    permission_classes = [IsAuthenticated, IsRecruiter]

    def get(self, request, pk):
        job = get_object_or_404(Job, pk=pk, recruiter=request.user)
        qs = job.applications.all().order_by('-applied_at')
        status_filter = request.query_params.get('status')
        search = request.query_params.get('search')
        if status_filter:
            qs = qs.filter(status=status_filter)
        if search:
            qs = qs.filter(
                Q(student__user__first_name__icontains=search) |
                Q(student__user__last_name__icontains=search) |
                Q(student__user__email__icontains=search)
            )
        paginator = StandardPagination()
        result = paginator.paginate_queryset(qs, request)
        return paginator.get_paginated_response(ApplicationSerializer(result, many=True).data)


class RecruiterApplicationStatusView(APIView):
    permission_classes = [IsAuthenticated, IsRecruiter]

    def put(self, request, pk):
        app = get_object_or_404(Application, pk=pk, job__recruiter=request.user)
        new_status = request.data.get('status')
        valid = [s[0] for s in Application.STATUS_CHOICES]
        if new_status not in valid:
            return Response({'error': f'Invalid status. Valid: {valid}'}, status=status.HTTP_400_BAD_REQUEST)
        old = app.status
        app.status = new_status
        app.save()
        if old != new_status:
            _notify(app.student.user, 'Application Status Updated',
                    f"Your application for '{app.job.title}' is now: {new_status.replace('_', ' ').title()}.")
        return Response(ApplicationSerializer(app).data)


class RecruiterScheduleInterviewView(APIView):
    permission_classes = [IsAuthenticated, IsRecruiter]

    def post(self, request, pk):
        app = get_object_or_404(Application, pk=pk, job__recruiter=request.user)
        s = InterviewSerializer(data=request.data)
        if s.is_valid():
            interview = s.save(application=app)
            app.status = 'interview'
            app.save()
            _notify(app.student.user, 'Interview Scheduled',
                    f"Interview for '{app.job.title}' scheduled on {interview.scheduled_at}. "
                    f"Link: {interview.meeting_link or interview.venue or 'TBD'}.")
            return Response(InterviewSerializer(interview).data, status=status.HTTP_201_CREATED)
        return Response(s.errors, status=status.HTTP_400_BAD_REQUEST)


class RecruiterDashboardView(APIView):
    permission_classes = [IsAuthenticated, IsRecruiter]

    def get(self, request):
        jobs = Job.objects.filter(recruiter=request.user)
        all_apps = Application.objects.filter(job__recruiter=request.user)
        return Response({
            'total_jobs': jobs.count(),
            'active_jobs': jobs.filter(status='published').count(),
            'pending_jobs': jobs.filter(status='pending').count(),
            'draft_jobs': jobs.filter(status='draft').count(),
            'total_applications': all_apps.count(),
            'under_review': all_apps.filter(status='under_review').count(),
            'shortlisted': all_apps.filter(status='shortlisted').count(),
            'interview': all_apps.filter(status='interview').count(),
            'selected': all_apps.filter(status='selected').count(),
            'unread_notifications': request.user.notifications.filter(is_read=False).count(),
        })


class RecruiterNotificationsView(APIView):
    permission_classes = [IsAuthenticated, IsRecruiter]

    def get(self, request):
        qs = request.user.notifications.all().order_by('-created_at')
        paginator = StandardPagination()
        result = paginator.paginate_queryset(qs, request)
        return paginator.get_paginated_response(NotificationSerializer(result, many=True).data)


# ══════════════════════════════════════════════
# COORDINATOR VIEWS
# ══════════════════════════════════════════════
class CoordinatorProfileView(APIView):
    permission_classes = [IsAuthenticated, IsCoordinator]

    def get(self, request):
        profile = get_object_or_404(CoordinatorProfile, user=request.user)
        return Response(CoordinatorProfileSerializer(profile).data)

    def put(self, request):
        profile = get_object_or_404(CoordinatorProfile, user=request.user)
        s = CoordinatorProfileSerializer(profile, data=request.data, partial=True)
        if s.is_valid():
            s.save()
            return Response(s.data)
        return Response(s.errors, status=status.HTTP_400_BAD_REQUEST)


class CoordinatorStudentListView(APIView):
    permission_classes = [IsAuthenticated, IsCoordinator]

    def get(self, request):
        qs = StudentProfile.objects.select_related('user').all()
        for param in ['college', 'course', 'graduation_year']:
            val = request.query_params.get(param)
            if val:
                qs = qs.filter(**{param: val}) if param != 'college' else qs.filter(college__icontains=val)
        search = request.query_params.get('search')
        if search:
            qs = qs.filter(
                Q(user__first_name__icontains=search) | Q(user__last_name__icontains=search) |
                Q(user__email__icontains=search)
            )
        paginator = StandardPagination()
        result = paginator.paginate_queryset(qs, request)
        return paginator.get_paginated_response(StudentProfileSerializer(result, many=True, context={'request': request}).data)


class CoordinatorStudentDetailView(APIView):
    permission_classes = [IsAuthenticated, IsCoordinator]

    def get(self, request, pk):
        student = get_object_or_404(StudentProfile, pk=pk)
        return Response(StudentProfileSerializer(student, context={'request': request}).data)


class CoordinatorCompanyListView(APIView):
    permission_classes = [IsAuthenticated, IsCoordinator]

    def get(self, request):
        qs = CompanyProfile.objects.select_related('user').all()
        is_verified = request.query_params.get('is_verified')
        search = request.query_params.get('search')
        if is_verified is not None:
            qs = qs.filter(is_verified=is_verified.lower() == 'true')
        if search:
            qs = qs.filter(Q(company_name__icontains=search) | Q(industry__icontains=search))
        paginator = StandardPagination()
        result = paginator.paginate_queryset(qs, request)
        return paginator.get_paginated_response(CompanyProfileSerializer(result, many=True).data)


class CoordinatorCompanyVerifyView(APIView):
    permission_classes = [IsAuthenticated, IsCoordinator]

    def put(self, request, pk):
        company = get_object_or_404(CompanyProfile, pk=pk)
        is_verified = request.data.get('is_verified')
        if is_verified is None:
            return Response({'error': 'is_verified required.'}, status=status.HTTP_400_BAD_REQUEST)
        company.is_verified = bool(is_verified)
        company.save()
        verb = 'verified' if company.is_verified else 'unverified'
        _notify(company.user, f'Company {verb.title()}',
                f"Your company '{company.company_name}' has been {verb} by the Placement Coordinator.")
        return Response(CompanyProfileSerializer(company).data)

    patch = put


class CoordinatorJobListView(APIView):
    permission_classes = [IsAuthenticated, IsCoordinator]

    def get(self, request):
        qs = Job.objects.all().order_by('-created_at')
        status_filter = request.query_params.get('status')
        search = request.query_params.get('search')
        if status_filter:
            qs = qs.filter(status=status_filter)
        if search:
            qs = qs.filter(Q(title__icontains=search) | Q(description__icontains=search))
        paginator = StandardPagination()
        result = paginator.paginate_queryset(qs, request)
        return paginator.get_paginated_response(JobSerializer(result, many=True, context={'request': request}).data)


class CoordinatorJobApproveView(APIView):
    permission_classes = [IsAuthenticated, IsCoordinator]

    def put(self, request, pk):
        job = get_object_or_404(Job, pk=pk)
        if job.status not in ('pending', 'draft'):
            return Response({'error': 'Only pending or draft jobs can be approved.'}, status=status.HTTP_400_BAD_REQUEST)
        job.status = 'published'
        job.save()
        _notify(job.recruiter, 'Job Approved',
                f"Your job '{job.title}' has been approved and is now published.")
        return Response(JobSerializer(job, context={'request': request}).data)


class CoordinatorJobRejectView(APIView):
    permission_classes = [IsAuthenticated, IsCoordinator]

    def put(self, request, pk):
        job = get_object_or_404(Job, pk=pk)
        if job.status not in ('pending', 'published'):
            return Response({'error': 'Only pending or published jobs can be rejected or unpublished.'}, status=status.HTTP_400_BAD_REQUEST)
        job.status = 'draft'
        job.save()
        reason = request.data.get('reason', 'No reason provided.')
        _notify(job.recruiter, 'Job Rejected',
                f"Your job '{job.title}' was rejected. Reason: {reason}")
        return Response(JobSerializer(job, context={'request': request}).data)


class CoordinatorPlacementDriveListCreateView(APIView):
    permission_classes = [IsAuthenticated, IsCoordinator]

    def get(self, request):
        qs = PlacementDrive.objects.all().order_by('-start_date')
        paginator = StandardPagination()
        result = paginator.paginate_queryset(qs, request)
        return paginator.get_paginated_response(PlacementDriveSerializer(result, many=True).data)

    def post(self, request):
        s = PlacementDriveSerializer(data=request.data)
        if s.is_valid():
            s.save(coordinator=request.user)
            return Response(s.data, status=status.HTTP_201_CREATED)
        return Response(s.errors, status=status.HTTP_400_BAD_REQUEST)


class CoordinatorPlacementDriveDetailView(APIView):
    permission_classes = [IsAuthenticated, IsCoordinator]

    def _get(self, pk):
        return get_object_or_404(PlacementDrive, pk=pk)

    def get(self, request, pk):
        return Response(PlacementDriveSerializer(self._get(pk)).data)

    def put(self, request, pk):
        drive = self._get(pk)
        s = PlacementDriveSerializer(drive, data=request.data, partial=True)
        if s.is_valid():
            s.save()
            return Response(s.data)
        return Response(s.errors, status=status.HTTP_400_BAD_REQUEST)

    def delete(self, request, pk):
        self._get(pk).delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class CoordinatorApplicationListView(APIView):
    permission_classes = [IsAuthenticated, IsCoordinator]

    def get(self, request):
        qs = Application.objects.select_related('student__user', 'job__recruiter').all().order_by('-applied_at')
        status_filter = request.query_params.get('status')
        if status_filter:
            qs = qs.filter(status=status_filter)
        paginator = StandardPagination()
        result = paginator.paginate_queryset(qs, request)
        return paginator.get_paginated_response(ApplicationSerializer(result, many=True).data)


class CoordinatorDashboardView(APIView):
    permission_classes = [IsAuthenticated, IsCoordinator]

    def get(self, request):
        return Response({
            'total_students': StudentProfile.objects.count(),
            'total_companies': CompanyProfile.objects.count(),
            'verified_companies': CompanyProfile.objects.filter(is_verified=True).count(),
            'pending_companies': CompanyProfile.objects.filter(is_verified=False).count(),
            'total_jobs': Job.objects.count(),
            'pending_jobs': Job.objects.filter(status='pending').count(),
            'published_jobs': Job.objects.filter(status='published').count(),
            'total_applications': Application.objects.count(),
            'placements': Application.objects.filter(status='selected').count(),
            'total_drives': PlacementDrive.objects.count(),
            'active_drives': PlacementDrive.objects.filter(is_active=True).count(),
            'unread_notifications': request.user.notifications.filter(is_read=False).count(),
        })


class CoordinatorRunMatchingView(APIView):
    permission_classes = [IsAuthenticated, IsCoordinator]

    def post(self, request):
        student_id = request.data.get('student_id')
        job_id = request.data.get('job_id')
        students = StudentProfile.objects.prefetch_related('skills__skill').all()
        jobs = Job.objects.filter(status='published').prefetch_related('required_skills')
        if student_id:
            students = students.filter(pk=student_id)
        if job_id:
            jobs = jobs.filter(pk=job_id)
        count = 0
        for student in students:
            for job in jobs:
                data = compute_match_score(student, job)
                MatchResult.objects.update_or_create(
                    student=student, job=job,
                    defaults={'score': data['score'], 'matched_skills': data['matched_skills'],
                              'missing_skills': data['missing_skills'], 'explanation': data['explanation']},
                )
                count += 1
        return Response({'message': f'Bulk matching complete. {count} pairs processed.'})


class CoordinatorNotificationsView(APIView):
    permission_classes = [IsAuthenticated, IsCoordinator]

    def get(self, request):
        qs = request.user.notifications.all()
        paginator = StandardPagination()
        result = paginator.paginate_queryset(qs, request)
        return paginator.get_paginated_response(NotificationSerializer(result, many=True).data)


class CoordinatorSendNotificationView(APIView):
    permission_classes = [IsAuthenticated, IsCoordinator]

    def post(self, request):
        title = request.data.get('title', 'Campus Announcement')
        message = request.data.get('message', '')
        role = request.data.get('role', 'all')
        if not message:
            return Response({'error': 'Message required.'}, status=status.HTTP_400_BAD_REQUEST)
        users = User.objects.all() if role == 'all' else User.objects.filter(role=role)
        Notification.objects.bulk_create([
            Notification(user=u, title=title, message=message) for u in users
        ])
        return Response({'message': f'Sent to {users.count()} user(s).'})


class CoordinatorNotificationMarkReadView(APIView):
    permission_classes = [IsAuthenticated, IsCoordinator]

    def post(self, request, pk):
        notif = get_object_or_404(Notification, pk=pk, user=request.user)
        notif.is_read = True
        notif.save()
        return Response({'message': 'Marked as read.'})


# ══════════════════════════════════════════════
# GENERIC NOTIFICATIONS
# ══════════════════════════════════════════════
class NotificationMarkReadView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        notif = get_object_or_404(Notification, pk=pk, user=request.user)
        notif.is_read = True
        notif.save()
        return Response({'message': 'Marked as read.'})


class NotificationMarkAllReadView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        updated = request.user.notifications.filter(is_read=False).update(is_read=True)
        return Response({'message': f'{updated} notification(s) marked as read.'})


# ══════════════════════════════════════════════
# SITE ADMIN API VIEWS (requires is_staff=True)
# ══════════════════════════════════════════════
class AdminDashboardView(APIView):
    """GET /api/admin/dashboard/ — platform-wide statistics."""
    permission_classes = [IsAuthenticated, IsAdminUser]

    def get(self, request):
        return Response({
            'total_users': User.objects.count(),
            'students': User.objects.filter(role='student').count(),
            'recruiters': User.objects.filter(role='recruiter').count(),
            'coordinators': User.objects.filter(role='coordinator').count(),
            'total_jobs': Job.objects.count(),
            'published_jobs': Job.objects.filter(status='published').count(),
            'pending_jobs': Job.objects.filter(status='pending').count(),
            'total_applications': Application.objects.count(),
            'selected': Application.objects.filter(status='selected').count(),
            'total_drives': PlacementDrive.objects.count(),
            'pending_companies': CompanyProfile.objects.filter(is_verified=False).count(),
            'total_skills': Skill.objects.count(),
        })


class AdminUserListView(APIView):
    """GET /api/admin/users/ — list all users with profiles."""
    permission_classes = [IsAuthenticated]

    def get(self, request):
        if not (request.user.is_staff or request.user.is_superuser):
            return Response({'error': 'Admin access required.'}, status=status.HTTP_403_FORBIDDEN)

        role = request.query_params.get('role', '')
        search = request.query_params.get('search', '')
        qs = User.objects.all().order_by('-date_joined')
        if role:
            qs = qs.filter(role=role)
        if search:
            qs = qs.filter(
                Q(email__icontains=search) |
                Q(first_name__icontains=search) |
                Q(last_name__icontains=search) |
                Q(username__icontains=search)
            )
        paginator = StandardPagination()
        page = paginator.paginate_queryset(qs, request)
        return paginator.get_paginated_response(UserSerializer(page, many=True, context={'request': request}).data)


class AdminUserDetailView(APIView):
    """GET/PATCH/DELETE /api/admin/users/<pk>/"""
    permission_classes = [IsAuthenticated]

    def _check(self, request):
        if not (request.user.is_staff or request.user.is_superuser):
            return Response({'error': 'Admin access required.'}, status=status.HTTP_403_FORBIDDEN)
        return None

    def get(self, request, pk):
        err = self._check(request)
        if err: return err
        user = get_object_or_404(User, pk=pk)
        return Response(UserSerializer(user, context={'request': request}).data)

    def patch(self, request, pk):
        err = self._check(request)
        if err: return err
        user = get_object_or_404(User, pk=pk)
        # Allow updating: is_active, is_staff, role
        allowed = ['is_active', 'is_staff', 'first_name', 'last_name']
        for field in allowed:
            if field in request.data:
                setattr(user, field, request.data[field])
        if 'password' in request.data and request.data['password']:
            user.set_password(request.data['password'])
        user.save()
        return Response(UserSerializer(user, context={'request': request}).data)

    def delete(self, request, pk):
        err = self._check(request)
        if err: return err
        user = get_object_or_404(User, pk=pk)
        if user == request.user:
            return Response({'error': 'Cannot delete your own account.'}, status=status.HTTP_400_BAD_REQUEST)
        user.delete()
        return Response({'message': 'User deleted.'}, status=status.HTTP_204_NO_CONTENT)


class AdminCreateUserView(APIView):
    """POST /api/admin/users/create/ — admin creates any user including coordinator."""
    permission_classes = [IsAuthenticated]

    def post(self, request):
        if not (request.user.is_staff or request.user.is_superuser):
            return Response({'error': 'Admin access required.'}, status=status.HTTP_403_FORBIDDEN)

        data = request.data.copy()
        role = data.get('role', 'student')

        # Admin can create coordinator accounts
        email = data.get('email', '').strip().lower()
        if not email:
            return Response({'error': 'Email is required.'}, status=status.HTTP_400_BAD_REQUEST)
        if User.objects.filter(email__iexact=email).exists():
            return Response({'error': 'Email already exists.'}, status=status.HTTP_400_BAD_REQUEST)

        password = data.get('password', '')
        if not password or len(password) < 8:
            return Response({'error': 'Password must be at least 8 characters.'}, status=status.HTTP_400_BAD_REQUEST)

        # Generate username from email
        base = email.split('@')[0]
        base = ''.join(c for c in base if c.isalnum() or c == '_') or 'user'
        username, counter = base, 1
        while User.objects.filter(username=username).exists():
            username = f'{base}_{counter}'; counter += 1

        user = User(
            email=email,
            username=username,
            first_name=data.get('first_name', ''),
            last_name=data.get('last_name', ''),
            role=role,
            is_staff=data.get('is_staff', False),
        )
        user.set_password(password)
        user.save()

        if role == 'student':
            StudentProfile.objects.create(
                user=user,
                college=data.get('college', ''),
                course=data.get('course', ''),
                graduation_year=int(data.get('graduation_year', 2026)),
            )
        elif role == 'recruiter':
            CompanyProfile.objects.create(
                user=user,
                company_name=data.get('company_name', f'{user.first_name or "Company"} Ltd'),
                website=data.get('website', ''),
                is_verified=data.get('is_verified', False),
            )
        elif role == 'coordinator':
            CoordinatorProfile.objects.create(
                user=user,
                institution=data.get('institution', ''),
                department=data.get('department', ''),
            )

        return Response(UserSerializer(user, context={'request': request}).data, status=status.HTTP_201_CREATED)


class AdminSkillListCreateView(APIView):
    """GET /api/admin/skills/ — list skills; POST — create skill."""
    permission_classes = [IsAuthenticated]

    def get(self, request):
        if not (request.user.is_staff or request.user.is_superuser):
            return Response({'error': 'Admin access required.'}, status=status.HTTP_403_FORBIDDEN)
        skills = Skill.objects.all().order_by('name')
        return Response(SkillSerializer(skills, many=True).data)

    def post(self, request):
        if not (request.user.is_staff or request.user.is_superuser):
            return Response({'error': 'Admin access required.'}, status=status.HTTP_403_FORBIDDEN)
        s = SkillSerializer(data=request.data)
        if s.is_valid():
            s.save()
            return Response(s.data, status=status.HTTP_201_CREATED)
        return Response(s.errors, status=status.HTTP_400_BAD_REQUEST)


class AdminSkillDeleteView(APIView):
    permission_classes = [IsAuthenticated]

    def delete(self, request, pk):
        if not (request.user.is_staff or request.user.is_superuser):
            return Response({'error': 'Admin access required.'}, status=status.HTTP_403_FORBIDDEN)
        skill = get_object_or_404(Skill, pk=pk)
        skill.delete()
        return Response({'message': 'Skill deleted.'}, status=status.HTTP_204_NO_CONTENT)


class AdminJobListView(APIView):
    """GET /api/admin/jobs/ — all jobs across all recruiters."""
    permission_classes = [IsAuthenticated]

    def get(self, request):
        if not (request.user.is_staff or request.user.is_superuser):
            return Response({'error': 'Admin access required.'}, status=status.HTTP_403_FORBIDDEN)
        qs = Job.objects.all().order_by('-created_at')
        status_filter = request.query_params.get('status', '')
        if status_filter:
            qs = qs.filter(status=status_filter)
        paginator = StandardPagination()
        page = paginator.paginate_queryset(qs, request)
        return paginator.get_paginated_response(JobSerializer(page, many=True, context={'request': request}).data)


class AdminCompanyListView(APIView):
    """GET /api/admin/companies/ — all companies; PATCH verify."""
    permission_classes = [IsAuthenticated]

    def get(self, request):
        if not (request.user.is_staff or request.user.is_superuser):
            return Response({'error': 'Admin access required.'}, status=status.HTTP_403_FORBIDDEN)
        qs = CompanyProfile.objects.all().order_by('company_name')
        return Response(CompanyProfileSerializer(qs, many=True).data)


class AdminCompanyVerifyView(APIView):
    permission_classes = [IsAuthenticated]

    def patch(self, request, pk):
        if not (request.user.is_staff or request.user.is_superuser):
            return Response({'error': 'Admin access required.'}, status=status.HTTP_403_FORBIDDEN)
        company = get_object_or_404(CompanyProfile, pk=pk)
        company.is_verified = request.data.get('is_verified', True)
        company.save()
        _notify(company.user,
                'Company Verified' if company.is_verified else 'Verification Revoked',
                'Your company account has been verified by the administrator. You can now log in.' if company.is_verified else 'Your company verification was revoked.')
        return Response(CompanyProfileSerializer(company).data)
