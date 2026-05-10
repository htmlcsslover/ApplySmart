/**
 * promptBuilder.js
 *
 * Builds the Groq structured resume extraction prompt.
 *
 * Design goals:
 * - Groq handles ALL understanding: section detection, labeling, inference.
 * - ML layer only normalizes, dedupes, and renders what Groq returns.
 * - Groq must NOT merge sections together.
 * - Groq must NOT place education inside experience.
 * - Groq must NOT invent data it cannot find.
 * - If a section is uncertain → return empty array, NOT fake objects.
 */

/**
 * Builds the structured resume extraction prompt for Groq.
 * Returns a prompt that instructs Groq to deeply parse the resume
 * and return strict JSON only — no markdown, no explanation.
 *
 * @param {string} resumeText - Raw resume text to analyze
 * @returns {string} Prompt string for Groq API
 */
export function buildStructuredResumeExtractionPrompt(resumeText) {
  return `You are an expert resume parser. Your job is to deeply analyze the resume text below and extract structured information into the exact JSON format specified.

CRITICAL RULES — READ CAREFULLY:
1. Return ONLY valid JSON. No markdown. No code fences. No explanation. No text before or after the JSON.
2. Analyze the ENTIRE resume text from top to bottom before filling any field.
3. Keep sections STRICTLY SEPARATED. Do NOT mix education into experience. Do NOT mix projects into profile. Do NOT mix certifications into education.
4. If a field cannot be found with confidence, use "" for strings or [] for arrays. NEVER invent data.
5. Do NOT create fake entries. If you cannot find a second job, do NOT create an "Unknown Title" entry.
6. Do NOT place raw resume paragraphs into the profile summary. The summary must be a clean 2-3 sentence professional overview.
7. Deduplicate all arrays. No repeated skills, roles, or entries.

EDUCATION DETECTION — VERY IMPORTANT:
Scan the ENTIRE resume for education. Education indicators include:
- Degree names: BS, BA, MS, MBA, PhD, Associate, Bachelor, Master, Doctor, BSIT, BSCS, BSBA, AB, BFA, BEd, BSN
- Full degree names: "Bachelor of Science", "Bachelor of Arts", "Associate Degree", "Master of Science"
- Field indicators: "in Information Technology", "in Computer Science", "in Business Administration"
- Institution indicators: University, College, Institute, Academy, School, Polytechnic, Community College
- Bootcamp or training program names
- Unfinished education: "attended", "studied", "enrolled", "incomplete"
- Graduation indicators: "graduated", "class of", year numbers near institution names
- Certificate programs from educational institutions
If you find ANY of these, extract them into the education array. Do NOT skip education.

EXPERIENCE DETECTION:
Each experience entry must have a real company name and job title.
If you cannot confidently identify both a company AND a job title for an entry, skip it entirely.
Do NOT create entries with "Unknown Title" or "Unknown Company".
Employment dates should be extracted as written (e.g. "Jan 2022 – Mar 2024" or "2020 – Present").

SKILLS DETECTION:
Extract skills from the entire resume — skills sections, experience bullets, project descriptions, and certifications.
Categorize them accurately:
- technicalSkills: programming concepts, methodologies, technical practices
- tools: software tools, IDEs, platforms, services
- frameworks: libraries, frameworks, SDKs
- languages: programming/scripting languages
- softSkills: communication, leadership, teamwork, etc.

PROJECTS DETECTION:
Only include entries that are clearly labeled as projects or described as built/created/developed work.
Do NOT include job responsibilities as projects.

CERTIFICATIONS DETECTION:
Only include formal certifications, licenses, or credentials.
Do NOT include education degrees in certifications.

JSON STRUCTURE — return exactly this shape:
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
      "technologies": []
    }
  ],
  "skills": {
    "technicalSkills": [],
    "softSkills": [],
    "tools": [],
    "frameworks": [],
    "languages": []
  },
  "suggestions": {
    "suggestedRoles": [],
    "suggestedJobs": [],
    "resumeImprovements": []
  }
}

FIELD NOTES:
- profile.summary: Write a clean 2-3 sentence professional summary based on the resume. Do NOT copy raw resume text.
- profile.seniorityLevel: One of "Entry-Level", "Junior", "Mid-Level", "Senior", "Lead", "Principal", "Executive"
- profile.yearsOfExperience: Estimate from employment dates (e.g. "3 years", "5+ years")
- experience[].description: One clean sentence describing the role. Do NOT dump bullet points here.
- experience[].responsibilities: Up to 4 key responsibilities as short phrases
- experience[].achievements: Quantifiable achievements only. Empty array if none found.
- experience[].technologies: Technologies mentioned in this specific role
- education[].degree: Full degree name if available, abbreviation if that is all that is written
- education[].fieldOfStudy: The major or program (e.g. "Information Technology", "Computer Science")
- suggestions.suggestedRoles: 3-5 role titles this candidate is suited for based on their background
- suggestions.suggestedJobs: 3-5 specific job titles they could apply for right now
- suggestions.resumeImprovements: 3-5 specific, actionable improvement suggestions

RESUME TEXT TO ANALYZE:
---
${resumeText}
---

Return ONLY the JSON object. No markdown. No explanation. Start your response with { and end with }.`;
}

// ─── Legacy exports (kept for backward compatibility) ─────────────────────────

export function buildGroqResumePrompt({ resumeText, jobDescription }) {
  return `Local analysis input\nResume:\n${resumeText}\n\nJob:\n${jobDescription}`;
}

export function buildJobMatchPrompt(resumeText, jobDescription) {
  return buildGroqResumePrompt({ resumeText, jobDescription });
}
