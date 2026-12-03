from django.contrib import admin
from django.contrib.auth.admin import UserAdmin

from .models import (
    User,
    StudentProfile,
    CompanyProfile,
    CoordinatorProfile,
    Skill,
    StudentSkill,
    Project,
    Job,
    Application,
    Interview,
    PlacementDrive,
    MatchResult,
    LearningPlan,
    Notification,
)


# Custom User Admin
@admin.register(User)
class CustomUserAdmin(UserAdmin):
    list_display = (
        'id',
        'email',
        'username',
        'role',
        'is_staff',
        'is_active',
    )

    list_filter = ('role', 'is_staff', 'is_active')

    search_fields = ('email', 'username')

    ordering = ('id',)


# Student Management
@admin.register(StudentProfile)
class StudentProfileAdmin(admin.ModelAdmin):
    list_display = ('id', 'user', 'college', 'course', 'graduation_year')
    search_fields = ('user__email', 'college', 'course')


# Company Management
@admin.register(CompanyProfile)
class CompanyProfileAdmin(admin.ModelAdmin):
    list_display = ('id', 'company_name', 'user', 'is_verified')
    list_filter = ('is_verified',)
    search_fields = ('company_name', 'user__email')


# Coordinator Management
@admin.register(CoordinatorProfile)
class CoordinatorProfileAdmin(admin.ModelAdmin):
    list_display = ('id', 'user', 'institution', 'department')
    search_fields = ('user__email', 'institution')


# Skill Management
@admin.register(Skill)
class SkillAdmin(admin.ModelAdmin):
    list_display = ('id', 'name')
    search_fields = ('name',)


@admin.register(StudentSkill)
class StudentSkillAdmin(admin.ModelAdmin):
    list_display = ('id', 'student', 'skill', 'level')
    list_filter = ('level',)


# Project Management
@admin.register(Project)
class ProjectAdmin(admin.ModelAdmin):
    list_display = ('id', 'title', 'student', 'created_at')
    search_fields = ('title', 'student__user__email')


# Job Management
@admin.register(Job)
class JobAdmin(admin.ModelAdmin):
    list_display = ('id', 'title', 'recruiter', 'employment_type', 'status')
    list_filter = ('status', 'employment_type')
    search_fields = ('title', 'recruiter__email')


# Application Management
@admin.register(Application)
class ApplicationAdmin(admin.ModelAdmin):
    list_display = ('id', 'student', 'job', 'status', 'applied_at')
    list_filter = ('status',)
    search_fields = ('student__user__email', 'job__title')


# Interview Management
@admin.register(Interview)
class InterviewAdmin(admin.ModelAdmin):
    list_display = ('id', 'application', 'scheduled_at')


# Placement Drive Management
@admin.register(PlacementDrive)
class PlacementDriveAdmin(admin.ModelAdmin):
    list_display = ('id', 'title', 'coordinator', 'start_date', 'end_date')


# AI Matching Results
@admin.register(MatchResult)
class MatchResultAdmin(admin.ModelAdmin):
    list_display = ('id', 'student', 'job', 'score', 'created_at')


# Learning Plans
@admin.register(LearningPlan)
class LearningPlanAdmin(admin.ModelAdmin):
    list_display = ('id', 'student', 'title', 'progress')


# Notifications
@admin.register(Notification)
class NotificationAdmin(admin.ModelAdmin):
    list_display = ('id', 'user', 'title', 'is_read', 'created_at')
    list_filter = ('is_read',)