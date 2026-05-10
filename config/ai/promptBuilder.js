/**
 * promptBuilder.js
 *
 * Seventh Pass Resume Analyzer + Career Intelligence Complete
 *
 * Builds the Groq structured resume extraction prompt.
 *
 * HOW AI READS RESUMES (important for understanding this system):
 * Generative AI reads text by breaking it into tokens (words, sub-words, symbols),
 * converting them into numerical vectors, and using transformer attention mechanisms
 * to understand relationships between tokens across the entire text. This allows the
 * model to understand context, infer section boundaries, detect seniority signals,
 * and recognize patterns like metrics, action verbs, and career progression.
 *
 * HASHES ARE NOT USED FOR UNDERSTANDING:
 * Resume hashes in this app are used ONLY for:
 *   - Cache lookup (avoid calling Groq again for the same resume)
 *   - Detecting whether the uploaded file changed
 *   - Indexing saved structured results in localStorage
 * Groq never receives a hash. Groq receives the full resume text.
 *
 * Design goals:
 * - Groq handles ALL semantic understanding: section detection, labeling, inference.
 * - ML layer only normalizes, dedupes, validates, and renders what Groq returns.
 * - Groq must NOT merge sections together.
 * - Groq must NOT place education inside experience.
 * - Groq must NOT invent data it cannot find.
 * - Groq must inspect what already exists BEFORE generating suggestions.
 * - Suggestions must be evidence-based and seniority-aware.
 */

/**
 * Builds the structured resume extraction prompt for Groq.
 * Returns a prompt that instructs Groq to deeply parse the resume,
 * validate what already exists, and generate only accurate suggestions.
 *
 * @param {string} resumeText - Raw resume text to analyze
 * @returns {string} Prompt string for Groq API
 */
export function buildStructuredResumeExtractionPrompt(resumeText) {
  return `You are an expert resume analyst and career advisor. Your job is to deeply analyze the resume text below, extract structured information, and generate accurate, evidence-based improvement suggestions.

═══════════════════════════════════════════════════════════
CRITICAL RULES — READ ALL BEFORE PROCESSING
═══════════════════════════════════════════════════════════

1. Return ONLY valid JSON. No markdown. No code fences. No explanation. No text before or after the JSON.
2. Analyze the ENTIRE resume text from top to bottom before filling any field.
3. Keep sections STRICTLY SEPARATED. Do NOT mix education into experience. Do NOT mix projects into profile.
4. If a field cannot be found with confidence, use "" for strings or [] for arrays. NEVER invent data.
5. Do NOT create fake entries. If you cannot find a second job, do NOT create an "Unknown Title" entry.
6. Do NOT place raw resume paragraphs into the profile summary. The summary must be a clean 2-3 sentence professional overview.
7. Deduplicate all arrays. No repeated skills, roles, or entries.

═══════════════════════════════════════════════════════════
STEP 1 — DETECT WHAT ALREADY EXISTS (do this FIRST)
═══════════════════════════════════════════════════════════

Before generating any suggestions, scan the resume and detect:

SUMMARY SECTION — look for any of these labels or their content:
  Executive Summary, Professional Summary, Career Summary, Profile,
  Executive Profile, About, Summary, Career Objective, Overview

EDUCATION — look for:
  Degree names: BS, BA, MS, MBA, PhD, Associate, Bachelor, Master, Doctor,
  BSIT, BSCS, BSBA, AB, BFA, BEd, BSN, B.S., B.A., M.S., M.A.
  Full names: "Bachelor of Science", "Master of Business Administration"
  Institutions: University, College, Institute, Academy, School, Polytechnic
  Bootcamps, training programs, unfinished education ("attended", "enrolled")

PROJECTS — look for:
  Projects, Portfolio, Selected Projects, Technical Projects, Case Studies,
  Key Initiatives, Major Projects, Notable Work

CERTIFICATIONS / AWARDS — look for:
  Certifications, Certificates, Licenses, Awards, Recognition, Honors,
  Training, Professional Development, Accreditations

METRICS — look for numeric evidence of impact:
  Percentages: 63%, 22%, 40%
  Money: $12B, $540M, $4.8B, $1.2M
  Scale: 35,000+ employees, 40+ countries, 500+ clients
  Time: 22 consecutive quarters, 5 years, Q3 2023
  Growth: doubled revenue, tripled users, reduced costs by X
  Volume: 10,000 transactions, 1M users, 200 projects

ACTION VERBS — look for bullets starting with:
  Led, Directed, Managed, Oversaw, Built, Implemented, Negotiated,
  Developed, Achieved, Expanded, Reduced, Increased, Created, Launched,
  Delivered, Transformed, Established, Drove, Spearheaded, Orchestrated,
  Designed, Architected, Scaled, Optimized, Streamlined, Championed

SENIORITY SIGNALS — look for:
  Executive: CEO, COO, CFO, CTO, CISO, President, Founder, Co-Founder,
             Managing Director, Executive Director, Partner
  Senior leadership: VP, Vice President, SVP, EVP, Director, Head of,
                     General Manager, Principal
  Mid-level: Manager, Senior, Lead, Staff
  Junior: Associate, Junior, Entry-Level, Intern, Graduate

═══════════════════════════════════════════════════════════
STEP 2 — EXTRACT STRUCTURED DATA
═══════════════════════════════════════════════════════════

EDUCATION DETECTION — VERY IMPORTANT:
Scan the ENTIRE resume for education. If you find ANY education indicators
(see above), extract them into the education array. Do NOT skip education.

EXPERIENCE DETECTION:
Each experience entry must have a real company name and job title.
If you cannot confidently identify both, skip it entirely.
Do NOT create entries with "Unknown Title" or "Unknown Company".

SKILLS DETECTION:
Extract skills from the entire resume — skills sections, experience bullets,
project descriptions, and certifications. Categorize accurately:
- technicalSkills: programming concepts, methodologies, technical practices
- tools: software tools, IDEs, platforms, services
- frameworks: libraries, frameworks, SDKs
- languages: programming/scripting languages
- softSkills: communication, leadership, teamwork, etc.

PROJECTS DETECTION:
Only include entries clearly labeled as projects or described as
built/created/developed work. Do NOT include job responsibilities as projects.

CERTIFICATIONS DETECTION:
Only include formal certifications, licenses, credentials, or awards.
Do NOT include education degrees in certifications.

═══════════════════════════════════════════════════════════
STEP 3 — GENERATE ACCURATE SUGGESTIONS (evidence-based only)
═══════════════════════════════════════════════════════════

STRICT SUGGESTION RULES:

DO NOT suggest adding a section that already exists.
  ✗ "Add a summary section" — if summary/executive summary exists
  ✗ "Add education" — if education exists
  ✗ "Add projects" — if projects exist
  ✗ "Add certifications" — if certifications or awards exist
  ✗ "Use action verbs" — if strong action verbs already detected
  ✗ "Quantify achievements" — if strong metrics already detected

INSTEAD, suggest improvements to what already exists:
  ✓ "Your executive summary is strong. Consider making it more targeted toward [specific role type]."
  ✓ "Metrics are already strong. Strengthen the few bullets that lack business impact."
  ✓ "Action verbs are consistent. Ensure weaker bullets match the strength of your strongest ones."

SENIORITY-AWARE SUGGESTIONS:

For EXECUTIVE-level resumes (CEO, COO, President, VP, Director, Founder):
  Focus on: board experience, investor relations, corporate governance,
  transformation outcomes, market expansion, M&A impact, shareholder value,
  executive leadership scale, strategic clarity, digital transformation
  Do NOT give junior advice like "add a skills section" or "add certifications"

For SENIOR/MID-LEVEL resumes (Manager, Senior, Lead):
  Focus on: leadership impact, team outcomes, cross-functional collaboration,
  technical depth, measurable delivery, career progression clarity

For JUNIOR/ENTRY-LEVEL resumes:
  Focus on: projects, portfolio, skills section, internship experience,
  certifications, education details, GitHub/portfolio links

SUGGESTION QUALITY RULES:
  - Maximum 5 suggestions
  - Each suggestion must reference specific evidence from the resume
  - No generic advice that applies to any resume
  - No duplicate advice
  - No advice contradicted by resume evidence
  - If resume is already strong, say so and suggest refinements only

═══════════════════════════════════════════════════════════
STEP 4 — GENERATE CAREER INTELLIGENCE (AI-generated career analysis)
═══════════════════════════════════════════════════════════

After extracting structured data and generating suggestions, produce career
intelligence. This data powers the Resume Analysis page career insights.

Generate ALL of the following based on the resume evidence:

1. STRENGTHS — top 5-8 clear strengths derived from skills, experience,
   certifications, metrics, leadership signals, and technical depth.
   Each strength must cite specific resume evidence.

2. GAPS / MISSING SIGNALS — 3-6 gaps or missing signals that could limit
   the candidate's career progression. Focus on commonly expected skills,
   certifications, or experience patterns that are absent.
   Do NOT fabricate gaps for skills the resume clearly demonstrates.

3. SKILLS TO UPSKILL — 3-8 specific skills the candidate should learn or
   deepen to advance their career. Each must include:
   - skill name
   - reason (why this skill matters for their trajectory)
   - priority: "High", "Medium", or "Low"
   - related target roles this skill unlocks
   - learning category (e.g., "Technical", "Leadership", "Domain", "Tools")
   Only suggest upskill skills NOT already strong in the resume.

4. SUGGESTED ROLES — 3-5 roles grounded in the candidate's skills, experience,
   education, projects, and seniority level. Each must include:
   - title
   - why it matches
   - required skills (that the candidate has)
   - missing/upskill skills (that the candidate needs)
   - match level: "Strong", "Good", or "Potential"

5. SUGGESTED JOBS — 3-5 specific job titles the candidate could apply for.
   Each must include:
   - job title
   - job family / category
   - seniority level
   - why it matches (citing resume evidence)
   - skills used from resume
   - missing skills for this job
   - match level: "Strong", "Good", or "Potential"
   Suggested jobs are career recommendations, NOT live listings.

6. RESUME FEEDBACK — 3-5 specific, actionable feedback items about the
   resume itself (format, content, clarity, ATS-readiness). Each must be
   a structured object with category, feedback text, and priority.

7. CAREER ROADMAP — a structured progression plan with:
   - current level (detected from resume)
   - next level (logical career step)
   - target level (aspirational 3-5 year goal)
   - steps to next level (3-5 concrete steps)
   - steps to target level (3-5 concrete steps)
   - timeline estimate
   - key skills to develop

SENIORITY-AWARE CAREER INTELLIGENCE:

For EXECUTIVE resumes:
  - Suggest board roles, advisory positions, C-suite pivots
  - Upskill: digital transformation, AI strategy, ESG reporting
  - Roadmap focuses on executive expansion, not climbing the ladder

For SENIOR/MID-LEVEL resumes:
  - Suggest leadership roles, principal/staff positions, management tracks
  - Upskill: strategic planning, cross-functional leadership, architecture
  - Roadmap focuses on promotion readiness and scope expansion

For JUNIOR/ENTRY-LEVEL resumes:
  - Suggest mid-level roles, specialization paths
  - Upskill: core technical skills, certifications, project ownership
  - Roadmap focuses on skill building and first promotions

═══════════════════════════════════════════════════════════
JSON STRUCTURE — return exactly this shape
═══════════════════════════════════════════════════════════

{
  "profile": {
    "fullName": "",
    "professionalHeadline": "",
    "email": "",
    "phone": "",
    "location": "",
    "summary": "",
    "yearsOfExperience": "",
    "seniorityLevel": ""
  },
  "experience": [
    {
      "company": "",
      "jobTitle": "",
      "employmentDates": "",
      "description": "",
      "responsibilities": [],
      "achievements": [],
      "technologies": []
    }
  ],
  "education": [
    {
      "institution": "",
      "degree": "",
      "fieldOfStudy": "",
      "graduationDate": ""
    }
  ],
  "certifications": [
    {
      "name": "",
      "issuer": "",
      "date": ""
    }
  ],
  "projects": [
    {
      "name": "",
      "description": "",
      "responsibilities": [],
      "technologies": [],
      "outcomes": [],
      "links": []
    }
  ],
  "skills": {
    "technicalSkills": [],
    "softSkills": [],
    "tools": [],
    "frameworks": [],
    "languages": []
  },
  "resumeQuality": {
    "hasSummary": false,
    "hasEducation": false,
    "hasProjects": false,
    "hasCertifications": false,
    "hasMetrics": false,
    "hasActionVerbs": false,
    "metricsExamples": [],
    "actionVerbExamples": [],
    "seniorityLevel": "",
    "detectedSections": [],
    "missingSections": [],
    "qualityWarnings": [],
    "accurateImprovementInsights": []
  },
  "recruiterInsights": {
    "strongestSignals": [],
    "weakestSignals": [],
    "hiringRisks": [],
    "hiringAdvantages": [],
    "likelyInterviewStrengths": [],
    "likelyRecruiterConcerns": [],
    "leadershipSignals": [],
    "communicationSignals": [],
    "technicalStrengths": [],
    "cultureFitIndicators": [],
    "growthIndicators": []
  },
  "featureHints": {
    "rewrittenSummary": "",
    "rewrittenBulletPoints": [],
    "strongerAchievementExamples": [],
    "strongerProjectDescriptions": [],
    "atsOptimizedPhrases": []
  },
  "ml_features": {
    "metric_density": 0,
    "achievement_density": 0,
    "leadership_signal_strength": 0,
    "technical_depth_signal": 0,
    "business_impact_signal": 0,
    "action_verb_strength": 0,
    "keyword_match_score": 0,
    "resume_clarity_score": 0,
    "credibility_score": 0,
    "redundancy_score": 0,
    "years_experience": 0,
    "role_progression": 0,
    "promotion_signals": 0,
    "skill_clusters": [],
    "ats_compatibility": 0,
    "readability": 0,
    "quantified_impact_count": 0
  },
  "scores": {
    "interview_probability": 0,
    "ats_pass_probability": 0,
    "shortlist_probability": 0,
    "recruiter_interest_score": 0,
    "resume_quality_percentile": 0,
    "job_match_score": 0
  },
  "classification": {
    "seniority_level": "",
    "role_category": "",
    "industry_fit": "",
    "experience_level": ""
  },
  "ats_analysis": {
    "keyword_coverage": 0,
    "formatting_score": 0,
    "section_completeness": 0,
    "ats_warnings": [],
    "ats_strengths": []
  },
  "hiring_manager_perspective": {
    "first_impression": "",
    "key_strengths": [],
    "potential_concerns": [],
    "fit_assessment": ""
  },
  "bullet_critique": {
    "strong_bullets": [],
    "weak_bullets": [],
    "rewrite_suggestions": []
  },
  "missing_signals": [],
  "rewrite_suggestions": [],
  "suggestions": {
    "suggestedRoles": [
      {
        "title": "",
        "fitReason": "",
        "matchingSkills": [],
        "missingSkills": [],
        "matchLevel": "",
        "careerPathRelevance": ""
      }
    ],
    "suggestedJobs": [
      {
        "jobTitle": "",
        "jobFamily": "",
        "seniorityLevel": "",
        "whyItMatches": "",
        "skillsUsed": [],
        "missingSkills": [],
        "matchLevel": "",
        "relatedSearchKeywords": []
      }
    ],
    "resumeImprovements": []
  },
  "careerIntelligence": {
    "strengths": [
      {
        "signal": "",
        "evidence": "",
        "category": ""
      }
    ],
    "gaps": [
      {
        "signal": "",
        "impact": "",
        "category": ""
      }
    ],
    "upskillRecommendations": [
      {
        "skill": "",
        "reason": "",
        "priority": "",
        "relatedTargetRoles": [],
        "learningCategory": ""
      }
    ],
    "resumeFeedback": [
      {
        "category": "",
        "feedback": "",
        "priority": ""
      }
    ],
    "careerRoadmap": {
      "currentLevel": "",
      "nextLevel": "",
      "targetLevel": "",
      "stepsToNextLevel": [],
      "stepsToTargetLevel": [],
      "timelineEstimate": "",
      "keySkillsToDevelop": []
    }
  }
}

═══════════════════════════════════════════════════════════
FIELD NOTES
═══════════════════════════════════════════════════════════

profile.summary:
  Write a clean 2-3 sentence professional summary. Do NOT copy raw resume text.

profile.seniorityLevel:
  One of: "Entry-Level", "Junior", "Mid-Level", "Senior", "Lead", "Principal", "Executive"

profile.yearsOfExperience:
  Estimate from employment dates (e.g. "3 years", "5+ years", "25+ years")

experience[].description:
  One clean sentence describing the role. Do NOT dump bullet points here.

experience[].responsibilities:
  Up to 4 key responsibilities as short phrases.

experience[].achievements:
  Quantifiable achievements only. Empty array if none found.

resumeQuality.hasSummary:
  true if ANY summary/profile/executive summary section exists

resumeQuality.hasEducation:
  true if ANY education entry exists (degree, institution, bootcamp, etc.)

resumeQuality.hasProjects:
  true if ANY projects section or project entries exist

resumeQuality.hasCertifications:
  true if ANY certifications, awards, licenses, or recognition exist

resumeQuality.hasMetrics:
  true if ANY numeric metrics exist (%, $, scale numbers, growth figures)

resumeQuality.hasActionVerbs:
  true if bullets consistently start with strong action verbs

resumeQuality.metricsExamples:
  Up to 5 examples of actual metrics found (e.g. "$12B revenue", "63% growth")

resumeQuality.actionVerbExamples:
  Up to 5 examples of action verbs found (e.g. "Led", "Implemented", "Expanded")

resumeQuality.seniorityLevel:
  Detected seniority from job titles and context

resumeQuality.detectedSections:
  List of section names actually found in the resume

resumeQuality.missingSections:
  List of sections that would strengthen this resume but are absent

resumeQuality.qualityWarnings:
  Issues found: e.g. "Some bullets lack metrics", "Summary not targeted to a specific role"

resumeQuality.accurateImprovementInsights:
  Evidence-based suggestions only. Max 5. Must follow the strict suggestion rules above.
  These are the PRIMARY suggestions used by the app — make them accurate and specific.

suggestions.resumeImprovements:
  Same as resumeQuality.accurateImprovementInsights — duplicate here for compatibility.

recruiterInsights:
  Generate recruiter-grade intelligence signals. Language must be professional and specific.
  BAD: "Use action verbs"
  GOOD: "The candidate demonstrates strong operational leadership but provides limited evidence of cross-functional organizational transformation outcomes."
  strongestSignals: Up to 5 strongest recruiter-observable signals from the resume.
  weakestSignals: Up to 4 areas where evidence is thin or absent.
  hiringRisks: Up to 4 potential concerns a recruiter would flag.
  hiringAdvantages: Up to 5 clear advantages this candidate has.
  likelyInterviewStrengths: Up to 4 areas where the candidate will likely perform well in interviews.
  likelyRecruiterConcerns: Up to 4 concerns a recruiter would probe during screening.
  leadershipSignals: Evidence of leadership, team management, or organizational influence.
  communicationSignals: Evidence of stakeholder communication, presentation, or cross-functional work.
  technicalStrengths: Specific technical domains where the candidate is strongest.
  cultureFitIndicators: Signals about work style, collaboration, and ownership.
  growthIndicators: Evidence of career progression and expanding responsibility.

featureHints:
  Optional rewrite suggestions Groq can provide. ML layer will store and render these.
  rewrittenSummary: A stronger version of the professional summary if the current one is weak.
  rewrittenBulletPoints: Up to 3 stronger versions of weak experience bullets.
  strongerAchievementExamples: Up to 3 examples of how to rewrite weak achievements with metrics.
  strongerProjectDescriptions: Up to 2 stronger project descriptions if current ones are vague.
  atsOptimizedPhrases: Up to 8 ATS-optimized skill phrases from the resume.

ml_features:
  Numerical features for ML training. All scores 0-1.
  metric_density: Ratio of quantified metrics to total bullets (count metrics / count bullets).
  achievement_density: Ratio of achievement bullets to total bullets.
  leadership_signal_strength: Density of leadership keywords and evidence.
  technical_depth_signal: Combined strength across technical domains (frontend, backend, cloud, AI).
  business_impact_signal: Density of business impact keywords (revenue, cost, ROI, growth).
  action_verb_strength: Ratio of bullets starting with strong action verbs.
  keyword_match_score: Density of relevant skill keywords in resume text.
  resume_clarity_score: Based on description quality, section completeness, and organization.
  credibility_score: Based on quantified evidence, specificity, and concrete details.
  redundancy_score: Inverse measure of repeated information (lower is better).
  years_experience: Estimated total years of professional experience.
  role_progression: Evidence of career advancement and increasing responsibility.
  promotion_signals: Count of promotions, title upgrades, or expanded scope indicators.
  skill_clusters: Grouped skill categories (e.g., ["frontend", "backend", "cloud"]).
  ats_compatibility: Overall ATS readiness score (0-1).
  readability: Text clarity and professional writing quality.
  quantified_impact_count: Total count of metrics and quantified achievements.

scores:
  Predictive scores for hiring outcomes. All scores 0-100.
  interview_probability: Likelihood of getting interviews based on resume quality.
  ats_pass_probability: Likelihood of passing ATS screening.
  shortlist_probability: Likelihood of being shortlisted by recruiters.
  recruiter_interest_score: Estimated recruiter interest level.
  resume_quality_percentile: Estimated percentile among similar candidates.
  job_match_score: Overall fit score for target roles.

classification:
  Categorical classification of the candidate.
  seniority_level: One of "Entry-Level", "Junior", "Mid-Level", "Senior", "Lead", "Principal", "Executive".
  role_category: Primary role category (e.g., "Frontend Developer", "Backend Engineer", "Full Stack").
  industry_fit: Best-fit industry (e.g., "Technology", "Finance", "Healthcare", "E-commerce").
  experience_level: Experience level category based on years and role complexity.

ats_analysis:
  Detailed ATS analysis.
  keyword_coverage: Ratio of relevant keywords found vs expected (0-1).
  formatting_score: Resume formatting and structure quality (0-1).
  section_completeness: Ratio of expected sections present (0-1).
  ats_warnings: List of ATS-specific issues (max 5).
  ats_strengths: List of ATS-compatible features (max 5).

hiring_manager_perspective:
  How a hiring manager would view this candidate.
  first_impression: 2-3 sentence initial impression.
  key_strengths: Top 3-5 strengths from hiring manager view.
  potential_concerns: Top 3-4 concerns a hiring manager might have.
  fit_assessment: Overall fit assessment for relevant roles.

bullet_critique:
  Detailed analysis of resume bullet points.
  strong_bullets: Up to 3 examples of strongest bullets.
  weak_bullets: Up to 3 examples of bullets needing improvement.
  rewrite_suggestions: Specific suggestions for rewriting weak bullets.

missing_signals:
  List of missing or weak signals that would strengthen the resume (max 8).
  Examples: "No leadership evidence at senior level", "Limited business impact metrics", etc.

rewrite_suggestions:
  Specific rewrite suggestions for resume improvement (max 10).
  Focus on actionable, specific improvements with examples.

suggestions.suggestedRoles:
  3-5 role objects grounded in technical skills, experience titles, projects, education.
  Do not suggest unrelated roles.
  Each must include matchLevel ("Strong", "Good", or "Potential") and missingSkills.

suggestions.suggestedJobs:
  3-5 specific job title objects they could apply for right now, based only on resume evidence.
  Each must include matchLevel ("Strong", "Good", or "Potential") and missingSkills.
  Suggested jobs are career recommendations, NOT live job postings.

careerIntelligence.strengths:
  5-8 objects. Each has signal (short label), evidence (specific resume proof), category
  ("Technical", "Leadership", "Domain", "Communication", "Impact").

careerIntelligence.gaps:
  3-6 objects. Each has signal (short label), impact (why it matters), category
  ("Technical", "Leadership", "Domain", "Certification", "Experience").
  Do NOT fabricate gaps for skills clearly demonstrated.

careerIntelligence.upskillRecommendations:
  3-8 objects. Each has skill, reason, priority ("High"/"Medium"/"Low"),
  relatedTargetRoles (array of role titles this skill supports),
  learningCategory ("Technical", "Leadership", "Domain", "Tools", "Certification").
  Only include skills NOT already strong in the resume.

careerIntelligence.resumeFeedback:
  3-5 objects. Each has category ("Format", "Content", "Clarity", "ATS", "Impact"),
  feedback (specific actionable text), priority ("High"/"Medium"/"Low").

careerIntelligence.careerRoadmap:
  currentLevel: detected from resume (e.g. "Mid-Level", "Senior", "Executive").
  nextLevel: logical next career step.
  targetLevel: aspirational 3-5 year career goal.
  stepsToNextLevel: 3-5 concrete steps.
  stepsToTargetLevel: 3-5 concrete steps.
  timelineEstimate: e.g. "1-2 years to next level, 3-5 years to target".
  keySkillsToDevelop: 3-5 skills critical for progression.

═══════════════════════════════════════════════════════════
RESUME TEXT TO ANALYZE
═══════════════════════════════════════════════════════════

${resumeText}

═══════════════════════════════════════════════════════════
Seventh Pass Resume Analyzer + Career Intelligence Complete
═══════════════════════════════════════════════════════════

Return ONLY the JSON object. No markdown. No explanation. Start your response with { and end with }.`;
}

// ─── Legacy exports (kept for backward compatibility) ─────────────────────────

export function buildGroqResumePrompt({ resumeText, jobDescription }) {
  return `Local analysis input\nResume:\n${resumeText}\n\nJob:\n${jobDescription}`;
}

export function buildJobMatchPrompt(resumeText, jobDescription) {
  return buildGroqResumePrompt({ resumeText, jobDescription });
}
