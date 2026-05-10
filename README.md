# ApplySmart MVP

## TL;DR

A job application tracker with AI-powered resume analysis. Track applications, analyze resume fit for roles, get job suggestions, and manage your career profile. All data stays in your browser (LocalStorage). Uses Groq AI for resume parsing and job suggestions, with local ML for fast repeated analysis.

## Features

### Job Application Tracking
- Add, edit, delete job applications
- Track interview status (No Interview, Scheduled, Passed, Rejected)
- Track application status (In Review, Hired, Failed, Resigned)
- Sort by company, role, date, interview status, application status
- Multi-select and bulk delete
- Search/filter applications
- Pagination for large lists
- Employment types: Primary Job, Part Time, Internship, Freelance, Contract, Temporary

### Resume Analysis
- Upload TXT or PDF resumes
- AI-powered resume parsing using Groq
- Profile summary extraction (name, headline, contact, summary)
- Experience parsing with achievements
- Education and certification extraction
- Project details extraction
- Skills categorization (Technical, Tools, Frameworks, Languages, Soft Skills, Design)
- Resume improvement insights
- Career matching and role suggestions
- Job fit analysis for target roles

### Profile Management
- Register resume as your career profile
- View structured profile with all resume sections
- Profile work summary showing current employment
- Remove profile functionality

### Smart Career Matching
- Analyze fit for target roles (qualitative: Strong/Moderate/Needs Improvement)
- Suggested roles based on resume skills
- Suggested jobs based on skills (clickable for detailed analysis)
- Resume improvement recommendations
- Skill gap analysis

### Data Storage
- All data stored in browser LocalStorage
- No server required
- Data persists across sessions
- Export/import functionality available

### Keyboard Navigation
- Enter: Submit forms where appropriate
- Escape: Close modals, clear dropdowns, cancel temporary UI states
- Normal typing preserved in text inputs

### Responsive Design
- Mobile-friendly layout
- Works on small screens
- Dark/light mode toggle

## Architecture

### Local Browser Matching Engine

This version uses a hybrid Groq + Local ML architecture.

- Groq is only used when generating new job suggestions and parsing resumes.
- Generated jobs and parsed resumes are cached in LocalStorage.
- Local ML handles repeated scoring and insights.
- This reduces API usage and keeps the MVP $0-friendly.
- GitHub Pages cannot hide API keys, so Groq keys should only be used locally unless a serverless proxy is added later.
- User data stays in the browser through LocalStorage.
- Resume skill extraction, job match scoring, missing keyword detection, role recommendations, and resume suggestions run in vanilla JavaScript.

### LocalStorage Keys

**Resume & Analysis:**
- `APPLYSMART_RESUME_TEXT` - Raw resume text
- `APPLYSMART_STRUCTURED_RESUME_{hash}` - Parsed resume data
- `APPLYSMART_RESUME_VERSIONS` - Resume version tracking
- `APPLYSMART_RESUME_VIEW_HIDDEN` - View visibility state

**Profile:**
- `APPLYSMART_USER_PROFILE` - Registered user profile
- `APPLYSMART_PROFILE_SNAPSHOT` - Profile snapshot

**Applications:**
- `APPLYSMART_APPLICATIONS` - Job applications list
- `APPLYSMART_APPLICATIONS_{userId}` - Per-user applications (if auth enabled)

**ML & Matching:**
- `APPLYSMART_FEATURE_VECTOR` - Candidate feature vector
- `APPLYSMART_ML_PREDICTIONS` - ML predictions
- `APPLYSMART_ML_DATASET` - Training dataset
- `APPLYSMART_TRAINED_MODELS` - Trained ML models
- `APPLYSMART_INFERENCE_CACHE` - Inference cache

**AI Services:**
- `GROQ_API_KEY` - Groq API key (set in LocalStorage)

**UI State:**
- `APPLYSMART_THEME` - Theme preference (dark/light)

## Pages

### Dashboard (`dashboard.html`)
Main application dashboard with:
- Current job display (outside table, by employment type)
- Application table with all job applications
- Add/Edit/Delete functionality
- Search and sort
- Pagination
- Bulk actions
- Navigation to Resume Analysis and Profile pages

### Resume Analysis (`resume-analysis.html`)
Resume upload and analysis page with:
- Resume upload (TXT/PDF)
- Profile card
- Experience section (paginated)
- Education section
- Certifications section
- Projects section
- Skills section (categorized)
- Smart Career Matching:
  - Target role fit analysis
  - Suggested roles
  - Suggested jobs (clickable)
  - Resume improvement insights

### Profile (`profile.html`)
Dedicated profile page with:
- Profile work summary (current employment)
- Profile card
- Experience
- Education
- Certifications
- Projects
- Skills
- Suggested roles
- Suggested jobs
- Resume improvements
- Career roadmap
- Remove profile button

## Known Limitations

- Groq API key must be set manually in LocalStorage for AI features
- PDF parsing uses pdf.js client-side (may have limitations with complex PDFs)
- DOC/DOCX support not yet implemented
- ML models are simple (Logistic Regression, simplified Random Forest)
- No backend - all data local to browser
- Clearing browser data will lose all applications and resume data

## QA & Debugging

### Fourth pass (May 2026) — fixes verified in code

- **Application persistence:** `init.js` no longer renders the table before `dashboardAuth.js` sets `APPLYSMART_APPLICATIONS_KEY` and hydrates from `applications_{userId}`. After login, `initializeApplications()` runs, then `renderTable()` so Current Jobs and the applications table match localStorage. Corrupted JSON falls back to an empty array instead of throwing.
- **Resume upload:** The drop zone relies on a full-size `<label for="resumeUploadInput">` with a visually hidden file input (`sr-only`). Programmatic `input.click()` on top of the label was removed (it broke the native picker on some browsers). Drag-and-drop uses `dragenter`/`dragover` with `preventDefault`, and `dragleave` only resets styles when the pointer truly leaves the zone. Status text uses `#resumeUploadStatus`. Re-upload clears the file input value in a `finally` block. Normalization cache clears when a new upload starts.
- **Parser / normalization:** Duplicate helper declarations in `dataNormalizer.js` were removed. `stripContactInfo` strips generic URLs. `cleanJobTitle` strips contact before headings. Standalone achievement lines without company or dates are dropped from experience. Exported `cleanResumeLabel()` is available for reuse.
- **Mobile layout:** Dashboard and profile headers use `min-w-0`, wrapping nav clusters, and constrained table cells with `break-words` on small viewports; the applications table scrolls horizontally only inside `#tableCard`. Resume analysis header matches the same pattern.

### Tested Flows

**Application Persistence:**
- Add a job → Refresh page → Job remains
- Add a hired/current job → Refresh page → Current Job Container shows it
- Edit job → Refresh page → Edited values remain
- Delete job → Refresh page → Deleted job does not return
- Per-user data isolation works correctly with auth

**Resume Upload:**
- Click upload zone opens file picker
- Selecting TXT file triggers parsing
- Drag and drop TXT file triggers parsing
- Drag over upload zone shows active style
- Unsupported files show friendly error message
- PDF parsing works with text-based PDFs
- Uploading same resume twice uses cached analysis
- Register as Profile works after upload

**Pagination:**
- Current Job Container shows exactly 3 jobs per page
- Previous button disabled on page 1
- Next button disabled on final page
- Pagination updates after adding/deleting jobs
- Pagination handles job count changes correctly

**Mobile Responsive:**
- No horizontal scrolling on mobile (375px, 390px, 430px, 768px)
- Header buttons wrap on small screens
- Search form stacks vertically on mobile
- Table uses controlled horizontal scroll
- Profile page responsive layout works

### localStorage Behavior

**Applications:**
- Stored per-user: `applications_{userId}` key
- Falls back to legacy `applications` key for backward compatibility
- Saved immediately on add/edit/delete operations
- Loaded after user authentication sets the per-user key; the dashboard re-renders only after this hydration step so the UI and storage never disagree
- Invalid or non-array JSON in storage is treated as an empty list (session data still updates in memory if `setItem` throws, for example quota exceeded)
- Different users cannot see each other's data

**Resume Data:**
- Cached by resume hash for fast re-upload
- Groq analysis cached to avoid repeated API calls
- LocalStorage keys prefixed with `APPLYSMART_` for namespacing
- Resume visual state can be cleared without deleting cache

### Resume Upload Behavior

**Supported Formats:**
- TXT files (text/plain)
- PDF files (application/pdf) - text-based PDFs work best
- DOC/DOCX shows "coming soon" message

**Upload Flow:**
1. User clicks the labeled upload area or drags a file onto `#resumeDropZone`
2. File is read (TXT via FileReader, PDF via pdf.js)
3. Resume text is parsed locally
4. Groq API called for structured analysis (if API key set)
5. Results cached by resume hash
6. UI renders all analysis sections
7. "Register as Profile" saves snapshot

**Error Handling:**
- Unsupported file types show friendly error
- PDF parsing errors show helpful message
- Groq unavailability falls back to local matching
- Network errors are caught and displayed

### Known Parser Limitations

**Contact Info Extraction:**
- Regex patterns for email, phone, location, LinkedIn
- May miss unusual formats
- Contact info is stripped from experience titles and descriptions

**Achievement Detection:**
- Uses keyword matching (led, managed, developed, etc.)
- May misclassify some bullets
- Achievement bullets filtered from project names

**Project Detection:**
- Uses keyword matching (project, system, platform, etc.)
- May miss non-standard project names
- Achievement bullets filtered out

**Executive Resumes:**
- Non-standard formatting may cause parsing issues
- Very long titles may be truncated
- Complex bullet hierarchies may be flattened

### Browser PDF Parsing Limitations

**pdf.js Client-Side:**
- Works best with text-based PDFs
- Scanned/image PDFs may not extract text
- Complex layouts may have extraction issues
- Large PDFs may be slow to process
- Some PDF encoding issues may occur

**Workarounds:**
- Export PDF as text/plain if possible
- Use TXT format for best results
- Ensure PDF is not password protected
- Avoid heavily formatted PDFs

### Mobile Responsive Notes

**Breakpoints:**
- Mobile: < 640px
- Tablet: 640px - 1024px
- Desktop: > 1024px

**Responsive Elements:**
- Header nav: stacks vertically on mobile
- Search form: stacks vertically on mobile
- Sort controls: wrap on mobile
- Pagination: wraps on mobile
- Current Job cards: grid adjusts columns
- Application table: horizontal scroll in container only

**Tested Widths:**
- 375px (iPhone SE)
- 390px (iPhone 12/13)
- 430px (iPhone 14 Pro Max)
- 768px (iPad Mini)

## Setup

1. Open `index.html` or `page/login.html` in a browser
2. Set Groq API key in browser console: `localStorage.setItem('GROQ_API_KEY', 'your-key')`
3. Upload resume on Resume Analysis page
4. Start tracking applications on Dashboard
5. Register profile for quick access
