/**
 * aiJobService.js
 *
 * Handles local job title suggestion generation.
 * - Uses resume hash to avoid duplicate Groq calls.
 * - Caches results in APPLYSMART_SUGGESTED_JOBS.
 * - Does not call Groq for UI-only job recommendations.
 */

import {
  saveSuggestedJobs,
  getSuggestedJobs,
  hasSuggestedJobsForHash,
} from "../jobs/jobStorage.js";
import { createResumeHash } from "../resume/resumeStorage.js";
import { dedupeObjectsByKey } from "../ml/textProcessor.js";
import { roleRules } from "../ml/roleRules.js";
import { getDisplaySkills } from "../ml/skillExtractor.js";

/**
 * Generates job title suggestions for the given structured resume.
 * Uses cache when the resume hash matches; otherwise generates with local ML.
 *
 * @param {object} structuredResume - Structured resume data from Groq analysis
 * @param {string} resumeText       - Raw resume text (used for hashing)
 * @returns {Promise<{ source: string, jobs: Array, message: string }>}
 */
export async function generateSuggestedJobs(structuredResume, resumeText) {
  if (!structuredResume) {
    return {
      source: "MissingResume",
      jobs: [],
      message: "No structured resume available.",
    };
  }

  const hash = createResumeHash(String(resumeText || ""));

  // Return cached suggestions when hash matches
  if (hasSuggestedJobsForHash(hash)) {
    const cached = getSuggestedJobs();
    return {
      source: "cache",
      jobs: cached.jobs,
      message: "Loaded cached job suggestions for this resume.",
    };
  }

  const groqReportJobs = normaliseJobs(
    structuredResume?.suggestions?.suggestedJobs ||
    structuredResume?.suggestions?.suggestedJobsBasedOnSkills ||
    [],
  );
  if (groqReportJobs.length > 0) {
    const deduped = dedupeObjectsByKey(groqReportJobs, "jobTitle").slice(0, 6);
    saveSuggestedJobs(hash, deduped);
    return {
      source: "structuredResume",
      jobs: deduped,
      message: "Loaded job suggestions from the active Groq resume report.",
    };
  }

  const apiKey = null;

  if (!apiKey) {
    const localJobs = buildLocalJobSuggestions(structuredResume);
    saveSuggestedJobs(hash, localJobs);
    return {
      source: "local",
      jobs: localJobs,
      message: "Using local matching because Groq is unavailable.",
    };
  }

  try {
    const prompt = buildGroqSuggestedJobsPrompt(structuredResume);
    const responseText = await generateJobsWithGroq(prompt);
    const jobs = parseSuggestedJobsResponse(responseText);
    const deduped = dedupeObjectsByKey(jobs, "jobTitle").slice(0, 6);

    saveSuggestedJobs(hash, deduped);

    return {
      source: "groq",
      jobs: deduped,
      message: "Generated job suggestions with Groq.",
    };
  } catch (error) {
    // Groq failed — fall back to local ML
    const localJobs = buildLocalJobSuggestions(structuredResume);
    saveSuggestedJobs(hash, localJobs);
    return {
      source: "local",
      jobs: localJobs,
      message: `Using local matching because Groq is unavailable. (${error.message})`,
    };
  }
}

/**
 * Parses the Groq JSON response for suggested jobs.
 * @param {string} text - Raw Groq response text
 * @returns {Array} Normalised job suggestion objects
 */
function parseSuggestedJobsResponse(text) {
  const cleaned = cleanJsonText(text);
  try {
    const parsed = JSON.parse(cleaned);
    const jobs = parsed.suggestedJobsBasedOnSkills || parsed.jobs || [];
    return normaliseJobs(jobs);
  } catch (_) {
    return [];
  }
}

/**
 * Strips markdown fences and extracts the JSON object from a string.
 * @param {string} text
 * @returns {string}
 */
function cleanJsonText(text) {
  const value = String(text || "").trim();
  const stripped = value
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  const first = stripped.indexOf("{");
  const last = stripped.lastIndexOf("}");
  if (first !== -1 && last !== -1 && last > first) {
    return stripped.slice(first, last + 1);
  }
  return stripped;
}

/**
 * Normalises raw job objects from Groq into the expected shape.
 * @param {Array} jobs
 * @returns {Array}
 */
function normaliseJobs(jobs) {
  return (jobs || [])
    .filter((j) => j && (j.jobTitle || j.title))
    .map((j) => ({
      jobTitle: String(j.jobTitle || j.title || "").trim(),
      jobFamily: String(j.jobFamily || j.companyType || "").trim(),
      seniorityLevel: String(j.seniorityLevel || j.level || "").trim(),
      whyItMatches: String(j.whyItMatches || "").trim(),
      skillsUsed: normaliseStringArray(j.skillsUsed || j.requiredSkills),
      relatedSearchKeywords: normaliseStringArray(
        j.relatedSearchKeywords || j.keywords,
      ),
    }));
}

function normaliseStringArray(value) {
  return Array.isArray(value)
    ? value.filter((v) => v != null).map(String)
    : [];
}

/**
 * Builds local job suggestions from structured resume data when Groq is unavailable.
 * Uses roleRules to map skills to known job families.
 * @param {object} structuredResume
 * @returns {Array}
 */
function buildLocalJobSuggestions(structuredResume) {
  const resumeSkills = getDisplaySkills(structuredResume).map((s) =>
    String(s).toLowerCase(),
  );

  const seniority =
    structuredResume?.profile?.seniorityLevel ||
    structuredResume?.careerSignals?.experienceLevel ||
    "Mid-Level";

  const ruleJobs = roleRules
    .map((rule) => {
      const matched = rule.requiredSkills.filter((s) =>
        resumeSkills.includes(s.toLowerCase()),
      );
      const niceMatched = rule.niceToHaveSkills.filter((s) =>
        resumeSkills.includes(s.toLowerCase()),
      );
      const score =
        rule.requiredSkills.length === 0
          ? 0
          : (matched.length / rule.requiredSkills.length) * 100;
      return { rule, matched, niceMatched, score };
    })
    .filter(({ score }) => score >= 25)
    .sort((a, b) => b.score - a.score)
    .slice(0, 6)
    .map(({ rule, matched, niceMatched }) => ({
      jobTitle: rule.title,
      jobFamily: rule.category,
      seniorityLevel: seniority,
      whyItMatches: rule.description,
      skillsUsed: [...matched, ...niceMatched].slice(0, 6),
      relatedSearchKeywords: rule.relatedKeywords.slice(0, 4),
    }));

  const jobs = dedupeObjectsByKey(
    [...buildEmploymentAwareSuggestions(structuredResume), ...ruleJobs],
    "jobTitle",
  ).slice(0, 6);

  return jobs;
}

function buildEmploymentAwareSuggestions(structuredResume) {
  const skills = getDisplaySkills(structuredResume).map((skill) =>
    String(skill).toLowerCase(),
  );
  const hiredText = getApplications()
    .filter((app) => app.status === "Hired")
    .map((app) => `${app.role || ""} ${app.description || ""}`)
    .join(" ")
    .toLowerCase();

  const hasSupport = /support|customer|service|success|help\s?desk/.test(hiredText);
  const hasFrontend = skills.some((skill) =>
    ["html", "css", "javascript", "react", "tailwind"].includes(skill),
  );
  const suggestions = [];

  if (hasSupport) {
    suggestions.push(
      {
        jobTitle: "Customer Success Specialist",
        jobFamily: "Customer Success",
        seniorityLevel: "Entry to Mid-Level",
        whyItMatches: "Builds on current customer-facing experience and communication strengths.",
        skillsUsed: ["customer support", "communication", "problem solving"],
        relatedSearchKeywords: ["customer success", "support specialist"],
      },
      {
        jobTitle: "Technical Support Specialist",
        jobFamily: "Technical Support",
        seniorityLevel: "Entry to Mid-Level",
        whyItMatches: "Combines support experience with technical resume skills.",
        skillsUsed: ["customer support", ...skills].slice(0, 6),
        relatedSearchKeywords: ["technical support", "web support"],
      },
    );
  }

  if (hasSupport && hasFrontend) {
    suggestions.push({
      jobTitle: "Web Support Specialist",
      jobFamily: "Hybrid Support",
      seniorityLevel: "Entry to Mid-Level",
      whyItMatches: "A transition role using both support experience and frontend skills.",
      skillsUsed: ["customer support", "html", "css", "javascript"].filter(
        (skill) => skill === "customer support" || skills.includes(skill),
      ),
      relatedSearchKeywords: ["web support", "frontend support"],
    });
  }

  if (hasFrontend) {
    suggestions.push({
      jobTitle: "Junior Frontend Developer",
      jobFamily: "Frontend Engineering",
      seniorityLevel: "Junior",
      whyItMatches: "Matches detected frontend skills and project direction.",
      skillsUsed: skills.filter((skill) =>
        ["html", "css", "javascript", "react", "tailwind"].includes(skill),
      ).slice(0, 6),
      relatedSearchKeywords: ["junior frontend", "web developer"],
    });
  }

  return suggestions;
}

function getApplications() {
  try {
    return JSON.parse(localStorage.getItem("applications")) || [];
  } catch (_) {
    return [];
  }
}

// ─── Legacy exports (kept so existing imports don't break) ───────────────────

export async function generateAndCacheJobs() {
  return { source: "legacy", jobs: [], message: "Use generateSuggestedJobs instead." };
}

export async function forceRegenerateJobs() {
  return generateAndCacheJobs();
}
