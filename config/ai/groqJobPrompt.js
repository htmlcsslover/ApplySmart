/**
 * Builds the Groq prompt for generating job title suggestions from a structured resume.
 *
 * IMPORTANT CONSTRAINTS:
 * - GitHub Pages has no backend, so Groq cannot browse live job boards.
 * - Groq must generate realistic job title suggestions based ONLY on the
 *   structured resume data provided.
 * - Do NOT invent fake companies or fake job listings.
 * - Return strict JSON only — no markdown, no explanation.
 */

/**
 * Builds a prompt that asks Groq to suggest job titles based on resume skills.
 * @param {object} structuredResume - Structured resume data from Groq analysis
 * @returns {string} Prompt string for Groq API
 */
export function buildGroqSuggestedJobsPrompt(structuredResume) {
  const profile = structuredResume?.profile || {};
  const skills = structuredResume?.skills || {};
  const careerSignals = structuredResume?.careerSignals || {};
  const experience = structuredResume?.experience || [];

  const allSkills = collectAllSkills(skills);
  const headline = profile.professionalHeadline || "";
  const seniority = profile.seniorityLevel || careerSignals.experienceLevel || "";
  const candidateFit = (careerSignals.candidateFitForRoles || []).join(", ");
  const domainExpertise = (structuredResume?.keywords?.domainExpertise || []).join(", ");
  const recentTitles = experience
    .slice(0, 3)
    .map((e) => e.jobTitle || "")
    .filter(Boolean)
    .join(", ");

  return `You are a career advisor. Based on the structured resume data below, suggest realistic job titles this candidate could apply for.

IMPORTANT RULES:
- Suggest job titles ONLY based on the candidate's actual skills and experience.
- Do NOT invent fake companies or fake job listings.
- Do NOT include company names anywhere in the response.
- Return ONLY strict JSON. No markdown. No explanation outside the JSON.
- Deduplicate job titles.
- Limit to 6 suggestions maximum.

Return this exact JSON shape:
{
  "suggestedJobsBasedOnSkills": [
    {
      "jobTitle": "",
      "jobFamily": "",
      "seniorityLevel": "",
      "whyItMatches": "",
      "skillsUsed": [],
      "relatedSearchKeywords": []
    }
  ]
}

Candidate profile:
- Professional headline: ${headline || "Not provided"}
- Seniority level: ${seniority || "Not specified"}
- Recent job titles: ${recentTitles || "Not provided"}
- Candidate fit signals: ${candidateFit || "Not provided"}
- Domain expertise: ${domainExpertise || "Not provided"}

Skills detected:
${formatSkillsForPrompt(skills, allSkills)}

Return ONLY the JSON object.`;
}

/**
 * Collects all skills from the structured resume skills object into a flat array.
 * @param {object} skillsObj - Skills object from structured resume
 * @returns {string[]} Flat array of all skill strings
 */
function collectAllSkills(skillsObj) {
  const all = [];
  const categories = [
    "coreCompetencies",
    "technicalSkills",
    "toolsFrameworks",
    "programmingLanguages",
    "designSkills",
    "developmentSkills",
    "agileWorkflowExperience",
    "cloudInfrastructureKnowledge",
    "accessibilityKnowledge",
    "softSkills",
  ];
  for (const cat of categories) {
    if (Array.isArray(skillsObj[cat])) {
      all.push(...skillsObj[cat]);
    }
  }
  return [...new Set(all.filter(Boolean))];
}

/**
 * Formats skills object into a readable prompt section.
 * @param {object} skillsObj - Skills object from structured resume
 * @param {string[]} allSkills - Flat list of all skills
 * @returns {string} Formatted skills text
 */
function formatSkillsForPrompt(skillsObj, allSkills) {
  if (allSkills.length === 0) return "No skills detected.";

  const lines = [];

  if (Array.isArray(skillsObj.technicalSkills) && skillsObj.technicalSkills.length) {
    lines.push(`Technical: ${skillsObj.technicalSkills.join(", ")}`);
  }
  if (Array.isArray(skillsObj.programmingLanguages) && skillsObj.programmingLanguages.length) {
    lines.push(`Languages: ${skillsObj.programmingLanguages.join(", ")}`);
  }
  if (Array.isArray(skillsObj.toolsFrameworks) && skillsObj.toolsFrameworks.length) {
    lines.push(`Tools/Frameworks: ${skillsObj.toolsFrameworks.join(", ")}`);
  }
  if (Array.isArray(skillsObj.designSkills) && skillsObj.designSkills.length) {
    lines.push(`Design: ${skillsObj.designSkills.join(", ")}`);
  }
  if (Array.isArray(skillsObj.coreCompetencies) && skillsObj.coreCompetencies.length) {
    lines.push(`Core competencies: ${skillsObj.coreCompetencies.join(", ")}`);
  }

  if (lines.length === 0) {
    lines.push(`All skills: ${allSkills.join(", ")}`);
  }

  return lines.join("\n");
}

// ─── Legacy prompt builder (kept for backward compatibility) ─────────────────

export function buildGroqJobMatchPrompt(resumeAnalysis) {
  return `
You generate practical job match suggestions and resume improvement notes from a structured resume analysis.

Return strict JSON only. Do not include markdown or explanation.
Limit each job list to 5 suggestions. Use only free text, no markdown.

JSON shape:
{
  "targetRoleJobs": [],
  "skillBasedJobs": [],
  "jobs": [],
  "resumeImprovements": [],
  "missingKeywords": [],
  "metricSuggestions": []
}

Resume skills:
${(resumeAnalysis.skills || []).join(", ")}

Resume keywords:
${(resumeAnalysis.keywords || []).join(", ")}

Target roles:
${(resumeAnalysis.targetRoles || []).join(", ") || "No target roles provided"}

Experience:
${formatLegacyExperience(resumeAnalysis.experiences)}
`.trim();
}

function formatLegacyExperience(experiences = []) {
  if (!experiences.length) return "None detected";
  return experiences
    .map((e) => {
      if (typeof e === "string") return e;
      return [e.company, e.description, e.dates].filter(Boolean).join(" | ");
    })
    .join("\n");
}
