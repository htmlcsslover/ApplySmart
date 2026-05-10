/**
 * aiService.js — Hybrid AI/ML facade
 *
 * Groq is used for:
 *   1. Structured resume extraction (once per resume hash)
 *   2. Job title suggestions (once per resume hash)
 *
 * Local ML handles everything else: scoring, rendering, caching, deduping.
 * No Groq call is made on page load.
 *
 * NEW JSON SHAPE (from updated promptBuilder):
 * {
 *   profile: { fullName, professionalHeadline, email, phone, location,
 *              summary, yearsOfExperience, seniorityLevel },
 *   experience: [{ company, jobTitle, employmentDates, description,
 *                  responsibilities[], achievements[], technologies[] }],
 *   education:  [{ institution, degree, fieldOfStudy, graduationDate }],
 *   certifications: [{ name, issuer, date }],
 *   projects:   [{ name, description, technologies[] }],
 *   skills:     { technicalSkills[], softSkills[], tools[], frameworks[], languages[] },
 *   suggestions:{ suggestedRoles[], suggestedJobs[], resumeImprovements[] }
 * }
 */

import { analyzeResumeLocal, recommendRolesLocal } from "../ml/mlService.js";
import { generateSuggestedJobs } from "./aiJobService.js";
import { generateJobsWithGroq } from "./groqProvider.js";
import { buildStructuredResumeExtractionPrompt } from "./promptBuilder.js";
import {
  createResumeHash,
  getStructuredResumeByHash,
  saveActiveResumeHash,
  saveStructuredResume,
  saveResumeText,
} from "../resume/resumeStorage.js";

// ─── Resume analysis ──────────────────────────────────────────────────────────

export async function analyzeResumeAgainstJob({ resumeText, jobDescription }) {
  return analyzeResumeLocal({ resumeText, jobDescription });
}

export async function analyzeJobMatch({ resumeText, jobDescription }) {
  return analyzeResumeLocal({ resumeText, jobDescription });
}

export function recommendRolesFromResumeText(resumeText) {
  return recommendRolesLocal(resumeText);
}

/**
 * Analyzes resume with Groq API once per resume hash.
 * Uses localStorage caching to avoid duplicate API calls.
 * Falls back gracefully when Groq key is missing.
 *
 * @param {string} resumeText - The resume text to analyze
 * @returns {Promise<{ data: object, source: string }>}
 */
export async function analyzeResumeWithGroqOnce(resumeText) {
  const cleanText = String(resumeText || "").trim();

  if (!cleanText) {
    throw new Error("Resume text is empty. Please provide valid resume content.");
  }

  const hash = createResumeHash(cleanText);

  // Return cached structured resume if available
  const cached = getStructuredResumeByHash(hash);
  if (cached) {
    saveActiveResumeHash(hash);
    saveResumeText(cleanText);
    return { data: cached, source: "cache" };
  }

  const apiKey = localStorage.getItem("GROQ_API_KEY");

  if (!apiKey) {
    throw new Error(
      "Missing API key: GROQ_API_KEY. Please set it in localStorage for Groq analysis.",
    );
  }

  const prompt = buildStructuredResumeExtractionPrompt(cleanText);
  const jsonResponse = await generateJobsWithGroq(prompt);

  let rawData;
  try {
    rawData = JSON.parse(cleanJsonResponse(jsonResponse));
  } catch (error) {
    throw new Error(`Failed to parse Groq response as JSON: ${error.message}`);
  }

  // Normalize to the canonical shape before saving
  const structuredData = normalizeGroqResponse(rawData);

  saveResumeText(cleanText);
  saveStructuredResume(hash, structuredData);

  return { data: structuredData, source: "groq" };
}

/**
 * Generates job title suggestions for a structured resume.
 * Delegates to aiJobService which handles caching and fallback.
 *
 * @param {object} structuredResume - Structured resume from Groq
 * @param {string} resumeText       - Raw resume text (for hashing)
 * @returns {Promise<{ source: string, jobs: Array, message: string }>}
 */
export async function generateJobSuggestions(structuredResume, resumeText) {
  return generateSuggestedJobs(structuredResume, resumeText);
}

// ─── Normalization ────────────────────────────────────────────────────────────

/**
 * Strips markdown fences and extracts the JSON object from a Groq response.
 * @param {string} text
 * @returns {string}
 */
function cleanJsonResponse(text) {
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
 * Normalizes the Groq JSON response to the canonical shape.
 * Handles both the new flat shape and the old nested shape for backward compat.
 * Filters out invalid experience/education entries (no Unknown Title/Company).
 *
 * @param {object} raw - Raw parsed JSON from Groq
 * @returns {object} Normalized structured resume
 */
function normalizeGroqResponse(raw) {
  if (!raw || typeof raw !== "object") return buildEmptyStructure();

  return {
    profile: normalizeProfile(raw.profile),
    experience: normalizeExperience(raw.experience),
    education: normalizeEducation(raw.education),
    certifications: normalizeCertifications(raw.certifications),
    projects: normalizeProjects(raw.projects),
    skills: normalizeSkills(raw.skills),
    suggestions: normalizeSuggestions(raw.suggestions),
    // Preserve legacy fields for backward compat with other modules
    careerSignals: raw.careerSignals || {},
    keywords: raw.keywords || {},
  };
}

function normalizeProfile(profile) {
  if (!profile || typeof profile !== "object") return {};

  // Handle both new flat shape and old nested contactInformation shape
  const contact = profile.contactInformation || {};

  return {
    fullName: str(profile.fullName),
    professionalHeadline: str(profile.professionalHeadline),
    email: str(profile.email || contact.email),
    phone: str(profile.phone || contact.phoneNumber),
    location: str(profile.location || contact.location),
    portfolioWebsite: str(profile.portfolioWebsite || contact.portfolioWebsite),
    summary: str(profile.summary || profile.professionalSummary),
    yearsOfExperience: str(profile.yearsOfExperience),
    seniorityLevel: str(profile.seniorityLevel),
    // Legacy fields
    professionalSummary: str(profile.summary || profile.professionalSummary),
    contactInformation: {
      email: str(profile.email || contact.email),
      phoneNumber: str(profile.phone || contact.phoneNumber),
      location: str(profile.location || contact.location),
      portfolioWebsite: str(profile.portfolioWebsite || contact.portfolioWebsite),
    },
  };
}

function normalizeExperience(experience) {
  if (!Array.isArray(experience)) return [];

  return experience
    .filter((exp) => {
      if (!exp || typeof exp !== "object") return false;
      // Require at least a real company OR a real job title
      const company = str(exp.company || exp.companyName);
      const title = str(exp.jobTitle);
      const hasRealCompany = company && !isPlaceholder(company);
      const hasRealTitle = title && !isPlaceholder(title);
      return hasRealCompany || hasRealTitle;
    })
    .map((exp) => ({
      // New shape fields
      company: str(exp.company || exp.companyName),
      jobTitle: str(exp.jobTitle),
      employmentDates: str(exp.employmentDates),
      description: str(exp.description || exp.briefDescription),
      responsibilities: strArr(exp.responsibilities),
      achievements: strArr(exp.achievements || exp.achievementsMetrics),
      technologies: strArr(exp.technologies || exp.technologiesUsed),
      // Legacy aliases for backward compat
      companyName: str(exp.company || exp.companyName),
      briefDescription: str(exp.description || exp.briefDescription),
      achievementsMetrics: strArr(exp.achievements || exp.achievementsMetrics),
      technologiesUsed: strArr(exp.technologies || exp.technologiesUsed),
    }));
}

function normalizeEducation(education) {
  if (!Array.isArray(education)) return [];

  return education
    .filter((edu) => {
      if (!edu || typeof edu !== "object") return false;
      // Require at least an institution OR a degree
      const institution = str(edu.institution);
      const degree = str(edu.degree);
      return (institution && !isPlaceholder(institution)) ||
             (degree && !isPlaceholder(degree));
    })
    .map((edu) => ({
      institution: str(edu.institution),
      degree: str(edu.degree),
      fieldOfStudy: str(edu.fieldOfStudy),
      graduationDate: str(edu.graduationDate),
    }));
}

function normalizeCertifications(certifications) {
  if (!Array.isArray(certifications)) return [];

  return certifications
    .filter((cert) => {
      if (!cert || typeof cert !== "object") return false;
      return str(cert.name) && !isPlaceholder(str(cert.name));
    })
    .map((cert) => ({
      name: str(cert.name),
      issuer: str(cert.issuer),
      date: str(cert.date),
    }));
}

function normalizeProjects(projects) {
  if (!Array.isArray(projects)) return [];

  return projects
    .filter((proj) => {
      if (!proj || typeof proj !== "object") return false;
      return str(proj.name) && !isPlaceholder(str(proj.name));
    })
    .map((proj) => ({
      name: str(proj.name),
      description: str(proj.description),
      technologies: strArr(proj.technologies),
    }));
}

function normalizeSkills(skills) {
  if (!skills || typeof skills !== "object") return buildEmptySkills();

  // Handle both new flat shape and old nested shape
  return {
    technicalSkills: strArr(skills.technicalSkills || skills.coreCompetencies),
    softSkills: strArr(skills.softSkills),
    tools: strArr(skills.tools || skills.toolsFrameworks),
    frameworks: strArr(skills.frameworks),
    languages: strArr(skills.languages || skills.programmingLanguages),
    // Legacy aliases
    coreCompetencies: strArr(skills.coreCompetencies || skills.technicalSkills),
    toolsFrameworks: strArr(skills.toolsFrameworks || skills.tools),
    programmingLanguages: strArr(skills.programmingLanguages || skills.languages),
    designSkills: strArr(skills.designSkills),
    developmentSkills: strArr(skills.developmentSkills),
  };
}

function normalizeSuggestions(suggestions) {
  if (!suggestions || typeof suggestions !== "object") return buildEmptySuggestions();

  return {
    // New shape
    suggestedRoles: strArr(
      suggestions.suggestedRoles || suggestions.suggestedRolesBasedOnResume,
    ),
    suggestedJobs: strArr(
      suggestions.suggestedJobs || suggestions.suggestedJobsBasedOnSkills,
    ),
    resumeImprovements: strArr(
      suggestions.resumeImprovements || suggestions.resumeImprovementInsights,
    ),
    // Legacy aliases
    suggestedRolesBasedOnResume: strArr(
      suggestions.suggestedRolesBasedOnResume || suggestions.suggestedRoles,
    ),
    suggestedJobsBasedOnSkills: strArr(
      suggestions.suggestedJobsBasedOnSkills || suggestions.suggestedJobs,
    ),
    resumeImprovementInsights: strArr(
      suggestions.resumeImprovementInsights || suggestions.resumeImprovements,
    ),
  };
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** Returns a trimmed string or empty string */
function str(value) {
  return String(value || "").trim();
}

/** Returns a deduplicated array of non-empty strings */
function strArr(value) {
  if (!Array.isArray(value)) return [];
  const seen = new Set();
  return value
    .map((v) => String(v || "").trim())
    .filter((v) => {
      if (!v || isPlaceholder(v)) return false;
      const key = v.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

/** Returns true if a string is a known placeholder value */
function isPlaceholder(value) {
  const lower = String(value || "").toLowerCase().trim();
  const placeholders = [
    "unknown",
    "unknown title",
    "unknown company",
    "n/a",
    "not provided",
    "not specified",
    "none",
    "",
  ];
  return placeholders.includes(lower);
}

function buildEmptyStructure() {
  return {
    profile: {},
    experience: [],
    education: [],
    certifications: [],
    projects: [],
    skills: buildEmptySkills(),
    suggestions: buildEmptySuggestions(),
    careerSignals: {},
    keywords: {},
  };
}

function buildEmptySkills() {
  return {
    technicalSkills: [],
    softSkills: [],
    tools: [],
    frameworks: [],
    languages: [],
    coreCompetencies: [],
    toolsFrameworks: [],
    programmingLanguages: [],
    designSkills: [],
    developmentSkills: [],
  };
}

function buildEmptySuggestions() {
  return {
    suggestedRoles: [],
    suggestedJobs: [],
    resumeImprovements: [],
    suggestedRolesBasedOnResume: [],
    suggestedJobsBasedOnSkills: [],
    resumeImprovementInsights: [],
  };
}

// ─── Legacy exports ───────────────────────────────────────────────────────────

export async function generateJobMatches() {
  return { source: "legacy", jobs: [], message: "Use generateJobSuggestions instead." };
}

export async function regenerateJobMatches() {
  return generateJobMatches();
}
