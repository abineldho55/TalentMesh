# TalentMesh — AI-Powered Campus Recruitment & Placement Platform

A modern, full-stack recruitment platform designed for educational institutions, corporate recruiters, and students. Built with **Django REST Framework (Python)**, **MySQL / SQLite**, and **React 18 + Bootstrap 5**.

---

## 🚀 Key Features

- **Three Role-Based Portals**:
  - **Student Portal**: Profile management, resume upload & parsing, AI job recommendations, skill gap analysis, application tracking.
  - **Recruiter Portal**: Post job openings, screen applicants, filter by AI match score, schedule interviews.
  - **Coordinator Portal**: Central placement administration, verify companies, approve job postings, organize campus drives, broadcast announcements.
- **AI Matching Engine**: Multi-factor scoring combining skill vector overlap, CGPA eligibility, and coursework relevance.
- **Modern Bootstrap 5 UI**: Clean, responsive, professional layout with zero preprocessor dependencies.

---

## 🛠️ Tech Stack

- **Backend**: Python 3, Django 5, Django REST Framework, SimpleJWT, MySQL (with SQLite dev fallback)
- **Frontend**: React 18, Vite, Bootstrap 5, Lucide Icons, Axios

---

## 🏁 Quick Start Guide

### 1. Backend Setup (Django)

Open a terminal in the project directory:

```bash
cd backend

# Activate the virtual environment
.env\Scripts\activate

# Run database migrations
python manage.py migrate

# (Optional) Create superuser for Django Admin
python manage.py createsuperuser

# Start the Django development server (Runs on http://localhost:8000)
python manage.py runserver
```

> **Database Note**: By default, it runs on local SQLite. To switch to MySQL, configure your credentials in `backend/talentmesh_backend/settings.py` or set environment variable `USE_MYSQL=1`.

---

### 2. Frontend Setup (React + Vite)

Open a second terminal in the project directory:

```bash
cd frontend

# Install dependencies (already prepared)
npm install

# Start the Vite development server (Runs on http://localhost:5173)
npm run dev
```

Visit **`http://localhost:5173`** in your browser.

---

## 🔑 Coordinator Registration Code
When registering a new account with the **Coordinator** role, use one of the authorized institutional access codes:
- `COORD-2026`
- `TALENTMESH2026`
- `APEX-COORD`

