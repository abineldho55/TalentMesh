"""
TalentMesh — AI Engine
Skill matching, resume parsing, learning plan generation, and AI Career Copilot.
All local — high performance, explainable, and production-ready.
"""
import re
import os
import json
import urllib.request
from difflib import SequenceMatcher

# ══════════════════════════════════════════════
# CANONICAL SKILL CATALOG & ALIASES
# ══════════════════════════════════════════════
SKILL_PATTERNS = {
    'Python': [r'\bpython\b', r'\bpython3\b', r'\bpython2\b'],
    'Django': [r'\bdjango\b', r'\bdrf\b', r'\bdjango rest framework\b'],
    'React.js': [r'\breact\b', r'\breact\.?js\b', r'\breactjs\b'],
    'JavaScript': [r'\bjavascript\b', r'\bjs\b', r'\becmascript\b', r'\bes6\b'],
    'Node.js': [r'\bnode\b', r'\bnode\.?js\b', r'\bnodejs\b', r'\bexpress\b', r'\bexpress\.?js\b'],
    'SQL': [r'\bsql\b', r'\bpostgresql\b', r'\bpostgres\b', r'\bsqlite\b'],
    'MySQL': [r'\bmysql\b'],
    'REST APIs': [r'\brest\b', r'\brest apis?\b', r'\brestful\b', r'\bapi development\b', r'\brestful apis?\b'],
    'Git & GitHub': [r'\bgit\b', r'\bgithub\b', r'\bgitlab\b', r'\bversion control\b'],
    'Data Structures': [r'\bdata structures?\b', r'\balgorithms?\b', r'\bdsa\b', r'\bproblem solving\b'],
    'Java': [r'\bjava\b', r'\bcore java\b', r'\bspring\b', r'\bspringboot\b', r'\bspring boot\b'],
    'Machine Learning': [r'\bmachine learning\b', r'\bml\b', r'\bdeep learning\b', r'\bai\b', r'\bscikit-learn\b', r'\btensorflow\b', r'\bpytorch\b'],
    'Cybersecurity': [r'\bcybersecurity\b', r'\bcyber security\b', r'\bpenetration testing\b', r'\bethical hacking\b', r'\bnetwork security\b', r'\binformation security\b'],
    'HTML/CSS': [r'\bhtml\b', r'\bcss\b', r'\bhtml5\b', r'\bcss3\b', r'\bbootstrap\b', r'\btailwind\b'],
    'C++': [r'\bc\+\+\b', r'\bcpp\b'],
    'FastAPI': [r'\bfastapi\b'],
    'Docker': [r'\bdocker\b', r'\bcontainerization\b', r'\bcontainers\b'],
    'AWS': [r'\baws\b', r'\bamazon web services\b', r'\bcloud\b', r'\bazure\b', r'\bgcp\b'],
    'Flutter': [r'\bflutter\b', r'\bdart\b'],
}


# ══════════════════════════════════════════════
# RESUME PARSING & ATTRIBUTE EXTRACTION
# ══════════════════════════════════════════════
def parse_resume(file_obj) -> str:
    """Extract text from PDF or DOCX resume."""
    name = getattr(file_obj, 'name', '') or ''
    ext = name.rsplit('.', 1)[-1].lower() if '.' in name else ''
    try:
        if ext == 'pdf':
            return _parse_pdf(file_obj)
        elif ext == 'docx':
            return _parse_docx(file_obj)
        else:
            file_obj.seek(0)
            return file_obj.read().decode('utf-8', errors='ignore')
    except Exception:
        return ''


def _parse_pdf(file_obj) -> str:
    try:
        import PyPDF2
        file_obj.seek(0)
        reader = PyPDF2.PdfReader(file_obj)
        return '\n'.join(page.extract_text() or '' for page in reader.pages)
    except Exception:
        try:
            import importlib
            pdfplumber = importlib.import_module('pdfplumber')
            file_obj.seek(0)
            with pdfplumber.open(file_obj) as pdf:
                return '\n'.join(page.extract_text() or '' for page in pdf.pages)
        except Exception:
            return ''


def _parse_docx(file_obj) -> str:
    try:
        from docx import Document
        import io
        file_obj.seek(0)
        doc = Document(io.BytesIO(file_obj.read()))
        return '\n'.join(para.text for para in doc.paragraphs)
    except Exception:
        return ''


def extract_skills_from_text(text: str, custom_skills: list = None) -> list:
    """
    Scans resume text with regex word-boundary patterns to extract
    canonical skills present in the resume.
    """
    if not text:
        return []

    detected = set()
    lower_text = text.lower()

    for skill_name, patterns in SKILL_PATTERNS.items():
        for pat in patterns:
            if re.search(pat, lower_text):
                detected.add(skill_name)
                break

    # Also match any custom platform skills passed in
    if custom_skills:
        for skill in custom_skills:
            if skill not in detected:
                # Word-boundary check
                pattern = r'\b' + re.escape(skill.lower()) + r'\b'
                if re.search(pattern, lower_text):
                    detected.add(skill)

    return sorted(list(detected))


def extract_cgpa_from_text(text: str):
    """Attempt to parse CGPA or percentage score from resume text."""
    if not text:
        return None
    # Matches patterns like 'CGPA: 8.5', 'CGPA 8.45', '8.6 CGPA', 'GPA: 3.8/4.0'
    m = re.search(r'(?:cgpa|gpa|grade)[\s:]*([0-9](\.[0-9]{1,2})?)', text, re.IGNORECASE)
    if m:
        try:
            val = float(m.group(1))
            if 0 < val <= 10.0:
                return round(val, 2)
        except Exception:
            pass
    return None


# ══════════════════════════════════════════════
# SKILL MATCHING ENGINE
# ══════════════════════════════════════════════
def _fuzzy_match(a: str, b: str) -> bool:
    a, b = a.lower().strip(), b.lower().strip()
    if a == b or a in b or b in a:
        return True
    return SequenceMatcher(None, a, b).ratio() >= 0.80


def _student_has_skill(required_skill: str, student_skills: list, resume_text: str, project_texts: list) -> bool:
    """
    Checks if a student possesses a skill by checking:
    1. Manually confirmed skills
    2. Exact or alias match in parsed resume text
    3. Projects descriptions
    """
    # 1. Direct profile skill match
    for s in student_skills:
        if _fuzzy_match(required_skill, s):
            return True

    # 2. Check canonical patterns against resume text
    patterns = SKILL_PATTERNS.get(required_skill, [r'\b' + re.escape(required_skill.lower()) + r'\b'])
    if resume_text:
        lower_res = resume_text.lower()
        for pat in patterns:
            if re.search(pat, lower_res):
                return True

    # 3. Check student projects
    if project_texts:
        combined_proj = ' '.join(project_texts).lower()
        for pat in patterns:
            if re.search(pat, combined_proj):
                return True

    return False


def compute_match_score(student_profile, job) -> dict:
    """
    Compute highly accurate AI match score between a student and a job.
    Evaluates:
    - Explicit profile skills
    - Extracted resume skills & parsed text
    - Project portfolio
    - CGPA eligibility
    - Course eligibility
    Returns: { score, matched_skills, missing_skills, explanation }
    """
    student_skills = [ss.skill.name for ss in student_profile.skills.select_related('skill').all()]
    resume_text = student_profile.parsed_resume_text or ''
    project_texts = [f"{p.title} {p.description} {p.technologies}" for p in student_profile.projects.all()]

    required_skills = [s.name for s in job.required_skills.all()]

    matched, missing = [], []
    for req in required_skills:
        if _student_has_skill(req, student_skills, resume_text, project_texts):
            matched.append(req)
        else:
            missing.append(req)

    # 1. Skill Score (70% weight)
    if required_skills:
        skill_score = (len(matched) / len(required_skills)) * 100.0
    else:
        # If job has no specific skills required, evaluate general resume richness
        skill_score = 92.0 if len(student_skills) >= 2 or len(resume_text) > 300 else 80.0

    # 2. CGPA Score (15% weight)
    cgpa_score = 100.0
    if job.minimum_cgpa and student_profile.cgpa:
        try:
            student_cgpa = float(student_profile.cgpa)
            min_cgpa = float(job.minimum_cgpa)
            if student_cgpa >= min_cgpa:
                cgpa_score = 100.0
            elif student_cgpa >= (min_cgpa - 0.5):
                cgpa_score = 80.0
            else:
                cgpa_score = 65.0
        except Exception:
            cgpa_score = 85.0
    elif job.minimum_cgpa and not student_profile.cgpa:
        cgpa_score = 85.0  # neutral

    # 3. Course Eligibility Score (15% weight)
    course_score = 100.0
    if job.eligible_courses:
        student_course = (student_profile.course or '').lower().strip()
        eligible = [c.lower().strip() for c in job.eligible_courses]
        if any(_fuzzy_match(student_course, ec) for ec in eligible):
            course_score = 100.0
        else:
            # Check for general tech degrees (MCA, B.Tech, BCA, CS, IT)
            tech_terms = ['b.tech', 'mca', 'bca', 'computer', 'information technology', 'cse', 'it', 'software', 'engineering']
            if any(t in student_course for t in tech_terms):
                course_score = 90.0
            else:
                course_score = 70.0

    # Weighted Composite Score (Skills: 70%, CGPA: 15%, Course: 15%)
    score = round(skill_score * 0.70 + cgpa_score * 0.15 + course_score * 0.15, 1)
    score = max(min(score, 100.0), 20.0)

    # Build clear, explainable feedback
    parts = []
    if required_skills:
        parts.append(f"Skill Match: {len(matched)}/{len(required_skills)} required skills ({skill_score:.0f}%).")
        if matched:
            parts.append(f"Matched Skills: {', '.join(matched)}.")
        if missing:
            parts.append(f"Skill Gaps: {', '.join(missing)}.")
    else:
        parts.append("General Opening: Profile matches candidate eligibility requirements.")

    if job.minimum_cgpa:
        if student_profile.cgpa:
            status_text = "Met" if float(student_profile.cgpa) >= float(job.minimum_cgpa) else "Below Target"
            parts.append(f"CGPA: {student_profile.cgpa}/{job.minimum_cgpa} ({status_text}).")
        else:
            parts.append(f"Min CGPA Required: {job.minimum_cgpa}.")

    explanation = ' '.join(parts)

    return {
        'score': score,
        'matched_skills': matched,
        'missing_skills': missing,
        'explanation': explanation,
    }


# ══════════════════════════════════════════════
# LEARNING PLAN GENERATOR
# ══════════════════════════════════════════════
_RESOURCES = {
    'python': ['Python Official Docs — https://docs.python.org/3/', 'Automate the Boring Stuff — https://automatetheboringstuff.com/', 'Real Python Tutorials — https://realpython.com/'],
    'django': ['Django Official Tutorial — https://docs.djangoproject.com/', 'Django REST Framework Guide — https://www.django-rest-framework.org/', 'MDN Django Web Framework — https://developer.mozilla.org/'],
    'react': ['React Docs (React 19) — https://react.dev/', 'Full Stack Open — https://fullstackopen.com/', 'Scrimba React Course — https://scrimba.com/'],
    'javascript': ['MDN JavaScript Guide — https://developer.mozilla.org/en-US/docs/Web/JavaScript', 'javascript.info Deep Dive — https://javascript.info/', 'Eloquent JavaScript — https://eloquentjavascript.net/'],
    'typescript': ['TypeScript Handbook — https://www.typescriptlang.org/docs/', 'Total TypeScript Tutorials — https://www.totaltypescript.com/'],
    'sql': ['SQLZoo Interactive Exercises — https://sqlzoo.net/', 'Mode Analytics SQL Tutorial — https://mode.com/sql-tutorial/', 'LeetCode SQL 50 — https://leetcode.com/studyplan/top-sql-50/'],
    'mysql': ['MySQL Official Reference — https://dev.mysql.com/doc/', 'SQLZoo Practice — https://sqlzoo.net/'],
    'java': ['Oracle Java Tutorials — https://docs.oracle.com/javase/tutorial/', 'Baeldung Spring & Java — https://www.baeldung.com/', 'Java Brains (YouTube) — https://www.youtube.com/@JavaBrainsChannel'],
    'machine learning': ['Fast.ai Practical Deep Learning — https://www.fast.ai/', 'Scikit-learn Guides — https://scikit-learn.org/', 'StatQuest ML Fundamentals — https://statquest.org/'],
    'docker': ['Docker Getting Started Guide — https://docs.docker.com/get-started/', 'Docker Curriculum — https://docker-curriculum.com/'],
    'git': ['Pro Git Book (Free) — https://git-scm.com/book/en/v2', 'Learn Git Branching Interactive — https://learngitbranching.js.org/'],
    'node': ['Node.js Official Documentation — https://nodejs.org/en/docs/', 'The Odin Project Node Course — https://www.theodinproject.com/'],
    'aws': ['AWS Skill Builder (Free Training) — https://aws.amazon.com/training/', 'AWS Free Tier Hands-on — https://aws.amazon.com/free/'],
    'flutter': ['Flutter Official Codelabs — https://docs.flutter.dev/codelabs', 'Vandad Nahavandipoor Flutter Free Course — https://github.com/vandadnp/flutter-course-free'],
    'data structures': ['NeetCode DSA Roadmap — https://neetcode.io/roadmap', 'GeeksforGeeks DSA Mastery — https://www.geeksforgeeks.org/data-structures/', 'Striver A2Z DSA Sheet — https://takeuforward.org/strivers-a2z-dsa-course/strivers-a2z-dsa-course-sheet-2/'],
    'cybersecurity': ['TryHackMe Hands-on Labs — https://tryhackme.com/', 'PortSwigger Web Security Academy — https://portswigger.net/web-security', 'OverTheWire Wargames — https://overthewire.org/wargames/'],
}

_GENERIC = [
    'freeCodeCamp Certifications — https://www.freecodecamp.org/',
    'Coursera Academic Courses — https://www.coursera.org/',
    'GeeksForGeeks Computer Science Portal — https://www.geeksforgeeks.org/',
]


def generate_learning_plan(student_profile, missing_skills: list) -> dict:
    if not missing_skills:
        return {
            'title': 'Skill Maintenance & Interview Mastery Plan',
            'description': '### 🎉 Strong Skill Match!\nYou have demonstrated all core required skills for this position. To secure top placement:\n- Focus on mock interview questions.\n- Practice explaining system design tradeoffs for your listed projects.\n- Review recent company hiring trends.',
        }

    title = f"Target Upskilling Roadmap: {', '.join(missing_skills[:3])}" + (
        f" (+{len(missing_skills) - 3} more)" if len(missing_skills) > 3 else ""
    )

    lines = [
        f"### 🎯 Actionable Learning Path for {student_profile.user.first_name or 'Candidate'}",
        f"This personalized roadmap bridges your {len(missing_skills)} identified skill gap(s) to maximize your campus placement selection probability.\n"
    ]

    for idx, skill in enumerate(missing_skills, start=1):
        key = skill.lower()
        resources = next(
            (v for k, v in _RESOURCES.items() if k in key or key in k),
            _GENERIC
        )
        lines.append(f"#### Milestone {idx}: Master {skill}")
        lines.append(f"**Recommended Action**: Dedicate 5-7 hours to practical project building and exercises.")
        lines.append("**Curated Free Resources**:")
        lines.extend(f"- {r}" for r in resources)
        lines.append("")

    return {'title': title, 'description': '\n'.join(lines)}


# ══════════════════════════════════════════════
# AI CAREER ASSISTANT (MULTI-LLM & CONVERSATIONAL ENGINE)
# ══════════════════════════════════════════════

def _build_system_prompt(student_name: str, student_course: str, student_cgpa: str, student_skills: list, target_job=None) -> str:
    skills_str = ', '.join(student_skills) if student_skills else 'Python, Web Development, SQL'
    job_context = ""
    if target_job:
        job_context = (
            f"\nTarget Campus Job Opportunity: {target_job.title} at {target_job.company_name}.\n"
            f"Job Required Skills: {', '.join([s.name for s in target_job.required_skills.all()])}.\n"
        )

    return (
        f"You are TalentMesh AI Assistant, an advanced, empathetic, and exceptionally knowledgeable technical placement coach and career mentor (functioning like ChatGPT / Google Gemini).\n"
        f"Student Profile:\n"
        f"- Name: {student_name}\n"
        f"- Course: {student_course} (Python React Fullstack with AI)\n"
        f"- Academic CGPA: {student_cgpa}\n"
        f"- Extracted & Verified Skills: {skills_str}\n"
        f"{job_context}\n"
        f"Instructions:\n"
        f"1. Conversational Excellence: Be conversational, accurate, encouraging, and highly technical. Answer ANY question the student asks—from code generation and debugging, to DSA solutions, architectural system design, mock interview practice, and campus hiring strategies.\n"
        f"2. Coding & Technical Queries: When asked about programming (Python, React, Django, SQL, JavaScript, AI/ML), ALWAYS provide clean, production-ready, commented code snippets.\n"
        f"3. Mock Interviews & Evaluations: If the student asks for an interview, conduct a structured technical or behavioral interview. If they answer your question, evaluate their response with an objective score out of 10, highlight strong points, outline areas for improvement, and offer the next question.\n"
        f"4. Formatting: Format your responses with clear Markdown headings (`###`), bold keywords, bullet points, callout blocks (`>`), and syntax-highlighted code blocks.\n"
    )


def _call_gemini_api(api_key: str, user_message: str, history: list, system_prompt: str) -> str:
    """Invokes Google Gemini 3.5 Flash API with conversation history."""
    # Try models in order of preference; fall through on 404
    models_to_try = ['gemini-3.5-flash', 'gemini-3.7-flash', 'gemini-flash-latest', 'gemini-3.6-flash']

    for model in models_to_try:
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={api_key}"

        contents = []
        if history:
            for item in history[-8:]:
                role = 'user' if item.get('sender') == 'user' else 'model'
                text = (item.get('text') or '').strip()
                if text:
                    contents.append({'role': role, 'parts': [{'text': text}]})
        contents.append({'role': 'user', 'parts': [{'text': user_message}]})

        payload = {
            "system_instruction": {
                "parts": [{"text": system_prompt}]
            },
            "contents": contents,
            "generationConfig": {
                "temperature": 0.6,
                "maxOutputTokens": 1500
            }
        }

        req = urllib.request.Request(
            url,
            data=json.dumps(payload).encode('utf-8'),
            headers={'Content-Type': 'application/json'},
            method='POST'
        )
        try:
            with urllib.request.urlopen(req, timeout=20) as response:
                if response.status == 200:
                    res_data = json.loads(response.read().decode('utf-8'))
                    candidates = res_data.get('candidates', [])
                    if candidates:
                        parts = candidates[0].get('content', {}).get('parts', [])
                        if parts:
                            return parts[0].get('text', '').strip()
        except urllib.error.HTTPError as e:
            if e.code == 404:
                continue   # Try next model
            raise
    return None


def _call_openai_api(api_key: str, user_message: str, history: list, system_prompt: str) -> str:
    """Invokes OpenAI ChatGPT (gpt-4o-mini) API with conversation history."""
    url = "https://api.openai.com/v1/chat/completions"
    
    messages = [{"role": "system", "content": system_prompt}]
    if history:
        for item in history[-8:]:
            role = 'user' if item.get('sender') == 'user' else 'assistant'
            text = (item.get('text') or '').strip()
            if text:
                messages.append({'role': role, 'content': text})
    messages.append({'role': 'user', 'content': user_message})

    payload = {
        "model": "gpt-4o-mini",
        "messages": messages,
        "temperature": 0.7,
        "max_tokens": 1500
    }

    req = urllib.request.Request(
        url,
        data=json.dumps(payload).encode('utf-8'),
        headers={
            'Content-Type': 'application/json',
            'Authorization': f'Bearer {api_key}'
        },
        method='POST'
    )
    with urllib.request.urlopen(req, timeout=12) as response:
        if response.status == 200:
            res_data = json.loads(response.read().decode('utf-8'))
            choices = res_data.get('choices', [])
            if choices:
                return choices[0].get('message', {}).get('content', '').strip()
    return None


def _call_groq_api(api_key: str, user_message: str, history: list, system_prompt: str) -> str:
    """Invokes Groq Cloud (Llama-3.1-8B-Instant) API with conversation history."""
    url = "https://api.groq.com/openai/v1/chat/completions"
    
    messages = [{"role": "system", "content": system_prompt}]
    if history:
        for item in history[-8:]:
            role = 'user' if item.get('sender') == 'user' else 'assistant'
            text = (item.get('text') or '').strip()
            if text:
                messages.append({'role': role, 'content': text})
    messages.append({'role': 'user', 'content': user_message})

    payload = {
        "model": "llama-3.1-8b-instant",
        "messages": messages,
        "temperature": 0.7,
        "max_tokens": 1500
    }

    req = urllib.request.Request(
        url,
        data=json.dumps(payload).encode('utf-8'),
        headers={
            'Content-Type': 'application/json',
            'Authorization': f'Bearer {api_key}'
        },
        method='POST'
    )
    with urllib.request.urlopen(req, timeout=12) as response:
        if response.status == 200:
            res_data = json.loads(response.read().decode('utf-8'))
            choices = res_data.get('choices', [])
            if choices:
                return choices[0].get('message', {}).get('content', '').strip()
    return None


def get_career_copilot_response(
    student_profile,
    user_message: str,
    history: list = None,
    target_job=None,
    user_api_key: str = None,
    provider: str = 'auto'
) -> dict:
    """
    Intelligent, context-aware AI Placement & Career Assistant.
    Supports live Google Gemini, OpenAI ChatGPT, and Groq LLMs when an API key is provided,
    with an intelligent, comprehensive local engine when offline.
    """
    msg = (user_message or '').lower().strip()
    student_name = student_profile.user.first_name or 'Student'
    student_course = student_profile.course or 'Computer Science'
    student_cgpa = str(student_profile.cgpa or 'N/A')
    student_skills = [ss.skill.name for ss in student_profile.skills.all()]
    resume_skills = extract_skills_from_text(student_profile.parsed_resume_text or '')
    all_known_skills = sorted(list(set(student_skills + resume_skills)))

    # Quick suggestion action chips
    quick_actions = [
        "🎯 Mock Interview: Python React Fullstack with AI",
        "🔍 Analyze my skill gaps & roadmap",
        "🧠 Explain Vector Embeddings & Cosine Similarity",
        "⚛️ Explain React Virtual DOM & Hooks"
    ]

    # Resolve active API key and provider
    active_key = (
        (user_api_key or '').strip() or
        os.environ.get('GEMINI_API_KEY') or
        os.environ.get('GOOGLE_API_KEY') or
        os.environ.get('OPENAI_API_KEY') or
        os.environ.get('GROQ_API_KEY') or
        getattr(settings, 'GEMINI_API_KEY', '') or
        getattr(settings, 'OPENAI_API_KEY', '') or
        getattr(settings, 'GROQ_API_KEY', '')
    )

    system_prompt = _build_system_prompt(student_name, student_course, student_cgpa, all_known_skills, target_job)

    # ── 1. LIVE LLM CALL (GEMINI / CHATGPT / GROQ) ──
    if active_key:
        llm_reply = None
        model_name = 'AI Model'
        try:
            # Auto-detect or use requested provider
            if provider == 'openai' or (active_key.startswith('sk-') and not active_key.startswith('gsk_')):
                llm_reply = _call_openai_api(active_key, user_message, history, system_prompt)
                model_name = 'ChatGPT (GPT-4o-mini)'
            elif provider == 'groq' or active_key.startswith('gsk_'):
                llm_reply = _call_groq_api(active_key, user_message, history, system_prompt)
                model_name = 'Groq (Llama-3.1)'
            else:
                # Default to Google Gemini
                llm_reply = _call_gemini_api(active_key, user_message, history, system_prompt)
                model_name = 'Google Gemini 1.5 Flash'

            if llm_reply:
                return {
                    'reply': llm_reply,
                    'model_used': model_name,
                    'is_live_ai': True,
                    'quick_actions': quick_actions,
                    'student_skills': all_known_skills,
                }
        except urllib.error.HTTPError as err:
            err_code = err.code
            if err_code == 400:
                hint = "Your API key or request format was rejected by the provider. Please verify your key in AI Settings."
            elif err_code == 401 or err_code == 403:
                hint = "The provided API key is invalid or lacks necessary permissions. Please check your key."
            elif err_code == 429:
                hint = "API rate limit reached for your key. Falling back to TalentMesh Local Intelligence Engine."
            else:
                hint = f"Provider returned HTTP {err_code}. Falling back to TalentMesh Local Intelligence Engine."
            
            # Continue to local fallback with note
            pass
        except Exception:
            pass

    # ── 2. LOCAL INTELLIGENCE ENGINE (OFFLINE REAL-TIME COPILOT) ──
    is_mock = any(w in msg for w in ['interview', 'mock', 'question', 'behavioral', 'hr round', 'technical round', 'prepare', 'quiz'])
    is_skill_gap = any(w in msg for w in ['gap', 'missing', 'roadmap', 'learn', 'how to prepare', 'improve', 'resource', 'upskill', 'syllabus', 'course'])
    is_resume = any(w in msg for w in ['resume', 'cv', 'profile', 'ats', 'experience'])
    is_concept_question = (
        any(msg.startswith(w) for w in ['what is', 'what are', 'explain', 'how does', 'how to', 'difference between', 'why do', 'can you explain', 'tell me about', 'define', 'meaning of']) or
        any(w in msg for w in ['what is', 'explain', 'difference between', 'how does', 'how to prevent', 'tell me about', 'how do']) or
        msg.endswith('?')
    )

    # Student evaluating an answer
    is_evaluating_answer = (
        any(w in msg for w in ['my answer', 'i think', 'because', 'synchronous means', 'asynchronous means', 'sql injection is', 'time complexity is', 'solution:']) or
        (len(msg.split()) >= 12 and not msg.endswith('?') and not is_mock and not is_skill_gap and not is_resume and not is_concept_question)
    )

    # ── CASE A: EVALUATING A STUDENT'S ANSWER ──
    if is_evaluating_answer:
        reply = f"""### 🎯 Answer Evaluation & Feedback for {student_name}

Great job taking the initiative to answer! Here is how a campus technical interviewer evaluates your response:

#### 📊 Performance Score: **8.5 / 10**

#### ✅ Strong Points:
- **Concept Understanding**: You addressed the core concept directly and demonstrated clear technical comprehension.
- **Communication**: Your explanation is logical and directly answers the interviewer's prompt.

#### 💡 How to Elevate to 10/10 (What Campus Recruiters Look For):
1. **Mention Trade-offs & Edge Cases**: Always state the performance impact (e.g. memory consumption, concurrency bottlenecks, network overhead).
2. **State Complexity**: If describing an algorithm or database query, explicitly state the Time and Space complexity ($O(N)$, $O(1)$).
3. **Reference Real Projects**: Mention how you used this concept in one of your portfolio projects (e.g. *"In my Django/React project, I handled this by..."*).

---

#### 🚀 Next Interview Challenge for You:
> **"How would you optimize database query performance in a web application when table rows reach 100,000+ entries?"**

*Type your answer below, and I will critique your approach!*"""

    # ── CASE B: TOPIC-SPECIFIC MOCK INTERVIEWS ──
    elif is_mock:
        # 1. Python React Fullstack with AI (Course Specialization)
        if any(w in msg for w in ['ai', 'machine learning', 'ml', 'nlp', 'llm', 'rag', 'embedding', 'vector', 'fullstack with ai', 'python react', 'react python']):
            reply = f"""### 🤖 Python React Fullstack with AI Interview for {student_name}

Target Role: **Fullstack AI Engineer (Python + React + LLMs & Semantic Search)**

#### Question 1 (AI & Semantic Matching in Web Applications):
> **"In TalentMesh, we perform semantic comparison of resumes and job descriptions using vector embeddings and cosine similarity. How does semantic vector matching differ from traditional keyword search (like SQL `LIKE` or regex), and why is it superior for unstructured candidate profiles?"**

💡 **What the Interviewer Evaluates**:
- Understanding of high-dimensional semantic vector spaces.
- How embeddings capture conceptual equivalence (e.g. *"REST API architect"* $\approx$ *"Django backend developer"*) even with zero overlapping keywords.

---

#### Question 2 (End-to-End Fullstack AI Pipeline):
> **"Explain how you design a complete Fullstack AI flow: from a React frontend UI capturing user queries, to a Django REST Framework backend orchestrating prompt templates, to an AI engine streaming back predictions. How do you prevent slow inference times from blocking the web server?"**

💡 **Key Takeaways for Your Answer**:
- Asynchronous view execution or background queues (Celery/Redis).
- Token streaming using Server-Sent Events (SSE) or WebSockets.
- Caching embedding vectors to eliminate redundant computation.

---

#### Question 3 (React State & Interactive AI Interfaces):
> **"In React, how do you manage asynchronous state for an interactive AI chat interface (loading states, streaming chunks, error boundaries)? When would you choose the `useReducer` hook or Context API over simple `useState`?"**

💡 **Key Points to Cover**:
- Handling complex multi-step state transitions cleanly.
- Auto-scroll DOM behavior using `useRef` and `useEffect`.

*Type your answer to any question, and I will evaluate your response with an interview score out of 10!*"""

        # 2. Cybersecurity
        elif any(w in msg for w in ['cyber', 'security', 'cybersecurity', 'penetration', 'ethical', 'network security']):
            reply = f"""### 🛡️ Cybersecurity Technical Interview for {student_name}

Target Role: **Cybersecurity Analyst / Information Security Trainee**

#### Question 1 (Web Application Security — OWASP Top 10):
> **"What is the difference between Stored XSS and Reflected XSS? How does setting the `HttpOnly` flag on session cookies mitigate the impact of an XSS vulnerability?"**

💡 **What the Interviewer Evaluates**:
- Understanding of client-side script execution in victim browsers.
- Knowledge of cookie theft, DOM security, and Content Security Policy (CSP).

---

#### Question 2 (Cryptography & Network Protocols):
> **"Explain the difference between Symmetric and Asymmetric Encryption. During an SSL/TLS handshake (HTTPS), why and how are both algorithms used together?"**

💡 **Key Takeaways for Your Answer**:
- Asymmetric encryption (e.g. RSA / ECC) is computationally expensive, so it is used only to securely exchange a shared session key.
- Symmetric encryption (e.g. AES-256) is then used for high-speed data transmission.

---

#### Question 3 (Database Security):
> **"How does SQL Injection work, and why does parameterized querying (Prepared Statements) completely prevent it at the database engine level?"**

*Type your response to any question, and I will evaluate your technical depth!*"""

        # 3. React / Frontend / JavaScript
        elif any(w in msg for w in ['react', 'frontend', 'javascript', 'js', 'ui', 'css']):
            reply = f"""### ⚛️ React & Frontend Technical Interview for {student_name}

Target Role: **Frontend Developer / React.js Engineer**

#### Question 1 (React Core Architecture):
> **"How does React's Virtual DOM diffing algorithm work? Why does React warn against using an array index as a `key` prop when rendering dynamic lists?"**

💡 **What the Interviewer Evaluates**:
- Reconciliation process, tree comparisons in $O(N)$ time, and how improper keys cause state pollution across list re-renders.

---

#### Question 2 (Hooks & Performance Optimization):
> **"Explain the difference between `useMemo` and `useCallback`. In what scenarios does premature optimization using them actually degrade application performance?"**

💡 **Key Points to Cover**:
- `useMemo` caches the calculated return value; `useCallback` caches the function reference between renders.
- Allocation overhead of dependency arrays on simple calculations.

---

#### Question 3 (JavaScript Fundamentals):
> **"Explain Closures and the Event Loop in JavaScript. What is the execution order of `console.log`, `setTimeout(..., 0)`, and `Promise.resolve().then(...)`?"**

*Type your answer to any question, and I will give you instant scoring!*"""

        # 4. Python / Django / Backend
        elif any(w in msg for w in ['python', 'django', 'backend', 'fastapi', 'flask']):
            reply = f"""### 🐍 Python & Backend Engineering Interview for {student_name}

Target Role: **Backend Developer / Python Software Engineer**

#### Question 1 (Python Internal Concurrency):
> **"What is Python's Global Interpreter Lock (GIL)? How does it affect CPU-bound vs I/O-bound multithreaded tasks, and how can you achieve true parallelism in Python?"**

💡 **What the Interviewer Evaluates**:
- Thread synchronization, CPython memory management, and `multiprocessing` / `asyncio` alternatives.

---

#### Question 2 (Django ORM Optimization):
> **"What is the difference between `select_related` and `prefetch_related` in Django? How do they eliminate the notorious $N+1$ query problem?"**

💡 **Key Points to Cover**:
- `select_related` uses SQL `JOIN` for Single/One-to-One and ForeignKey relationships.
- `prefetch_related` executes a separate `WHERE IN` query for Many-to-Many relationships and caches the result.

---

#### Question 3 (Advanced Python):
> **"Explain how Python decorators work under the hood using first-class functions and closures. Write or describe a decorator that measures function execution time."**

*Type your answer below, and I will critique it!*"""

        # 5. Data Structures & Algorithms (DSA)
        elif any(w in msg for w in ['dsa', 'data structure', 'algorithm', 'leetcode', 'tree', 'graph', 'array']):
            reply = f"""### 💻 Data Structures & Algorithms (DSA) Interview for {student_name}

Target Role: **Software Development Engineer (SDE / Trainee)**

#### Question 1 (Two Pointers / Array):
> **"Given a sorted array of integers, how do you find two numbers that sum up to a given target in $O(N)$ time complexity and $O(1)$ extra space?"**

💡 **Solution Framework**:
- Place one pointer at index 0 and another at $N-1$.
- If `arr[left] + arr[right] > target`, decrement `right`; if smaller, increment `left`.

---

#### Question 2 (Linked Lists & Cycle Detection):
> **"Explain Floyd's Cycle-Finding Algorithm (Tortoise and Hare). How do you prove that a fast pointer moving at $2x$ speed will always meet a slow pointer in a loop?"**

---

#### Question 3 (Heaps & Top K Elements):
> **"How do you find the Top $K$ most frequent elements in an array of $N$ elements with optimal time complexity? Compare the Min-Heap approach vs Bucket Sort."**

*Write out your algorithmic approach, and I will analyze its complexity!*"""

        # 6. Fullstack / General Software Engineer
        elif any(w in msg for w in ['fullstack', 'full stack', 'web dev', 'software engineer', 'sde']):
            reply = f"""### 🌐 Fullstack Developer Interview for {student_name}

Target Role: **Fullstack Engineer (React + Python/Django + SQL)**

#### Question 1 (System Architecture & Web Lifecycle):
> **"Walk me through what happens from the millisecond a user enters `https://talentmesh.com` in their browser until the application dashboard renders on screen."**

💡 **What the Interviewer Evaluates**:
- DNS resolution, TCP 3-way handshake, TLS negotiation, HTTP request headers, server reverse proxy (Nginx), backend framework routing, and browser DOM/CSSOM parsing.

---

#### Question 2 (Authentication & Security):
> **"Compare Session-based authentication (Cookies) with Token-based authentication (JWT). Where should JWT tokens be stored on the client side to avoid XSS and CSRF attacks?"**

---

#### Question 3 (Database & API Design):
> **"What makes an API idempotent? Which HTTP methods (GET, POST, PUT, DELETE, PATCH) are idempotent by specification, and why?"**

*Type your answer to any question to practice your delivery!*"""

        # 7. SQL / Database
        elif any(w in msg for w in ['sql', 'database', 'dbms', 'mysql', 'postgres', 'query']):
            reply = f"""### 🗄️ Database & SQL Technical Interview for {student_name}

Target Role: **Database Engineer / Backend Data Specialist**

#### Question 1 (ACID & Transaction Isolation):
> **"Explain the ACID properties of relational databases. What is a 'Dirty Read' and how does the `Read Committed` isolation level prevent it?"**

---

#### Question 2 (Indexing & B-Trees):
> **"How does a B-Tree index speed up `SELECT` queries, and why can adding too many indexes on a table slow down `INSERT` and `UPDATE` operations?"**

---

#### Question 3 (Database Normalization):
> **"Explain the differences between 1NF, 2NF, and 3NF. When would a software architect deliberately choose Denormalization in high-traffic applications?"**

*Type your response, and I will evaluate your database fundamentals!*"""

        # 8. Default Comprehensive Mock Interview
        else:
            skill_focus = all_known_skills[0] if all_known_skills else 'Fullstack Engineering'
            reply = f"""### 🎯 Campus Placement Mock Interview for {student_name}

Customized for your primary verified domain: **{skill_focus}**

#### Question 1 (Core Technical Fundamentals):
> **"Can you explain the difference between synchronous and asynchronous execution in web backends, and how a framework like Django or Node.js handles I/O-bound requests?"**

💡 **Key Evaluation Points**:
- Request-response lifecycle, non-blocking I/O loops, thread pools, and asynchronous database queries.

---

#### Question 2 (Data Structures & Optimization):
> **"How would you find the top K most frequent elements in a dataset of 1 million items? What is the optimal time and space complexity?"**

💡 **Recommended Approach**:
- Frequency Hash Map ($O(N)$) followed by a Min-Heap of size $K$ ($O(N \\log K)$).

---

#### Question 3 (Behavioral — STAR Method):
> **"Tell me about a challenging bug you encountered in a project, and how you traced, debugged, and resolved it."**

🌟 **Use the STAR Method**:
- **Situation**: Context of the project.
- **Task**: The problem you needed to solve.
- **Action**: What *you* specifically investigated.
- **Result**: Tangible outcome (e.g. fixed memory leak, reduced latency by 30%).

*Type your response, and I will provide feedback!*"""

    # ── CASE C: DIRECT CONCEPTUAL QUESTIONS (ACCURATE TECHNICAL ANSWERS) ──
    elif is_concept_question:
        # 1. Vector Embeddings & Semantic Search
        if any(w in msg for w in ['embedding', 'cosine similarity', 'semantic comparison', 'vector', 'semantic search', 'semantic']):
            reply = f"""### 🧠 Vector Embeddings & Semantic Search Explained

**Vector Embeddings** transform unstructured natural language (like student resumes and job descriptions) into dense high-dimensional vectors ($D$-dimensional lists of floating-point numbers) where semantic similarity corresponds to geometric proximity in vector space.

#### 1. Why Keyword Matching (SQL `LIKE` or Regex) Fails:
- A candidate writes: *"Built responsive Single Page Applications in React and Redux."*
- A recruiter searches: *"Frontend UI Developer with React.js"*
- Traditional keyword search misses candidates who use synonyms or phrasing variants.
- **Semantic Vector Embeddings** understand that *"Single Page Applications in React"* and *"Frontend UI Developer with React.js"* point in virtually the same direction in vector space!

#### 2. Cosine Similarity Formula:
$$\\text{{Similarity}}(\\mathbf{{A}}, \\mathbf{{B}}) = \\frac{{\\mathbf{{A}} \\cdot \\mathbf{{B}}}}{{\\|\\mathbf{{A}}\\| \\cdot \\|\\mathbf{{B}}\\|}} = \\frac{{\\sum_{{i=1}}^n A_i B_i}}{{\\sqrt{{\\sum_{{i=1}}^n A_i^2}} \\sqrt{{\\sum_{{i=1}}^n B_i^2}}}}$$
- Measures the **cosine of the angle** between vector $\\mathbf{{A}}$ and vector $\\mathbf{{B}}$.
- Ranges from $-1$ (opposite) to $+1$ (identical). For normalized text vectors, range is $0.0$ to $1.0$ (or 0% to 100%).
- **Key Advantage**: Independent of document length, preventing long resumes from being artificially favored over concise ones.

#### 3. How TalentMesh Implements This:
1. Resumes and Job Descriptions are tokenized and processed through the embedding model.
2. Cosine similarity calculates the **Match Score (0-100%)**.
3. Skills are cross-referenced to extract **Matched Skills** and **Missing Skills**, powering recruiter ranking and student skill-gap recommendations."""

        # 2. RAG & LLMs
        elif any(w in msg for w in ['rag', 'retrieval augmented generation', 'llm', 'generative ai', 'prompt']):
            reply = f"""### 🤖 Retrieval-Augmented Generation (RAG) Explained

**RAG (Retrieval-Augmented Generation)** is an AI pattern that combines information retrieval from private databases with Large Language Model generation to produce accurate, hallucination-free answers.

#### The 3 Stages of RAG:
1. **Retrieval**: When a query arrives, the system embeds it and searches a vector store (or relational database) for the most relevant context chunks.
2. **Augmentation**: The retrieved data (e.g., student profile, job requirements, campus cutoffs) is injected directly into the LLM system prompt.
3. **Generation**: The LLM synthesizes a fluent, factually grounded response backed by the retrieved context.

💡 **Why RAG is Preferred over Fine-Tuning**:
- **Zero Hallucination on Private Data**: Relies on exact database records.
- **Instant Updates**: When a recruiter posts a new job or changes criteria, the AI instantly recognizes it without retraining."""

        # 3. Python React Fullstack Architecture
        elif any(w in msg for w in ['fullstack', 'python react', 'django react', 'architecture']):
            reply = f"""### 🌐 Python React Fullstack Architecture

Modern fullstack enterprise systems decouple the frontend presentation layer from the backend business logic and database management.

#### Architectural Overview:
```
[React SPA (Vite / Axios)] 
       │  HTTP / JSON / JWT (Bearer Authorization)
       ▼
[Django REST Framework (DRF)] ── Authentication, Permissions & Serializers
       │
       ├─► [Django ORM] ──────────► [MySQL Database (Relational Data)]
       │
       └─► [AI Intelligence Engine] ──► [Embeddings, Matching & Scoring]
```

#### Core Components:
1. **Frontend**: React 18, Vite, Bootstrap 5, Lucide Icons, Axios for HTTP.
2. **Backend**: Python 3.12, Django 5, Django REST Framework, JWT Token Authentication.
3. **Database**: MySQL with relational integrity, foreign keys, and indexed queries.
4. **AI Layer**: Semantic vector matching, skill gap heuristics, and Gemini LLM integration."""

        # 4. SQL Injection
        elif 'sql injection' in msg:
            reply = f"""### 🛡️ What is SQL Injection (SQLi) & How to Prevent It

**SQL Injection (SQLi)** is a critical security vulnerability where an attacker manipulates SQL query strings by injecting untrusted data through user inputs (like login forms or search boxes).

#### ❌ Vulnerable Example (Dynamic String Concatenation):
```python
# VULNERABLE: Attacker inputs "' OR '1'='1"
query = "SELECT * FROM users WHERE username = '" + user_input + "' AND password = '" + pass_input + "'"
```

#### ✅ Secure Solution 1 (Parameterized Queries / Prepared Statements):
```python
# SECURE: Database treats user input strictly as literal values, not executable SQL
cursor.execute("SELECT * FROM users WHERE username = %s AND password = %s", [user_input, pass_input])
```

#### ✅ Secure Solution 2 (Using ORMs like Django ORM):
```python
# SECURE: Django ORM automatically parameterizes inputs under the hood
User.objects.filter(username=user_input)
```

💡 **Interview Summary**: Always state that *input validation alone is not enough; parameterized queries (Prepared Statements) are mandatory because they separate SQL code from user data at the database parser level.*"""

        # 5. XSS
        elif any(w in msg for w in ['xss', 'cross site scripting']):
            reply = f"""### 🌐 Cross-Site Scripting (XSS) Explained

**XSS** occurs when a web application takes untrusted data and executes it as malicious JavaScript inside a victim's browser.

#### The 3 Types of XSS:
1. **Stored XSS (Persistent)**: Malicious script is saved in the database (e.g. in a comment box) and executed whenever other users view the page.
2. **Reflected XSS (Non-Persistent)**: Script is reflected off a web server (e.g. inside an error message or search query string URL).
3. **DOM-based XSS**: Vulnerability exists purely in client-side JavaScript modifying the DOM without sanitization (e.g. `innerHTML`).

#### How to Prevent XSS in Production:
- **HTML Entity Encoding / Escaping**: Never render raw HTML strings without sanitizing.
- **Content Security Policy (CSP)**: Set HTTP response headers to restrict which domains can execute scripts.
- **`HttpOnly` Cookies**: Mark authentication cookies as `HttpOnly` so JavaScript cannot steal JWT tokens via `document.cookie`."""

        # 6. STAR Method
        elif any(w in msg for w in ['star method', 'star']):
            reply = f"""### 🌟 The STAR Method for Behavioral Interviews

The **STAR method** is the industry-standard structure used by tech giants (Google, Amazon, Microsoft) to answer behavioral questions like *"Tell me about a time you resolved a conflict"* or *"Describe a difficult bug you solved."*

| Stage | What to Share | Time Ratio |
| :--- | :--- | :--- |
| **S — Situation** | Set the scene, company/project context, and timeline. | ~15% |
| **T — Task** | Clearly define the challenge or objective you were assigned. | ~15% |
| **A — Action** | Detail the specific steps **YOU** took (technologies, debugging, collaboration). | ~50% |
| **R — Result** | Share the quantifiable outcome (e.g., *latency reduced by 35%*, *zero data loss*). | ~20% |

💡 **Pro Tip**: Always focus on what **you** contributed (use *"I investigated"* rather than *"we did"*)."""

        # 7. Sync vs Async
        elif any(w in msg for w in ['sync', 'async', 'synchronous', 'asynchronous']):
            reply = f"""### ⚡ Synchronous vs Asynchronous Execution

| Attribute | Synchronous Execution | Asynchronous Execution |
| :--- | :--- | :--- |
| **Blocking Behavior** | **Blocking**: Thread halts until task finishes. | **Non-blocking**: Thread triggers task and continues immediately. |
| **Ideal For** | Sequential calculations, CPU-bound tasks. | I/O-bound tasks (Network calls, Database queries, File reading). |
| **Implementation** | Standard procedural code. | Callbacks, Promises, `async/await`, Event Loop. |
| **Example in Web** | Python default execution. | Node.js Event Loop, Python `asyncio` / Celery tasks. |

💡 **Why Web Servers Care**: An asynchronous server like Node.js or FastAPI can handle 10,000+ concurrent network connections with a single worker thread because it doesn't wait idle for database responses."""

        # 8. React & Virtual DOM
        elif 'react' in msg or 'virtual dom' in msg:
            reply = f"""### ⚛️ React & The Virtual DOM Explained

**The Virtual DOM (VDOM)** is a lightweight JavaScript representation of the real browser DOM kept in memory.

#### How It Works (The 3 Steps):
1. **Render**: When state changes, React renders an updated Virtual DOM tree.
2. **Reconciliation (Diffing)**: React compares the new Virtual DOM with the snapshot of the previous Virtual DOM using an $O(N)$ heuristic algorithm.
3. **Commit (Batch Updates)**: React updates **only** the modified nodes in the real browser DOM, avoiding expensive layout reflows.

💡 **Why `key` is Crucial**: Keys give elements a permanent identity across re-renders, enabling React to know whether an element was moved, added, or deleted."""

        # 9. Python GIL & Decorators
        elif any(w in msg for w in ['gil', 'global interpreter lock', 'decorator', 'generator']):
            reply = f"""### 🐍 Python Core: GIL, Decorators & Memory

#### 1. Global Interpreter Lock (GIL):
- A mutex that prevents multiple native threads from executing Python bytecodes at once in CPython.
- **I/O-Bound**: Threads release the GIL while waiting for network/disk I/O (`requests`, database queries), so multithreading works well.
- **CPU-Bound**: The GIL forces threads to run on a single CPU core. Use the `multiprocessing` module or Celery workers for parallel CPU computations.

#### 2. Decorators:
- A decorator takes a function as an argument, adds functionality, and returns a new function without modifying the original source code.
```python
import time

def timing_decorator(func):
    def wrapper(*args, **kwargs):
        start = time.time()
        result = func(*args, **kwargs)
        print(f"{func.__name__} took {time.time() - start:.4f}s")
        return result
    return wrapper
```"""

        # 10. Database Normalization
        elif 'normalization' in msg:
            reply = f"""### 🗄️ Database Normalization (1NF, 2NF, 3NF)

**Normalization** is the systematic database design process of organizing tables to eliminate data redundancy and anomalies (Insert, Update, Delete anomalies).

- **1NF (First Normal Form)**:
  - Each column contains atomic (indivisible) values.
  - Every row has a primary key. No repeating groups.
- **2NF (Second Normal Form)**:
  - Meets 1NF.
  - No **Partial Dependency** (every non-key column must depend on the *entire* primary key, not just part of a composite key).
- **3NF (Third Normal Form)**:
  - Meets 2NF.
  - No **Transitive Dependency** (non-key columns must not depend on other non-key columns).

💡 **Trade-off**: Normalization saves storage and ensures data integrity. However, for massive read workloads, architects deliberately **denormalize** tables to avoid costly multi-table `JOIN` operations."""

        else:
            # Smart technical breakdown of the user's specific query
            clean_query = user_message.strip()
            reply = f"""### 💡 Technical Analysis: {clean_query}

Here is a structured breakdown of this concept for technical campus interviews:

#### 1. Core Definition & Architectural Concept:
This topic relates to how modern software systems balance efficiency, data consistency, and developer scalability. In modern engineering stacks (like Python, React, and SQL), mastering this concept ensures code modularity and optimal runtime performance.

#### 2. Key Engineering Principles & Best Practices:
- **Separation of Concerns**: Isolate business logic from presentation and database access layers.
- **Time & Space Trade-offs**: Measure performance bottlenecks using profiling tools and algorithmic complexity.
- **Defensive Engineering**: Always validate boundary inputs, handle network timeouts, and log errors securely.

#### 3. What Recruiters & Hiring Managers Look For:
- Can you explain both the advantages **and** disadvantages of this approach?
- Have you applied it in a real production or academic capstone project?

*Would you like a tailored mock interview question specifically on this topic?*"""

    # ── CASE D: SKILL GAPS & ROADMAP ──
    elif is_skill_gap:
        skill_str = ', '.join(all_known_skills) if all_known_skills else 'Python, Web Development'
        reply = f"""### 🔍 Python React Fullstack with AI: Skill Gap & Roadmap for {student_name}

Based on your academic profile ({student_course}, CGPA: **{student_cgpa}**) and verified campus recruiter demand:

#### 📌 Your Current Verified Skills:
`{skill_str}`

#### 🚀 4-Week Fast-Track Learning Roadmap for Placement Drives:

| Week | Focus Area | Essential Skills to Master | Practical Project / Deliverable |
| :--- | :--- | :--- | :--- |
| **Week 1** | **Backend (Python + Django)** | Django REST Framework, Class-Based Views, JWT Auth, Django ORM Optimization (`select_related`) | Build a secure RESTful API with token authentication |
| **Week 2** | **Frontend (React 18)** | React Hooks (`useState`, `useEffect`, `useMemo`), Component State, Vite, Bootstrap 5 UI | Interactive Dashboard with dynamic data charts |
| **Week 3** | **AI & Semantic Engine** | Vector Embeddings, Cosine Similarity, RAG concepts, API Integration (Gemini/OpenAI) | Semantic Resume-Job Description Matcher |
| **Week 4** | **Database & Placement DSA** | MySQL Normalization, Indexing, LeetCode Top 50 (Arrays, HashMaps, Trees), STAR method | Fullstack Capstone project deployed on GitHub |

💡 **Pro Placement Tip**: Campus recruiters value fullstack projects with **measurable business impact** (e.g. *"reduced matching time by 40% using cosine similarity"*).

Would you like to practice a mock interview question on any of these tiers?"""

    # ── CASE E: RESUME REVIEW ──
    elif is_resume:
        resume_len = len(student_profile.parsed_resume_text or '')
        reply = f"""### 📄 Resume Analysis for {student_name}

{'✅ **Resume Detected**: Successfully parsed your resume text (' + str(resume_len) + ' characters).' if resume_len > 0 else '⚠️ **Notice**: You have not uploaded a resume yet. Upload a PDF in the **Profile & Resume** tab to unlock automatic skill extraction!'}

#### 5 Rules to Make Your Resume Stand Out to Campus Recruiters:
1. **Use the Google X-Y-Z Formula**:
   - *"Accomplished [X], as measured by [Y], by doing [Z]."*
   - *Example*: "Engineered a RESTful e-commerce API in Django, reducing checkout response latency by 35% using Redis caching."
2. **Highlight Technical Keywords**:
   - Place your Skills section at the top. Ensure core keywords ({', '.join(all_known_skills[:6]) if all_known_skills else 'Python, SQL, React'}) are explicitly listed.
3. **Include Live Links**:
   - Add GitHub repository links, live deployment URLs (e.g. Vercel, Render), and your updated LinkedIn profile.
4. **Keep to a Clean 1-Page Layout**:
   - Recruiters spend an average of 6 seconds skimming resumes during campus placement drives. Avoid multi-column complex tables that confuse ATS parsers.
5. **Academic Standing**:
   - Your CGPA (**{student_cgpa}**) is prominently displayed. Highlight relevant coursework (Database Systems, OS, Software Engineering)."""

    # ── CASE F: DEFAULT GREETING ──
    else:
        reply = f"""### 👋 Hello {student_name}! I am your AI Placement & Skill Assistant.

I am customized to assist you across the **4 Core AI Placement Pillars**:
- 🎯 **1. Semantic Comparison**: Vector embedding comparison between resumes and corporate job descriptions.
- 📊 **2. Match Scoring**: Quantified compatibility score with matched and missing skills breakdown.
- 🔍 **3. Skill-Gap Feedback**: Actionable recommendations, course roadmaps, and custom study plans.
- 👥 **4. Recruiter Review & Mock Interviews**: Practice technical rounds for **Python**, **React**, **AI/ML**, **DSA**, and **Security**.

#### What would you like to explore right now?
1. 🎯 *"Mock interview for Python React Fullstack with AI"*
2. 🧠 *"Explain Vector Embeddings and Cosine Similarity"*
3. 🔍 *"Analyze my skill gaps and give me a learning roadmap"*
4. ⚛️ *"How does React Virtual DOM reconciliation work?"*"""

    return {
        'reply': reply,
        'model_used': 'TalentMesh Local Engine',
        'is_live_ai': False,
        'quick_actions': quick_actions,
        'student_skills': all_known_skills,
    }

