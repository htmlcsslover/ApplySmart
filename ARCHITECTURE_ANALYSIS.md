# ApplySmart Architecture & Canonical Resume Pipeline

## Executive Overview

**ApplySmart** is a browser-based AI-powered job application tracking and resume analysis platform. It combines **local ML analysis** with **optional Groq API integration** to help users optimize their resumes, discover matching job opportunities, and track their job applications.

The system is built entirely in the **browser** (client-side), using **localStorage** for persistence. It eliminates the need for backend infrastructure while maintaining sophisticated NLP-driven insights.

---

## System Architecture

### High-Level Data Flow

```
User Input (Resume Upload)
    ↓
PDF/TXT Extraction (pdf.js)
    ↓
Resume Parser (Heuristic-based)
    ↓
Canonical Model Builder
    ↓ (branches)
├─→ Groq API Analysis (optional, cached)
│   └─→ Structured Resume (JSON)
│
└─→ Local ML Analysis (always runs)
    └─→ Career Intelligence
        └─→ Suggested Roles
        └─→ Job Recommendations
        └─→ Upskilling Suggestions
    ↓
Render UI (All Sections)
    ↓
Track Applications in Dashboard
```

### Technology Stack

| Layer                  | Technologies                                      |
| ---------------------- | ------------------------------------------------- |
| **Frontend UI**        | HTML5, Tailwind CSS 4, Modern JavaScript (ES6+)   |
| **State Management**   | localStorage (no server backend)                  |
| **File Parsing**       | pdf.js (PDF extraction), regex-based text parsing |
| **AI Integration**     | Groq API (optional), Local ML (always)            |
| **Data Normalization** | Custom skill extractors, text processors          |
| **Theme**              | Dark/Light mode toggle                            |
| **Auth**               | Simple email/password stored in localStorage      |

---

## Core Modules & Responsibilities

### 1. **Authentication & User Management** (`/auth/`)

**Files:**

- `dashboardAuth.js` — Main auth orchestrator, user session management
- `login.js` — Login form handling
- `signup.js` — Signup form handling
- `authStorage.js` — localStorage persistence for auth state

**Flow:**

1. User signs up or logs in with email/password
2. Credentials stored in `localStorage[APPLYSMART_AUTH_KEY]`
3. On page load, `dashboardAuth.js` hydrates user session
4. Application tracker uses per-user `localStorage` key (scoped to user)
5. Logout clears auth & switches UI

**Key Functions:**

- `initializeDashboardAuth()` — Restore user session on load
- `getCurrentUser()` — Get active user from localStorage
- `authenticateUser()` — Validate login credentials

---

### 2. **Resume Upload & File Processing** (`/config/resume/`)

#### 2.1 **resumeUpload.js** — Entry Point

**Responsibilities:**

- Drag-and-drop or file picker UI binding
- PDF/TXT file routing to appropriate parser

**Flow:**

```javascript
handleFileInputChange() or handleDrop()
    ↓
readResumeFile() — pdf.js for PDF, File API for TXT
    ↓
cleanText = normalizeResumeText()
    ↓
EMIT: "resumeFileReady" → mlUi.js listens
```

**Key Functions:**

- `initResumeUpload()` — Bind drag-drop listeners
- `readResumeFile(file)` — Route to PDF or TXT parser
- `extractTextFromPdf(file)` — Use pdf.js to extract text
- `handleDeleteResume()` — Clear resume & reset UI

#### 2.2 **resumeParser.js** — Heuristic-Based Parser

**Philosophy:** No LLM calls during parsing. Pure regex + heuristics.

**6-Stage Pipeline:**

| Stage                          | Task                                     | Example                             |
| ------------------------------ | ---------------------------------------- | ----------------------------------- |
| 1. **Cleanup**                 | Normalize whitespace, ligatures, quotes  | `\uFB01` → "fi"                     |
| 2. **Section Detection**       | Find resume sections by heading patterns | "Experience", "Skills", "Education" |
| 3. **Entity Extraction**       | Extract contact, dates, companies, roles | "2020-2022" → { start, end }        |
| 4. **Semantic Classification** | Label achievements vs roles vs summaries | "Led team of 5" → achievement       |
| 5. **Normalization & Dedup**   | Remove duplicates, unify formats         | "Python, python, PYTHON" → "Python" |
| 6. **Shape Output**            | Return structured object for UI          | StructuredResume                    |

**Output Shape (Legacy):**

```javascript
{
  profile: { fullName, summary, ... },
  experience: [{ jobTitle, company, dates, achievements, technologies }],
  education: [{ institution, degree, ... }],
  certifications: [{ name, issuer, date }],
  projects: [{ name, description, technologies }],
  skills: { technicalSkills: [], softSkills: [] },
  keywords: [],
  metrics: [],
}
```

**Key Functions:**

- `normalizeResumeText(text)` — Stage 1 cleanup
- `detectExecutiveSummary(line)` — Identify profile section
- `extractExperience(section)` — Parse job entries with dates & achievements
- `extractSkillsFromText(text)` — Skill keyword extraction

---

### 3. **Canonical Resume Model** (`canonicalModel.js`)

**Purpose:** Single source of truth for all resume data. Every render path reads from this.

**Why Canonical?**

- Groq and local parsers produce different JSON shapes
- Canonical model unifies both sources
- One shape = predictable rendering

**Canonical Schema:**

```javascript
{
  resumeHash: "abc123...",  // Identify this resume

  profile: {
    name: "Jane Doe",
    title: "Senior Product Manager",      // professional headline
    summary: "...",                        // executive summary
    contact: { email, phone, location },
    yearsOfExperience: 8,
    seniorityLevel: "Senior",
  },

  experience: [
    {
      company: "TechCorp",
      role: "Product Manager",
      dates: { start: "2020-01-01", end: "2023-12-31" },
      summary: "Led product strategy...",
      achievements: ["Increased MAU by 40%", "Shipped 12 features"],
      skills: ["Product Strategy", "SQL", "Analytics"],
      technologies: [],
      employmentType: "Full-time",
    }
  ],

  education: [
    {
      institution: "Stanford University",
      degree: "MS",
      fieldOfStudy: "Computer Science",
      graduationDate: "2015-06-01",
    }
  ],

  certifications: [
    {
      name: "AWS Solutions Architect",
      issuer: "Amazon",
      date: "2021-03-15",
    }
  ],

  projects: [
    {
      name: "Career Analytics Dashboard",
      description: "...",
      technologies: ["React", "PostgreSQL"],
      link: "https://...",
    }
  ],

  skills: {
    technical: ["Python", "SQL", "React", "AWS"],
    soft: ["Leadership", "Communication", "Strategic Thinking"],
    tools: ["Jira", "Figma", "Excel"],
    frameworks: ["Agile", "Scrum"],
    languages: ["English", "Spanish"],
  },

  careerIntelligence: {
    detectedArchetype: "executive",
    suggestedRoles: [
      {
        title: "VP of Product",
        match: "Strong",
        reasoning: "Led product strategy and shipped 12 features",
        confidence: 0.92,
      }
    ],
    upskillSuggestions: [
      "Data Science for Product Metrics",
      "Financial Acumen for P&L Management"
    ],
    strengths: ["Strategic Planning", "Cross-functional Leadership"],
    gaps: ["Advanced SQL", "Machine Learning Fundamentals"],
  },

  metadata: {
    createdAt: "2024-05-10T12:00:00Z",
    parsedWith: "local" | "groq",
    version: 2,
  }
}
```

#### Building Canonical Data

**From Groq (Full Analysis):**

```javascript
buildCanonicalFromGroq(groqJson)
  1. Parse Groq's JSON response
  2. Normalize skill labels (e.g., "javascript" → "JavaScript")
  3. Classify skills by category (technical, soft, tools, frameworks, languages)
  4. Extract archetype from keywords
  5. Return canonical shape
```

**From Local Parser (Heuristic):**

```javascript
buildCanonicalFromLocal(parsed, resumeText)
  1. Take legacy StructuredResume from resumeParser.js
  2. Extract skills using skillExtractor.js
  3. Generate archetype using localCareerIntelligence.js
  4. Classify skills by semantic meaning
  5. Return canonical shape
```

**Key Functions:**

- `buildCanonicalFromGroq(groqJson)` — Groq → canonical
- `buildCanonicalFromLocal(parsed, resumeText)` — Local → canonical
- `normalizeSkillLabel(value)` — Standardize skill names
- `filterSkillArray(arr)` — Dedupe & validate skill list
- `buildCategorizedSkillBuckets(skills)` — Sort by category

---

### 4. **Resume Storage & Caching** (`resumeStorage.js`)

**Purpose:** Manage all resume data in localStorage, including caching strategies.

**localStorage Keys:**

| Key                             | Contents                   | Scope                   |
| ------------------------------- | -------------------------- | ----------------------- |
| `APPLYSMART_ACTIVE_RESUME_HASH` | Current resume fingerprint | Per-user                |
| `APPLYSMART_RESUME_[HASH]`      | Full resume text           | Per-user, keyed by hash |
| `APPLYSMART_CANONICAL_[HASH]`   | Canonical model JSON       | Per-user, keyed by hash |
| `APPLYSMART_ANALYSIS_[HASH]`    | Legacy analysis data       | Per-user, keyed by hash |
| `APPLYSMART_VERSION_[HASH]`     | Schema version & metadata  | Per-user, keyed by hash |

**Hash-Based Caching:**

Why hash-based?

- User uploads same resume twice → no duplicate Groq calls
- User edits resume → new hash → re-analyze only changed resume
- Multiple resumes per user → each stored independently

**Hash Computation:**

```javascript
createResumeHash(resumeText)
  → SHA-256(resumeText + user + timestamp)
  → Used as unique identifier for this resume
```

**Key Functions:**

- `saveResumeData(data)` — Store parsed resume
- `saveCanonicalResume(canonical)` — Store canonical model
- `getCanonicalResume()` — Retrieve canonical (current active resume)
- `createResumeHash(text)` — Generate unique fingerprint
- `isAnalysisValid(hash)` — Check if Groq analysis is cached & valid

---

### 5. **AI Integration Layer** (`/config/ai/`)

#### 5.1 **aiService.js** — Hybrid Orchestrator

**Philosophy:** Groq for complex extraction, local ML for everything else.

**When to use Groq:**

1. ✅ Structured resume extraction (first upload)
2. ✅ Job title suggestions (once per resume)
3. ❌ Skip on page load (no blocking API calls)
4. ❌ Skip for rendering (use cached results)

**Groq Calls (Cached):**

```javascript
analyzeResumeWithGroqOnce(resumeText, forceRegenerate = false)
  1. Create hash of resume
  2. Check if already analyzed & cached
  3. If cached & valid → return cached structured resume
  4. If not cached → call Groq API
  5. Parse JSON response → canonical shape
  6. Save to localStorage
  7. Fire "resumeAnalyzedWithGroq" event → mlUi.js renders
```

**Error Handling:**

- If Groq API key missing → log warning, continue to local analysis
- If Groq call fails → gracefully degrade to local ML
- Never block UI waiting for Groq

**Key Functions:**

- `analyzeResumeWithGroqOnce(resumeText)` — Get structured resume from Groq (cached)
- `generateJobSuggestions(canonical)` — Get job recommendations
- `analyzeResumeAgainstJob(resumeText, jobDescription)` — Compare resume to job posting

#### 5.2 **groqProvider.js** — Groq API Client

Wraps Groq API calls with:

- API key validation
- Timeout handling
- Error propagation
- Response parsing

#### 5.3 **promptBuilder.js** — Prompt Engineering

Constructs structured prompt for Groq to return consistent JSON:

```javascript
buildStructuredResumeExtractionPrompt(resumeText)
  → "Extract the following from this resume in JSON format:
       {
         profile: { name, title, summary, ... },
         experience: [{ company, jobTitle, achievements, ... }],
         education: [...],
         skills: { technical: [], soft: [], ... },
         suggestions: { suggestedRoles: [] }
       }"
```

---

### 6. **Local ML & Career Intelligence** (`/config/ml/` + `localCareerIntelligence.js`)

#### 6.1 **mlService.js** — Analysis Engine

**Functions:**

- `prepareResumeDisplayData()` — Normalize data for rendering
- `analyzeTargetRoleFit(canonical, targetRole)` — Score fit for specific role
- `analyzeJobFitDetailed(canonical, jobDescription)` — Detailed job match

**Logic:**

1. Extract skills from resume
2. Extract required skills from job description
3. Calculate intersection & gaps
4. Apply career progression/transition bonuses
5. Return score (0-100) + matched skills + missing skills

#### 6.2 **localCareerIntelligence.js** — Archetype Matcher

**Purpose:** Determine career archetype from resume keywords, then recommend roles.

**Archetypes (Examples):**

```javascript
{
  id: "customer_support",
  keywords: ["customer service", "zendesk", "ticket", "sla", ...],
  title: "Customer Support Professional",
  roles: [
    { title: "Customer Success Manager", match: "Good" },
    { title: "Support Team Lead", match: "Good" },
  ],
  jobs: [
    { title: "Support Representative", level: "Mid" },
  ],
  upskill: ["CRM Administration", "Data Analysis"],
  strengthPatterns: ["ticket resolution", "sla management"],
  gapPatterns: ["crm depth", "reporting metrics"],
}
```

**Archetype Detection:**

1. Count keyword matches in resume
2. Find highest-scoring archetype
3. Recommend roles & jobs from that archetype
4. Suggest upskilling based on gap patterns

**Key Functions:**

- `generateLocalCareerIntelligence(canonical)` — Full analysis
- `detectArchetype(resumeText)` — Find matching archetype
- `recommendRolesForArchetype(archetype)` — Get role suggestions
- `suggestUpskillPaths(archetype)` — Recommend learning areas

#### 6.3 **skillExtractor.js** — Skill Recognition

**Approach:** Regex patterns + keyword database + semantic deduplication

**Known Skill Patterns:**

```javascript
const KNOWN_TECHNICAL_SKILLS = [
  "Python", "Java", "JavaScript", "SQL", "React", "AWS", "Docker", ...
];

const SOFT_SKILLS = [
  "Leadership", "Communication", "Problem-solving", "Time management", ...
];
```

**Extraction:**

```javascript
extractSkillsFromText(resumeText)
  1. Tokenize resume into words
  2. Check each token against KNOWN_TECHNICAL_SKILLS
  3. Check for multi-word patterns (e.g., "machine learning")
  4. Extract soft skills via NLP patterns
  5. Dedupe by semantic similarity
  6. Return [ skill1, skill2, ... ]
```

**Key Functions:**

- `extractSkillsFromText(text)` → ["Python", "AWS", "Leadership"]
- `extractSoftSkillsFromText(text)` → ["Communication", "Teamwork"]
- `getDisplaySkills(skills)` → Skills for UI rendering

#### 6.4 **jobMatcher.js** — Job-to-Resume Scoring

**Algorithm:**

```
Match Score = (matched_skills / required_skills) * 100

Bonuses:
  + Career progression detected → +10 points
  + Career transition with matched skills → +5 points

Clamped to [0, 100]
```

**Key Functions:**

- `matchResumeToJob(resumeText, jobDescription)` → { score, matched, missing }
- `matchResumeToGeneratedJobs(resumeAnalysis, jobs)` → Array of scored jobs
- `analyzeFitForTargetRole(canonical, roleTitle)` → Detailed fit analysis

---

### 7. **Rendering & UI** (`/config/ml/render.js`)

**Responsibility:** Transform canonical model → DOM elements

**Render Order (when data exists):**

1. **Profile Card** — Name, title, summary, contact
2. **Experience Section** — Paginated list of jobs
3. **Education** — Degrees, institutions
4. **Certifications** — Certs with dates
5. **Projects** — Side projects, portfolio
6. **Skills Section** — Categorized skills (technical, soft, tools)
7. **Smart Career Matching**
   - Suggested Roles
   - Suggested Jobs
   - Resume Improvements
   - Fit Analysis

**Visibility Rules:**

- On page load with no resume → ALL sections hidden
- After upload → only sections with real data shown
- No empty cards, no placeholder text
- Smooth fade-in transitions

**Key Functions:**

- `renderProfileCard(canonical)` → DOM
- `renderExperienceSection(canonical)` → Paginated list
- `renderSkillsSection(canonical)` → Categorized skills
- `renderSuggestedRoles(roles)` → Role recommendations
- `renderSuggestedJobs(jobs)` → Job recommendations

---

### 8. **Job Application Tracker** (`/config/tableTracker/`)

**Purpose:** Track job applications with status, notes, follow-ups.

**Files:**

- `state.js` — In-memory application state
- `render.js` — Table rendering from state
- `events.js` — Button/form event binding
- `form.js` — Add/edit application modal
- `modals.js` — Modal UI management
- `rowActions.js` — Delete, update, archive actions
- `statusStyles.js` — Color/styling per status
- `init.js` — Initialize tracker on page load

**State Shape:**

```javascript
{
  applications: [
    {
      id: "uuid",
      jobTitle: "Senior PM",
      company: "Acme Corp",
      status: "applied" | "interview" | "offered" | "rejected",
      dateApplied: "2024-05-10",
      notes: "Great cultural fit, strong product team",
      followUpDate: "2024-05-20",
      salary: "$150k-$170k",
      location: "San Francisco, CA",
    },
  ];
}
```

**Persistence:** Per-user localStorage (scoped by current user)

**Key Functions:**

- `initializeApplications()` → Load from localStorage
- `addApplication(data)` → Insert new application
- `updateApplication(id, data)` → Modify existing
- `deleteApplication(id)` → Remove application
- `changeStatus(id, newStatus)` → Update status

---

### 9. **Theme Management** (`/config/theme/themeToggle.js`)

**Purpose:** Dark/light mode toggle with persistence

**Mechanism:**

1. On page load → check `localStorage[APPLYSMART_THEME]`
2. If "dark" or system preference dark → add `class="dark"` to `<html>`
3. Tailwind scoped CSS applies dark styles
4. Toggle button updates localStorage & toggles class

**Key Functions:**

- `initThemeToggle()` → Set up toggle listener
- `setTheme(mode)` → "dark" | "light"

---

## Resume Pipeline: Step-by-Step

### Phase 1: Upload & Parse

```
User selects resume file (PDF or TXT)
    ↓
resumeUpload.js → readResumeFile()
    ↓
if PDF → extractTextFromPdf() using pdf.js
if TXT → Read as plain text
    ↓
resumeParser.js → normalizeResumeText()
    ├─ Stage 1: Cleanup whitespace, quotes, ligatures
    ├─ Stage 2: Detect section headers
    ├─ Stage 3: Extract entities (dates, companies, roles)
    ├─ Stage 4: Classify achievements vs summaries
    ├─ Stage 5: Normalize & dedupe
    └─ Stage 6: Return StructuredResume
    ↓
EMIT: "resumeFileReady" event
```

### Phase 2: Analysis Branching

```
mlUi.js listens to "resumeFileReady"
    ↓
resumeUpload.js → Two parallel paths:

PATH A: Groq Analysis (Optional, Async, Cached)
  analyzeResumeWithGroqOnce(resumeText)
    ├─ Create hash of resume
    ├─ Check localStorage cache
    ├─ If cached → return immediately
    └─ If not → call Groq API
        ├─ buildStructuredResumeExtractionPrompt()
        ├─ Send to Groq
        ├─ Parse JSON response
        └─ Save to localStorage
    ↓
    buildCanonicalFromGroq(groqJson)
    ↓
    EMIT: "resumeAnalyzedWithGroq"

PATH B: Local ML Analysis (Always Runs, Immediate)
  1. buildCanonicalFromLocal(parsed, resumeText)
     ├─ Extract skills via skillExtractor.js
     ├─ Generate archetype via localCareerIntelligence.js
     ├─ Classify skills by category
     └─ Return canonical shape

  2. generateLocalCareerIntelligence(canonical)
     ├─ Detect resume archetype (customer support, engineering, etc.)
     ├─ Recommend roles from archetype
     ├─ Suggest upskilling paths
     └─ Return { suggestedRoles, suggestedJobs, upskill }

  ↓
  EMIT: "resumeAnalyzedLocally"
```

### Phase 3: Canonical Consolidation

```
mlUi.js listens to "resumeAnalyzedLocally" or "resumeAnalyzedWithGroq"
    ↓
getCurrentCanonicalResume()
    ├─ If Groq analysis available → use that (preferred)
    └─ If only local → use local canonical
    ↓
For each section in canonical:
  if data.length > 0 → unhide section
  else → keep hidden (no empty cards)
```

### Phase 4: Rendering

```
mlUi.js → initMlUi()
    ↓
For each enabled section:

1. renderProfileCard(canonical.profile)
   → DOM: name, title, summary, contact

2. renderExperienceSection(canonical.experience)
   → Table: company, role, dates, achievements
   → Paginated (5 per page)

3. renderEducationSection(canonical.education)
   → List: institution, degree, date

4. renderCertificationsSection(canonical.certifications)
   → List: name, issuer, date

5. renderProjectsSection(canonical.projects)
   → List: name, description, tech stack

6. renderSkillsSection(canonical.skills)
   → Categorized buckets:
     - Technical (Python, AWS, SQL)
     - Soft (Leadership, Communication)
     - Tools (Jira, Figma)
     - Frameworks (Agile, Scrum)
     - Languages (English, Spanish)

7. renderSuggestedRoles(canonical.careerIntelligence.suggestedRoles)
   → Cards: role title, match strength, reasoning

8. renderSuggestedJobs(suggestedJobs)
   → Filtered job recommendations with scores

9. renderResumeImprovementInsights()
   → Actionable suggestions for gaps
```

### Phase 5: Dashboard Integration

```
User returns to dashboard.html
    ↓
dashboardAuth.js → initializeApplications()
    ├─ Load from localStorage[APPLYSMART_APPLICATIONS_[userId]]
    └─ Hydrate tableTracker with existing applications
    ↓
tableTracker → render.js
    ├─ renderApplicationsTable()
    └─ Display: company, role, status, date, follow-up
    ↓
User can:
  ✓ Add new application
  ✓ Update status
  ✓ Set follow-up date
  ✓ Delete application
```

---

## Key Design Patterns

### 1. **Hash-Based Caching**

- Each resume gets unique hash (SHA-256)
- Groq results cached by hash
- Multiple resumes per user stored independently
- Same resume uploaded twice → no duplicate Groq calls

### 2. **Canonical Model**

- Groq and local parsers produce different JSON shapes
- Canonical model unifies both
- All rendering reads from canonical
- Single source of truth

### 3. **Lazy Rendering**

- Sections only visible if they have data
- No empty cards or placeholder text
- Smooth fade-in transitions
- Memory-efficient (hidden elements not rendered)

### 4. **Async Non-Blocking**

- Groq API calls async (fire-and-forget pattern)
- Page renders with local ML results immediately
- Groq results populate progressively when ready
- No blocking on AI API

### 5. **Per-User localStorage Scoping**

- Auth stores user ID in `currentUser`
- All resume/application data keyed by user
- Multiple users on same device → isolated data
- Logout clears current user's session

### 6. **Event-Driven Architecture**

- `resumeFileReady` → resumeParser finished
- `resumeAnalyzedLocally` → local ML complete
- `resumeAnalyzedWithGroq` → Groq analysis ready
- `resumeStructuredDataReady` → all analysis done, render
- Decouples modules, enables async flow

---

## Data Flow Diagram: Complete Canonical Pipeline

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                          ApplySmart Canonical Pipeline                       │
└─────────────────────────────────────────────────────────────────────────────┘

[User Uploads Resume]
         │
         ↓
    [resumeUpload.js]
         │
    ┌────┴────┐
    │          │
   PDF        TXT
    │          │
    ↓          ↓
[pdf.js]  [File API]
    │          │
    └────┬─────┘
         │
         ↓
 [resumeParser.js] ← 6-stage heuristic pipeline
    ├─ Cleanup
    ├─ Section detection
    ├─ Entity extraction
    ├─ Semantic classification
    ├─ Normalization
    └─ StructuredResume output
         │
         ↓
  [createResumeHash]
         │
         ↓
   ┌─────┴─────────┐
   │               │
   ↓               ↓
[Groq Path]   [Local ML Path]
   │               │
   ├─ Cache hit?   ├─ buildCanonicalFromLocal()
   │ ├─ YES →      │   ├─ skillExtractor
   │ │  return     │   └─ localCareerIntelligence
   │ └─ NO ↓       │
   │ ├─ Call API   │
   │ ├─ Parse JSON │
   │ └─ Cache it   │
   │               │
   └─────┬─────────┘
         │
         ↓
 [buildCanonicalFromGroq()] OR [buildCanonicalFromLocal()]
         │
         ├─ Normalize skill labels
         ├─ Categorize skills
         ├─ Extract archetype
         ├─ Dedupe entities
         └─ → CANONICAL MODEL
         │
         ↓
  [saveCanonicalResume()]
         │ (localStorage)
         │
         ↓
  [mlUi.js renders ALL sections]
         │
    ┌────┴────────────────────────────────────────┐
    │                                              │
    ↓                                              ↓
[Visible Sections]                      [Hidden Sections]
  │                                         │
  ├─ Profile Card                          └─ Sections with
  ├─ Experience (paginated)                   no data
  ├─ Education
  ├─ Certifications
  ├─ Projects
  ├─ Skills (categorized)
  └─ Career Intelligence
     ├─ Suggested Roles
     ├─ Suggested Jobs
     ├─ Improvements
     └─ Fit Analysis
         │
         ↓
    [User navigates to Dashboard]
         │
         ↓
   [Track Applications]
      │
      ├─ Add
      ├─ Update
      ├─ Delete
      └─ Archive
```

---

## Error Handling & Fallbacks

| Scenario                           | Handling                                     |
| ---------------------------------- | -------------------------------------------- |
| **PDF extraction fails**           | Show error, allow user to paste text         |
| **Groq API key missing**           | Log warning, continue with local ML          |
| **Groq API timeout**               | Gracefully degrade to local analysis         |
| **Empty resume**                   | Show "No data" message, keep sections hidden |
| **Auth token expired**             | Redirect to login                            |
| **localStorage quota exceeded**    | Warn user, suggest clearing old resumes      |
| **Parser fails on malformed text** | Return empty sections, don't crash           |

---

## Caching Strategy

### Groq API Results

- **Cached by:** Resume hash
- **Expiration:** Never (assumes content immutable)
- **Invalidation:** User manually re-uploads or clicks force-regenerate
- **Storage:** localStorage `APPLYSMART_CANONICAL_[HASH]`

### Local ML Results

- **Cached by:** Resume hash
- **Expiration:** None (deterministic, no API variance)
- **Recomputed:** Only on new resume upload
- **Storage:** In-memory (rebuilt from canonical on page load)

### Parsed Resume Text

- **Stored:** `APPLYSMART_RESUME_[HASH]`
- **Used for:** Skill extraction, archetype detection
- **Lifetime:** Until user deletes resume or clears cache

---

## Performance Considerations

| Operation              | Timing  | Blocking?             |
| ---------------------- | ------- | --------------------- |
| PDF text extraction    | ~500ms  | Yes (UI waits)        |
| Resume parsing         | ~100ms  | Yes                   |
| Canonical building     | ~50ms   | Yes                   |
| Groq API call          | ~2000ms | No (async)            |
| Local ML analysis      | ~100ms  | No (immediate render) |
| Full rendering         | ~300ms  | Yes (after analysis)  |
| **Total (with Groq)**  | ~3s     | Progressive render    |
| **Total (local only)** | ~650ms  | Immediate             |

---

## Extension Points

### Adding a New Analysis

1. Add function to `localCareerIntelligence.js`
2. Call from `mlUi.js` after canonical is ready
3. Add render function to `render.js`
4. Show/hide based on data availability

### Integrating a New AI Provider

1. Create new file: `config/ai/newProvider.js`
2. Implement same signature as `groqProvider.js`
3. Update `aiService.js` to dispatch to new provider
4. Results flow through canonical model (no changes needed)

### Custom Skill Classifier

1. Create new file: `config/ml/customClassifier.js`
2. Export `classifySkills(skills)` → { technical, soft, ... }
3. Update `canonicalModel.js` to use custom classifier
4. Skills automatically categorized in canonical

---

## Summary: The Canonical Resume Pipeline

1. **Upload** → PDF/TXT text extraction
2. **Parse** → Heuristic-based structural analysis (6 stages)
3. **Hash** → Create unique fingerprint for caching
4. **Branch** → Parallel Groq (optional) + Local ML (always)
5. **Unify** → Convert both to canonical model
6. **Consolidate** → Single source of truth
7. **Render** → Transform canonical → DOM
8. **Persist** → Save to localStorage, cache Groq results
9. **Track** → User can add job applications to dashboard

**Key Win:** Groq provides deeper insights, local ML ensures immediate, offline-capable experience. Both feed the same canonical model, guaranteeing consistent rendering and no code duplication.
