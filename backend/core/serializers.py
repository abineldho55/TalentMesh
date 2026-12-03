"""
TalentMesh — Core Serializers
Full DRF serializers for all models.
"""
from django.conf import settings
from django.contrib.auth import get_user_model
from rest_framework import serializers
from .models import (
    StudentProfile, CompanyProfile, CoordinatorProfile,
    Skill, StudentSkill, Project, Job, Application, Interview,
    PlacementDrive, MatchResult, LearningPlan, Notification,
)

User = get_user_model()


# ══════════════════════════════════════════════
# AUTH
# ══════════════════════════════════════════════
class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=6)
    confirm_password = serializers.CharField(write_only=True)

    class Meta:
        model = User
        fields = ['id', 'first_name', 'last_name', 'username', 'email',
                  'password', 'confirm_password', 'role']
        extra_kwargs = {'username': {'required': False, 'allow_blank': True}}

    def validate_email(self, value):
        if User.objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError("This email is already registered.")
        return value.lower()

    def validate(self, data):
        if data['password'] != data['confirm_password']:
            raise serializers.ValidationError({'confirm_password': 'Passwords do not match.'})

        # Coordinator accounts require valid institutional authorization code
        if data.get('role') == 'coordinator':
            invite_code = (self.initial_data.get('invite_code') or '').strip()
            valid_code = getattr(settings, 'COORDINATOR_INVITE_CODE', 'COORD-2026')
            if invite_code != valid_code:
                raise serializers.ValidationError({
                    'invite_code': f'Invalid coordinator authorization code. Please enter the valid institutional access code ({valid_code}).'
                })

        # Auto-generate unique username from email
        username = data.get('username', '').strip()
        if not username:
            base = data.get('email', '').split('@')[0]
            base = ''.join(c for c in base if c.isalnum() or c == '_') or 'user'
            candidate, counter = base, 1
            while User.objects.filter(username=candidate).exists():
                candidate = f"{base}_{counter}"; counter += 1
            data['username'] = candidate
        return data

    def create(self, validated_data):
        validated_data.pop('confirm_password')
        password = validated_data.pop('password')
        role = validated_data.get('role', 'student')
        init = getattr(self, 'initial_data', {}) or {}

        user = User(**validated_data)
        user.set_password(password)
        user.save()

        if role == 'student':
            raw_cgpa = init.get('cgpa')
            cgpa_val = None
            if raw_cgpa not in (None, ''):
                try:
                    cgpa_val = round(float(raw_cgpa), 2)
                except (ValueError, TypeError):
                    cgpa_val = None

            StudentProfile.objects.create(
                user=user,
                college=init.get('college', 'University'),
                course=init.get('course', 'Computer Science'),
                graduation_year=int(init.get('graduation_year', 2026)),
                cgpa=cgpa_val,
                phone=init.get('phone', ''),
            )
        elif role == 'recruiter':
            CompanyProfile.objects.create(
                user=user,
                company_name=init.get('company_name', f"{user.first_name or 'Company'} Ltd"),
                website=init.get('website', ''),
            )
        elif role == 'coordinator':
            CoordinatorProfile.objects.create(
                user=user,
                institution=init.get('institution', 'Central University'),
                department=init.get('department', 'Placement Cell'),
            )
        return user


class UserSerializer(serializers.ModelSerializer):
    profile = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = ['id', 'first_name', 'last_name', 'username', 'email',
                  'role', 'is_staff', 'is_superuser', 'profile']
        read_only_fields = fields

    def get_profile(self, obj):
        try:
            if obj.role == 'student':
                return StudentProfileSerializer(obj.student_profile, context=self.context).data
            elif obj.role == 'recruiter':
                return CompanyProfileSerializer(obj.company_profile).data
            elif obj.role == 'coordinator':
                return CoordinatorProfileSerializer(obj.coordinator_profile).data
        except Exception:
            pass
        return None


# ══════════════════════════════════════════════
# SKILLS
# ══════════════════════════════════════════════
class SkillSerializer(serializers.ModelSerializer):
    class Meta:
        model = Skill
        fields = ['id', 'name']


class StudentSkillSerializer(serializers.ModelSerializer):
    skill_name = serializers.CharField(source='skill.name', read_only=True)
    skill_id = serializers.PrimaryKeyRelatedField(
        queryset=Skill.objects.all(), source='skill', write_only=True
    )

    class Meta:
        model = StudentSkill
        fields = ['id', 'skill_id', 'skill_name', 'level']


# ══════════════════════════════════════════════
# PROJECT
# ══════════════════════════════════════════════
class ProjectSerializer(serializers.ModelSerializer):
    class Meta:
        model = Project
        fields = ['id', 'title', 'description', 'technologies', 'project_url', 'github_url', 'created_at']
        read_only_fields = ['id', 'created_at']


# ══════════════════════════════════════════════
# PROFILES
# ══════════════════════════════════════════════
class StudentProfileSerializer(serializers.ModelSerializer):
    skills = StudentSkillSerializer(many=True, read_only=True)
    projects = ProjectSerializer(many=True, read_only=True)
    email = serializers.EmailField(source='user.email', read_only=True)
    full_name = serializers.SerializerMethodField()
    resume_url = serializers.SerializerMethodField()

    class Meta:
        model = StudentProfile
        fields = [
            'id', 'email', 'full_name', 'college', 'course', 'graduation_year',
            'phone', 'bio', 'cgpa', 'linkedin_url', 'github_url', 'avatar_url',
            'resume', 'resume_url', 'parsed_resume_text', 'skills', 'projects',
        ]
        read_only_fields = ['id', 'email', 'full_name', 'resume_url', 'parsed_resume_text']
        extra_kwargs = {'resume': {'write_only': True, 'required': False}}

    def validate_phone(self, value):
        if value:
            clean_phone = value.strip()
            if not clean_phone.isdigit():
                raise serializers.ValidationError("Phone number must contain numbers only.")
            if len(clean_phone) < 10:
                raise serializers.ValidationError("Phone number must be at least 10 digits.")
            return clean_phone
        return value

    def get_full_name(self, obj):
        return f"{obj.user.first_name} {obj.user.last_name}".strip()

    def get_resume_url(self, obj):
        if obj.resume:
            request = self.context.get('request')
            return request.build_absolute_uri(obj.resume.url) if request else obj.resume.url
        return None


class CompanyProfileSerializer(serializers.ModelSerializer):
    email = serializers.EmailField(source='user.email', read_only=True)
    recruiter_name = serializers.SerializerMethodField()

    class Meta:
        model = CompanyProfile
        fields = ['id', 'email', 'recruiter_name', 'company_name', 'website',
                  'description', 'industry', 'location', 'is_verified']
        read_only_fields = ['id', 'email', 'recruiter_name', 'is_verified']

    def get_recruiter_name(self, obj):
        return f"{obj.user.first_name} {obj.user.last_name}".strip() or obj.user.username


class CoordinatorProfileSerializer(serializers.ModelSerializer):
    email = serializers.EmailField(source='user.email', read_only=True)
    full_name = serializers.SerializerMethodField()

    class Meta:
        model = CoordinatorProfile
        fields = ['id', 'email', 'full_name', 'institution', 'department']
        read_only_fields = ['id', 'email', 'full_name']

    def get_full_name(self, obj):
        return f"{obj.user.first_name} {obj.user.last_name}".strip()


# ══════════════════════════════════════════════
# JOB
# ══════════════════════════════════════════════
class JobSerializer(serializers.ModelSerializer):
    required_skills = SkillSerializer(many=True, read_only=True)
    required_skill_ids = serializers.PrimaryKeyRelatedField(
        queryset=Skill.objects.all(), many=True, write_only=True,
        source='required_skills', required=False,
    )
    recruiter_name = serializers.SerializerMethodField()
    company_name = serializers.SerializerMethodField()

    class Meta:
        model = Job
        fields = [
            'id', 'recruiter', 'recruiter_name', 'company_name',
            'title', 'description', 'location', 'employment_type',
            'salary', 'minimum_cgpa', 'eligible_courses',
            'required_skills', 'required_skill_ids',
            'application_deadline', 'status', 'created_at', 'updated_at',
        ]
        read_only_fields = ['id', 'recruiter', 'recruiter_name', 'company_name', 'status', 'created_at', 'updated_at']

    def get_recruiter_name(self, obj):
        return f"{obj.recruiter.first_name} {obj.recruiter.last_name}".strip()

    def get_company_name(self, obj):
        try:
            return obj.recruiter.company_profile.company_name
        except Exception:
            return ''


# ══════════════════════════════════════════════
# INTERVIEW
# ══════════════════════════════════════════════
class InterviewSerializer(serializers.ModelSerializer):
    # meeting_link: accept plain URLs (auto-prefix https://) and store them
    meeting_link = serializers.CharField(required=False, allow_blank=True, default='')

    class Meta:
        model = Interview
        fields = ['id', 'application', 'scheduled_at', 'meeting_link', 'venue', 'notes', 'created_at']
        # 'application' is supplied by the view via s.save(application=app), not from the POST body
        read_only_fields = ['id', 'application', 'created_at']

    def validate_meeting_link(self, value):
        """Auto-prefix https:// if the user typed a bare domain."""
        value = value.strip()
        if value and not value.startswith(('http://', 'https://')):
            value = 'https://' + value
        return value


# ══════════════════════════════════════════════
# APPLICATION
# ══════════════════════════════════════════════
class ApplicationSerializer(serializers.ModelSerializer):
    student_name = serializers.SerializerMethodField()
    student_email = serializers.SerializerMethodField()
    student_college = serializers.SerializerMethodField()
    job_title = serializers.CharField(source='job.title', read_only=True)
    job_company = serializers.SerializerMethodField()
    job_location = serializers.CharField(source='job.location', read_only=True)
    job_employment_type = serializers.CharField(source='job.employment_type', read_only=True)
    job_salary = serializers.CharField(source='job.salary', read_only=True)
    latest_interview = serializers.SerializerMethodField()
    interviews = InterviewSerializer(many=True, read_only=True)

    class Meta:
        model = Application
        fields = [
            'id', 'student', 'student_name', 'student_email', 'student_college',
            'job', 'job_title', 'job_company', 'job_location', 'job_employment_type', 'job_salary',
            'status', 'applied_at', 'updated_at', 'cover_note',
            'latest_interview', 'interviews',
        ]
        read_only_fields = [
            'id', 'student', 'student_name', 'student_email', 'student_college',
            'job_title', 'job_company', 'job_location', 'job_employment_type', 'job_salary',
            'status', 'applied_at', 'updated_at',
            'latest_interview', 'interviews',
        ]

    def get_student_name(self, obj):
        return f"{obj.student.user.first_name} {obj.student.user.last_name}".strip()

    def get_student_email(self, obj):
        return obj.student.user.email

    def get_student_college(self, obj):
        return obj.student.college

    def get_job_company(self, obj):
        try:
            return obj.job.recruiter.company_profile.company_name
        except Exception:
            return ''

    def get_latest_interview(self, obj):
        iv = obj.interviews.order_by('-scheduled_at').first()
        if iv:
            return InterviewSerializer(iv).data
        return None


# ══════════════════════════════════════════════
# PLACEMENT DRIVE
# ══════════════════════════════════════════════
class PlacementDriveSerializer(serializers.ModelSerializer):
    companies = CompanyProfileSerializer(many=True, read_only=True)
    company_ids = serializers.PrimaryKeyRelatedField(
        queryset=CompanyProfile.objects.all(), many=True,
        write_only=True, source='companies', required=False,
    )
    coordinator_name = serializers.SerializerMethodField()

    class Meta:
        model = PlacementDrive
        fields = ['id', 'coordinator', 'coordinator_name', 'title', 'description',
                  'start_date', 'end_date', 'venue', 'companies', 'company_ids', 'is_active', 'created_at']
        read_only_fields = ['id', 'coordinator', 'coordinator_name', 'created_at']

    def get_coordinator_name(self, obj):
        return f"{obj.coordinator.first_name} {obj.coordinator.last_name}".strip()


# ══════════════════════════════════════════════
# MATCH RESULT
# ══════════════════════════════════════════════
class MatchResultSerializer(serializers.ModelSerializer):
    job_title = serializers.CharField(source='job.title', read_only=True)
    job_company = serializers.SerializerMethodField()
    job_location = serializers.CharField(source='job.location', read_only=True)
    job_salary = serializers.CharField(source='job.salary', read_only=True)

    class Meta:
        model = MatchResult
        fields = ['id', 'student', 'job', 'job_title', 'job_company', 'job_location', 'job_salary',
                  'score', 'matched_skills', 'missing_skills', 'explanation', 'created_at', 'updated_at']
        read_only_fields = fields

    def get_job_company(self, obj):
        try:
            return obj.job.recruiter.company_profile.company_name
        except Exception:
            return ''


# ══════════════════════════════════════════════
# LEARNING PLAN
# ══════════════════════════════════════════════
class LearningPlanSerializer(serializers.ModelSerializer):
    class Meta:
        model = LearningPlan
        fields = ['id', 'student', 'title', 'description', 'target_job', 'progress', 'created_at']
        read_only_fields = ['id', 'student', 'created_at']


# ══════════════════════════════════════════════
# NOTIFICATION
# ══════════════════════════════════════════════
class NotificationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Notification
        fields = ['id', 'user', 'title', 'message', 'is_read', 'created_at', 'link']
        read_only_fields = ['id', 'user', 'created_at']
