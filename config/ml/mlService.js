/**
 * mlService.js — Local ML orchestrator
 *
 * ML responsibilities:
 * - Normalize strings and arrays from Groq output
 * - Dedupe arrays
 * - Validate objects (filter out empty/placeholder entries)
 * - Sort timelines
 * - Paginate experience
 * - Score fit
 * - Render UI
 * - Cache structured data
 * - Reuse cached structured data
 *
 * ML must NEVER:
 * - Invent missing education
 * - Invent fake jobs or companies
 * - Invent fake projects
 * - Hallucinate data not present in Groq output
 */

import {
  matchResumeToGeneratedJobs,
  matchResumeToJob,
  analyzeFitForTargetRole,
} from "./jobMatcher.js";
import { analyzeJobFit } from "./jobFitAnalyzer.js";
import {
  recommendRolesFromResume,
  getSuggestedRoles,
} from "./roleRecommender.js";
import { getResumeImprovementInsights, generateAccurateResumeInsights } from "./resumeSuggestions.js";
import { getDisplaySkills } from "./skillExtractor.js";
import { getSuggestedJobs } from "../jobs/jobStorage.js";
import { getActiveResumeHash, getResumeAnalysis } from "../resume/resumeStorage.js";
import { generateCareerRoadmap } from "./careerRoadmap.js";
import { generateTrainingRecommendations } from "./trainingRecommendations.js";
import { generateCandidateFeatureVector, saveFeatureVector } from "./featureEngineering.js";
import { generateRecruiterSignals, saveRecruiterInsights } from "./recruiterSignals.js";
import { generateAtsAnalysis, saveAtsAnalysis } from "./atsScorer.js";
import { generateCandidateRanking, saveCandidateRanking } from "./candidateRanking.js";
import { generateResumeImprovements } from "./resumeImprovementEngine.js";
import { matchRoleToCandidate } from "./roleMatching.js";
import {
  normalizeProfileData,
  normalizeExperience,
  normalizeProjects,
  normalizeEducation,
  normalizeCertificates,
  normalizeCareerHighlights,
  profileHasRenderableCard,
} from "./dataNormalizer.js";
import { buildCategorizedSkillBuckets } from "../resume/resumeSkillClassifier.js";
import { extractAllSkillsFromStructuredResume, inferSkillsFromResumeContext } from "./skillExtractor.js";
import {
  scoreCertificationEntity,
  scoreProjectEntity,
  scoreExperienceEntry,
  scoreExperienceAggregate,
  scoreProfileDisplay,
  CONF_HIGH,
  CONF_MED,
  debugAdaptiveLog,
} from "./parserConfidence.js";
import { getCorrectionCacheSignature } from "../resume/parserCorrections.js";

// ─── Display data preparation ─────────────────────────────────────────────────

// Memoization cache for normalized data
const normalizationCache = new Map();

/**
 * Prepares all resume sections for UI rendering.
 * Applies normalization layer to clean up data before rendering.
 * ML does NOT invent or fill in missing sections.
 * Uses memoization to avoid redundant normalization.
 *
 * @param {object} structuredResume - Normalized structured resume from Groq
 * @returns {object} Display data for all UI sections
 */
export function prepareResumeDisplayData(structuredResume) {
  if (!structuredResume) {
    return {
      profile: null,
      experience: [],
      education: [],
      certifications: [],
      projects: [],
      skills: [],
      skillsByCategory: {},
      skillMeta: [],
      careerHighlights: [],
      suggestedRolesBasedOnResume: [],
      suggestedJobsBasedOnSkills: [],
      resumeImprovementInsights: [],
      adaptive: {
        profileConfidence: 0,
        profileLayout: "minimal",
        profileRenderable: false,
        profileFallback: "",
        experienceWeak: false,
        experienceFallback: "",
        skillsSparse: true,
      },
      suppressedEntities: [],
    };
  }

  // Create cache key from resume hash if available (invalidates when parser corrections change)
  const cacheKey = `${structuredResume._hash || "resume"}_${getCorrectionCacheSignature()}`;
  
  // Return cached result if available
  if (normalizationCache.has(cacheKey)) {
    return normalizationCache.get(cacheKey);
  }

  // Apply normalization layer to clean up data
  let profile = normalizeProfileData(structuredResume.profile || structuredResume.personalInfo || {});
  const profileScore = scoreProfileDisplay(profile);
  profile = { ...profile, _confidence: profileScore.score };

  let experience = normalizeExperience(structuredResume.experience || []).map((e) => {
    const se = scoreExperienceEntry(e);
    return { ...e, _confidence: se.score, _inferred: se.score < CONF_HIGH };
  });
  const expAgg = scoreExperienceAggregate(experience);
  const experienceFallback =
    experience.length === 0 && Array.isArray(structuredResume.experience) && structuredResume.experience.length > 0
      ? "Limited structured work experience detected. Try a clearer work history section or headings such as “Experience”."
      : experience.length > 0 && expAgg.weak
        ? "Limited structured work experience detected; some roles may be incomplete."
        : "";

  const education = normalizeEducation(structuredResume.education || []);

  let certifications = Array.isArray(structuredResume.certifications)
    ? structuredResume.certifications
    : [];

  if (certifications.length === 0 && Array.isArray(structuredResume.education?.certifications)) {
    certifications = structuredResume.education.certifications;
  }

  if (certifications.length === 0 && Array.isArray(structuredResume.suggestions?.certifications)) {
    certifications = structuredResume.suggestions.certifications;
  }

  certifications = normalizeCertificates(certifications);

  const suppressedEntities = [];

  certifications = certifications
    .map((c) => {
      const sc = scoreCertificationEntity(c, { sourceSection: c._sourceSection || "" });
      return { ...c, _confidence: sc.score, _inferred: sc.inferred || sc.score < CONF_HIGH };
    })
    .filter((c) => {
      if (c._confidence >= CONF_MED) return true;
      suppressedEntities.push({ type: "certification", value: c.name, confidence: c._confidence, reason: "below_threshold" });
      return false;
    });

  let projects = normalizeProjects(structuredResume.projects || []);
  projects = projects
    .map((p) => {
      const sp = scoreProjectEntity(p);
      return { ...p, _confidence: sp.score, _inferred: sp.inferred || sp.score < CONF_HIGH };
    })
    .filter((p) => {
      if (p._confidence >= CONF_MED) return true;
      suppressedEntities.push({ type: "project", value: p.name, confidence: p._confidence, reason: "below_threshold" });
      return false;
    });

  const allSkillStrings = [
    ...extractAllSkillsFromStructuredResume(structuredResume),
    ...inferSkillsFromResumeContext(structuredResume),
  ];
  const skillIntel = buildCategorizedSkillBuckets(allSkillStrings);
  const skillsByCategory = skillIntel.byCategory;
  const skills = skillIntel.flat;
  const skillMeta = skillIntel.skillMeta || [];

  const careerHighlights = normalizeCareerHighlights(
    structuredResume.careerHighlights ||
      structuredResume.suggestions?.careerHighlights ||
      [],
  );
  const suggestedRoles = Array.isArray(structuredResume.suggestedRolesBasedOnResume)
    ? structuredResume.suggestedRolesBasedOnResume
    : Array.isArray(structuredResume.suggestions?.suggestedRolesBasedOnResume)
      ? structuredResume.suggestions.suggestedRolesBasedOnResume
      : [];
  const suggestedJobs = Array.isArray(structuredResume.suggestedJobsBasedOnSkills)
    ? structuredResume.suggestedJobsBasedOnSkills
    : Array.isArray(structuredResume.suggestions?.suggestedJobsBasedOnSkills)
      ? structuredResume.suggestions.suggestedJobsBasedOnSkills
      : [];
  const improvements = Array.isArray(structuredResume.resumeImprovementInsights)
    ? structuredResume.resumeImprovementInsights
    : Array.isArray(structuredResume.suggestions?.resumeImprovementInsights)
      ? structuredResume.suggestions.resumeImprovementInsights
      : [];

  const skillsSparse = skills.length < 4;
  const profileRenderable = profileHasRenderableCard(profile);
  const profileFallback =
    !profileRenderable && (profile.name || profile.headline || profile.summary)
      ? "We could not build a confident profile narrative from this file. Name and contact details may still be useful — try tightening your summary section."
      : !profileRenderable
        ? "Upload a resume with a clear name or headline to populate this profile."
        : "";

  const adaptive = {
    profileConfidence: profile._confidence,
    profileLayout: profile._confidence < CONF_MED ? "minimal" : profile._confidence < CONF_HIGH ? "standard" : "rich",
    profileRenderable,
    profileFallback,
    experienceWeak: expAgg.weak,
    experienceFallback,
    skillsSparse,
  };

  debugAdaptiveLog("Display preparation", {
    table: [
      { section: "profile", confidence: profile._confidence },
      { section: "experience_avg", confidence: expAgg.avg },
      { section: "certs", count: certifications.length },
      { section: "projects", count: projects.length },
      { section: "skills", count: skills.length },
    ],
    suppressedEntities,
  });

  const result = {
    profile,
    experience,
    education,
    certifications,
    projects,
    skills,
    skillsByCategory,
    skillMeta,
    careerHighlights,
    suggestedRolesBasedOnResume: suggestedRoles,
    suggestedJobsBasedOnSkills: suggestedJobs,
    resumeImprovementInsights: improvements,
    adaptive,
    suppressedEntities,
  };

  // Cache the result
  normalizationCache.set(cacheKey, result);
  
  // Limit cache size to prevent memory issues
  if (normalizationCache.size > 50) {
    const firstKey = normalizationCache.keys().next().value;
    normalizationCache.delete(firstKey);
  }

  return result;
}

/**
 * Clears the normalization cache. Call this when resume data changes.
 */
export function clearNormalizationCache() {
  normalizationCache.clear();
}

// ─── Target role fit ──────────────────────────────────────────────────────────

/**
 * Analyzes how well a resume fits a target role.
 * Uses roleRules for contextual gap detection — never splits role title words.
 */
export function analyzeTargetRoleFit({ structuredResume, targetRole }) {
  if (!structuredResume || !targetRole) {
    return {
      targetRole: targetRole || "Unknown",
      fitScore: 0,
      fitLevel: "No data",
      whyFits: [],
      gaps: [],
      matchingSkills: [],
      relevantExperience: [],
      improvementTips: [],
    };
  }

  // Use the new role matching engine (contextual, not word-splitting)
  try {
    const featureVector = generateCandidateFeatureVector(structuredResume);
    const roleMatch = matchRoleToCandidate(targetRole, structuredResume, featureVector);
    return {
      targetRole: roleMatch.targetRole,
      fitScore: roleMatch.fitScore,
      fitLevel: roleMatch.fitLevel,
      whyFits: roleMatch.whyFits || [],
      gaps: roleMatch.gaps || [],
      matchingSkills: roleMatch.matchingSkills || [],
      relevantExperience: roleMatch.relevantExperience || [],
      improvementTips: roleMatch.improvementTips || [],
    };
  } catch (_) {
    // Fallback to legacy analyzer
    return analyzeFitForTargetRole(structuredResume, targetRole);
  }
}

// ─── Detailed job fit analysis ───────────────────────────────────────────────────

/**
 * Analyzes fit for a specific suggested job with detailed breakdown.
 * Uses local ML only - no Groq calls.
 */
export function analyzeJobFitDetailed(job, options = {}) {
  return analyzeJobFit(job, options);
}

// ─── Career roadmap ─────────────────────────────────────────────────────────────

/**
 * Generates a career roadmap based on current profile and target goals.
 * Uses local ML to suggest progression paths, skills, certifications, and milestones.
 */
export function getCareerRoadmap(options = {}) {
  return generateCareerRoadmap(options);
}

// ─── Training recommendations ───────────────────────────────────────────────────

/**
 * Generates training recommendations based on skill gaps and career goals.
 * Uses local ML to suggest courses, certifications, workshops, and learning paths.
 */
export function getTrainingRecommendations(options = {}) {
  return generateTrainingRecommendations(options);
}

// ─── Basic local analysis (legacy) ───────────────────────────────────────────

export function analyzeResumeLocal({ resumeText, jobDescription }) {
  const cleanResumeText = String(resumeText || "").trim();
  const cleanJobDescription = String(jobDescription || "").trim();
  const match = matchResumeToJob({
    resumeText: cleanResumeText,
    jobDescription: cleanJobDescription,
  });
  const roleSuggestions = recommendRolesLocal(cleanResumeText);

  const result = {
    provider: "Local ML",
    fallbackUsed: false,
    score: match.score,
    matchedSkills: match.matchedSkills,
    missingSkills: match.missingSkills,
    roleSuggestions,
    summary: match.summary,
  };

  saveMlResult(result);
  return result;
}

export function recommendRolesLocal(resumeText) {
  return recommendRolesFromResume(resumeText);
}

export function generateUserInsights() {
  const resumeAnalysis = getResumeAnalysis();
  const savedJobs = getSuggestedJobs();
  const jobs = savedJobs?.jobs || [];

  if (!resumeAnalysis) {
    return {
      source: "Local ML",
      jobsUsed: 0,
      recommendedRoles: [],
      matchScores: [],
      missingSkills: [],
      resumeSuggestions: [],
      summary: "No resume analysis is saved yet.",
    };
  }

  const matchScores = matchResumeToGeneratedJobs(resumeAnalysis, jobs);
  const missingSkills = [
    ...new Set(matchScores.flatMap((m) => m.missingSkills || [])),
  ];

  const result = {
    source: "Local ML",
    jobsUsed: jobs.length,
    recommendedRoles: recommendRolesLocal(resumeAnalysis.resumeText),
    matchScores,
    missingSkills,
    summary: buildInsightSummary(jobs.length, matchScores),
  };

  saveMlResult(result);
  return result;
}

// ─── Normalization helpers (ML validates, never invents) ──────────────────────

function normalizeProfileForDisplay(profile) {
  if (!profile || typeof profile !== "object") return null;

  // Only return profile if it has at least a name or headline
  const name = str(profile.fullName);
  const headline = str(profile.professionalHeadline);
  const summary = str(profile.summary || profile.professionalSummary);
  const email = str(profile.email || profile.contactInformation?.email);
  const phone = str(profile.phone || profile.contactInformation?.phoneNumber);
  const location = str(profile.location || profile.contactInformation?.location);
  const portfolio = str(profile.portfolioWebsite || profile.contactInformation?.portfolioWebsite);
  const years = str(profile.yearsOfExperience);
  const seniority = str(profile.seniorityLevel);

  if (!name && !headline && !summary) return null;

  return { name, headline, summary, email, phone, location, portfolio, years, seniority };
}

function normalizeExperienceForDisplay(experience) {
  if (!Array.isArray(experience)) return [];

  return experience
    .filter((exp) => {
      if (!exp || typeof exp !== "object") return false;
      const company = str(exp.company || exp.companyName);
      const title = str(exp.jobTitle);
      // Skip entries with no real company AND no real title
      return (company && !isPlaceholder(company)) || (title && !isPlaceholder(title));
    })
    .map((exp) => ({
      company: str(exp.company || exp.companyName),
      jobTitle: str(exp.jobTitle),
      employmentDates: str(exp.employmentDates),
      description: str(exp.description || exp.briefDescription),
      responsibilities: strArr(exp.responsibilities),
      achievements: strArr(exp.achievements || exp.achievementsMetrics),
      technologies: strArr(exp.technologies || exp.technologiesUsed),
    }));
}

function normalizeEducationForDisplay(education) {
  if (!Array.isArray(education)) return [];

  return education
    .filter((edu) => {
      if (!edu || typeof edu !== "object") return false;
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

function normalizeCertificationsForDisplay(certifications) {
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

function normalizeProjectsForDisplay(projects) {
  if (!Array.isArray(projects)) return [];

  return projects
    .filter((proj) => {
      if (!proj || typeof proj !== "object") return false;
      return str(proj.name) && !isPlaceholder(str(proj.name));
    })
    .map((proj) => ({
      name: str(proj.name),
      description: str(proj.description),
      responsibilities: strArr(proj.responsibilities),
      technologies: strArr(proj.technologies),
      outcomes: strArr(proj.outcomes || proj.results || proj.achievements),
      links: strArr(proj.links || proj.urls || proj.repositories),
    }));
}

function normalizeSkillsByCategory(skills) {
  if (!skills || typeof skills !== "object") return {};

  return {
    technical: strArr(skills.technicalSkills || skills.coreCompetencies),
    tools: strArr(skills.tools || skills.toolsFrameworks),
    frameworks: strArr(skills.frameworks),
    languages: strArr(skills.languages || skills.programmingLanguages),
    soft: strArr(skills.softSkills),
    design: strArr(skills.designSkills),
  };
}

// ─── Private helpers ──────────────────────────────────────────────────────────

function buildEmptyDisplayData() {
  return {
    profile: null,
    experience: [],
    education: [],
    certifications: [],
    projects: [],
    skills: [],
    skillsByCategory: {},
    suggestedRolesBasedOnResume: [],
    suggestedJobsBasedOnSkills: [],
    resumeImprovementInsights: [],
    featureVector: null,
    recruiterSignals: null,
    atsAnalysis: null,
    candidateRanking: null,
  };
}

function str(value) {
  return String(value || "").trim();
}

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

function isPlaceholder(value) {
  const lower = String(value || "").toLowerCase().trim();
  return ["unknown", "unknown title", "unknown company", "n/a",
          "not provided", "not specified", "none", ""].includes(lower);
}

function buildInsightSummary(jobsUsed, matchScores) {
  if (jobsUsed === 0) {
    return "No job suggestions are saved yet. Upload a resume to generate suggestions.";
  }
  const best = matchScores[0];
  return `Analysed ${jobsUsed} saved job suggestion${jobsUsed === 1 ? "" : "s"}. Best local match: ${best?.title || "N/A"} at ${best?.score || 0}%.`;
}

function saveMlResult(result) {
  try {
    localStorage.setItem("APPLYSMART_ML_RESULTS", JSON.stringify(result));
  } catch (_) {}
}

/**
 * Retrieves raw resume text from localStorage for local validation.
 * Used to pass to evidence-based insight generators.
 * @returns {string}
 */
function getRawResumeText() {
  try {
    return localStorage.getItem("APPLYSMART_RESUME_TEXT") || "";
  } catch (_) {
    return "";
  }
}
