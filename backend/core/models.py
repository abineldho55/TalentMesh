"""
TalentMesh — Core Models
All database tables for the campus recruitment platform.
Database: MySQL (utf8mb4) via Django ORM
"""
from django.db import models
from django.contrib.auth.models import AbstractUser


# ══════════════════════════════════════════════
# 1. CUSTOM USER MODEL
# ══════════════════════════════════════════════
class User(AbstractUser):
    ROLE_CHOICES = [
        ('student', 'Student'),
        ('recruiter', 'Recruiter'),
        ('coordinator', 'Coordinator'),
    ]
    email = models.EmailField(unique=True)
    role = models.CharField(max_length=20, choices=ROLE_CHOICES, default='student')

    USERNAME_FIELD = 'email'
    REQUIRED_FIELDS = ['username']

    def __str__(self):
        return self.email


# ══════════════════════════════════════════════
# 2. STUDENT PROFILE
# ══════════════════════════════════════════════
class StudentProfile(models.Model):
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name='student_profile')
    college = models.CharField(max_length=200)
    course = models.CharField(max_length=100)
    graduation_year = models.PositiveIntegerField(default=2026)
    phone = models.CharField(max_length=15, blank=True)
    bio = models.TextField(blank=True)
    cgpa = models.DecimalField(max_digits=4, decimal_places=2, null=True, blank=True)
    linkedin_url = models.URLField(blank=True)
    github_url = models.URLField(blank=True)
    avatar_url = models.URLField(blank=True)
    resume = models.FileField(upload_to='resumes/', blank=True, null=True)
    parsed_resume_text = models.TextField(blank=True)

    def __str__(self):
        return f"{self.user.email} — {self.college}"


# ══════════════════════════════════════════════
# 3. COMPANY / RECRUITER PROFILE
# ══════════════════════════════════════════════
class CompanyProfile(models.Model):
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name='company_profile')
    company_name = models.CharField(max_length=200)
    website = models.URLField(blank=True)
    description = models.TextField(blank=True)
    industry = models.CharField(max_length=100, blank=True)
    location = models.CharField(max_length=200, blank=True)
    is_verified = models.BooleanField(default=False)

    def __str__(self):
        return self.company_name


# ══════════════════════════════════════════════
# 4. COORDINATOR PROFILE
# ══════════════════════════════════════════════
class CoordinatorProfile(models.Model):
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name='coordinator_profile')
    institution = models.CharField(max_length=200)
    department = models.CharField(max_length=150)

    def __str__(self):
        return f"{self.user.email} — {self.institution}"


# ══════════════════════════════════════════════
# 5. SKILLS
# ══════════════════════════════════════════════
class Skill(models.Model):
    name = models.CharField(max_length=100, unique=True)

    def __str__(self):
        return self.name


class StudentSkill(models.Model):
    LEVEL_CHOICES = [
        ('beginner', 'Beginner'),
        ('intermediate', 'Intermediate'),
        ('advanced', 'Advanced'),
    ]
    student = models.ForeignKey(StudentProfile, on_delete=models.CASCADE, related_name='skills')
    skill = models.ForeignKey(Skill, on_delete=models.CASCADE)
    level = models.CharField(max_length=20, choices=LEVEL_CHOICES, default='beginner')

    class Meta:
        unique_together = ('student', 'skill')

    def __str__(self):
        return f"{self.student.user.email} → {self.skill.name} ({self.level})"


# ══════════════════════════════════════════════
# 6. STUDENT PROJECTS
# ══════════════════════════════════════════════
class Project(models.Model):
    student = models.ForeignKey(StudentProfile, on_delete=models.CASCADE, related_name='projects')
    title = models.CharField(max_length=200)
    description = models.TextField()
    technologies = models.CharField(max_length=300)
    project_url = models.URLField(blank=True)
    github_url = models.URLField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.title


# ══════════════════════════════════════════════
# 7. JOB POSTINGS
# ══════════════════════════════════════════════
class Job(models.Model):
    STATUS_CHOICES = [
        ('draft', 'Draft'),
        ('pending', 'Pending Approval'),
        ('published', 'Published'),
        ('closed', 'Closed'),
    ]
    EMPLOYMENT_CHOICES = [
        ('full_time', 'Full Time'),
        ('part_time', 'Part Time'),
        ('internship', 'Internship'),
    ]

    recruiter = models.ForeignKey(User, on_delete=models.CASCADE, related_name='jobs')
    title = models.CharField(max_length=200)
    description = models.TextField()
    location = models.CharField(max_length=200)
    employment_type = models.CharField(max_length=20, choices=EMPLOYMENT_CHOICES, default='full_time')
    salary = models.CharField(max_length=100, blank=True)
    minimum_cgpa = models.DecimalField(max_digits=4, decimal_places=2, null=True, blank=True)
    eligible_courses = models.JSONField(default=list, blank=True)
    required_skills = models.ManyToManyField(Skill, blank=True, related_name='jobs')
    application_deadline = models.DateField()
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='draft')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"{self.title} — {self.status}"


# ══════════════════════════════════════════════
# 8. JOB APPLICATIONS
# ══════════════════════════════════════════════
class Application(models.Model):
    STATUS_CHOICES = [
        ('applied', 'Applied'),
        ('under_review', 'Under Review'),
        ('shortlisted', 'Shortlisted'),
        ('interview', 'Interview'),
        ('selected', 'Selected'),
        ('rejected', 'Rejected'),
    ]
    student = models.ForeignKey(StudentProfile, on_delete=models.CASCADE, related_name='applications')
    job = models.ForeignKey(Job, on_delete=models.CASCADE, related_name='applications')
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='applied')
    applied_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    cover_note = models.TextField(blank=True)

    class Meta:
        unique_together = ('student', 'job')

    def __str__(self):
        return f"{self.student.user.email} → {self.job.title} [{self.status}]"


# ══════════════════════════════════════════════
# 9. INTERVIEW SCHEDULE
# ══════════════════════════════════════════════
class Interview(models.Model):
    application = models.ForeignKey(Application, on_delete=models.CASCADE, related_name='interviews')
    scheduled_at = models.DateTimeField()
    meeting_link = models.URLField(blank=True)
    venue = models.CharField(max_length=300, blank=True)
    notes = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"Interview: {self.application}"


# ══════════════════════════════════════════════
# 10. PLACEMENT DRIVES
# ══════════════════════════════════════════════
class PlacementDrive(models.Model):
    coordinator = models.ForeignKey(User, on_delete=models.CASCADE, related_name='placement_drives')
    title = models.CharField(max_length=200)
    description = models.TextField(blank=True)
    start_date = models.DateField()
    end_date = models.DateField()
    venue = models.CharField(max_length=300, blank=True)
    companies = models.ManyToManyField(CompanyProfile, blank=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.title


# ══════════════════════════════════════════════
# 11. AI MATCH RESULTS
# ══════════════════════════════════════════════
class MatchResult(models.Model):
    student = models.ForeignKey(StudentProfile, on_delete=models.CASCADE, related_name='match_results')
    job = models.ForeignKey(Job, on_delete=models.CASCADE, related_name='match_results')
    score = models.FloatField(default=0)
    matched_skills = models.JSONField(default=list)
    missing_skills = models.JSONField(default=list)
    explanation = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = ('student', 'job')

    def __str__(self):
        return f"{self.student.user.email} ↔ {self.job.title}: {self.score:.1f}%"


# ══════════════════════════════════════════════
# 12. LEARNING PLANS
# ══════════════════════════════════════════════
class LearningPlan(models.Model):
    student = models.ForeignKey(StudentProfile, on_delete=models.CASCADE, related_name='learning_plans')
    title = models.CharField(max_length=200)
    description = models.TextField(blank=True)
    target_job = models.ForeignKey(Job, on_delete=models.SET_NULL, null=True, blank=True)
    progress = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.title


# ══════════════════════════════════════════════
# 13. NOTIFICATIONS
# ══════════════════════════════════════════════
class Notification(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='notifications')
    title = models.CharField(max_length=200)
    message = models.TextField()
    is_read = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    link = models.CharField(max_length=300, blank=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f"[{'✓' if self.is_read else '●'}] {self.title}"
