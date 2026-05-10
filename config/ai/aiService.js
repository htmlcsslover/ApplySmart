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
  getResumeAnalysisCache,
  getStructuredResumeByHash,
  saveActiveResumeHash,
  saveStructuredResume,
  saveResumeText,
  saveResumeVersion,
  getResumeVersion,
  isAnalysisValid,
  getPromptVersion,
  getModelVersion,
  computeResumeDelta,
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
 * Supports delta updates when resume changes.
 *
 * @param {string} resumeText - The resume text to analyze
 * @param {boolean} forceRegenerate - Force full regeneration even if cached
 * @returns {Promise<{ data: object, source: string, delta?: object }>}
 */
export async function analyzeResumeWithGroqOnce(resumeText, forceRegenerate = false) {
  const cleanText = String(resumeText || "").trim();

  if (!cleanText) {
    throw new Error("Resume text is empty. Please provide valid resume content.");
  }

  const hash = createResumeHash(cleanText);

  // Return cached structured resume if available and valid
  if (!forceRegenerate) {
    const cached = getStructuredResumeByHash(hash);
    if (cached && isAnalysisValid(hash)) {
      saveActiveResumeHash(hash);
      saveResumeText(cleanText);
      return { data: cached, source: "cache" };
    }
  }

  const cachedReport = getResumeAnalysisCache(hash);
  if (!forceRegenerate && cachedReport?.structuredResume && isAnalysisValid(hash)) {
    saveActiveResumeHash(hash);
    saveResumeText(cleanText);
    saveStructuredResume(hash, cachedReport.structuredResume);
    return { data: cachedReport.structuredResume, source: "cache" };
  }

  const apiKey = localStorage.getItem("GROQ_API_KEY");

  if (!apiKey) {
    throw new Error(
      "Missing API key: GROQ_API_KEY. Please set it in localStorage for Groq analysis.",
    );
  }

  // Check for delta update opportunity
  let delta = null;
  if (!forceRegenerate) {
    const oldHash = getActiveResumeHash();
    if (oldHash && oldHash !== hash) {
      const oldData = getStructuredResumeByHash(oldHash);
      if (oldData) {
        delta = computeResumeDelta(oldHash, hash, oldData, null);
        // If delta shows significant changes, we need full regeneration
        // If delta shows minor changes, we could do targeted re-analysis
        // For now, always do full regeneration when hash changes
      }
    }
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
  
  // Save version information for delta tracking
  saveResumeVersion(hash, structuredData, getPromptVersion(), getModelVersion());

  return { 
    data: structuredData, 
    source: "groq",
    delta: delta
  };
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
    resumeQuality: normalizeResumeQuality(raw.resumeQuality),
    recruiterInsights: normalizeRecruiterInsights(raw.recruiterInsights),
    featureHints: normalizeFeatureHints(raw.featureHints),
    ml_features: normalizeMlFeatures(raw.ml_features),
    scores: normalizeScores(raw.scores),
    classification: normalizeClassification(raw.classification),
    ats_analysis: normalizeAtsAnalysis(raw.ats_analysis),
    hiring_manager_perspective: normalizeHiringManagerPerspective(raw.hiring_manager_perspective),
    bullet_critique: normalizeBulletCritique(raw.bullet_critique),
    missing_signals: strArr(raw.missing_signals),
    rewrite_suggestions: strArr(raw.rewrite_suggestions),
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
      responsibilities: strArr(proj.responsibilities),
      technologies: strArr(proj.technologies),
      outcomes: strArr(proj.outcomes || proj.results || proj.achievements),
      links: strArr(proj.links || proj.urls || proj.repositories),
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
    suggestedRoles: normalizeRoleSuggestions(
      suggestions.suggestedRoles || suggestions.suggestedRolesBasedOnResume,
    ),
    suggestedJobs: normalizeJobSuggestions(
      suggestions.suggestedJobs || suggestions.suggestedJobsBasedOnSkills,
    ),
    resumeImprovements: strArr(
      suggestions.resumeImprovements || suggestions.resumeImprovementInsights,
    ),
    // Legacy aliases
    suggestedRolesBasedOnResume: normalizeRoleSuggestions(
      suggestions.suggestedRolesBasedOnResume || suggestions.suggestedRoles,
    ),
    suggestedJobsBasedOnSkills: normalizeJobSuggestions(
      suggestions.suggestedJobsBasedOnSkills || suggestions.suggestedJobs,
    ),
    resumeImprovementInsights: strArr(
      suggestions.resumeImprovementInsights || suggestions.resumeImprovements,
    ),
  };
}

function normalizeRoleSuggestions(roles) {
  if (!Array.isArray(roles)) return [];
  const seen = new Set();
  return roles
    .map((role) => {
      if (typeof role === "string") {
        return { title: str(role), fitReason: "", matchingSkills: [], careerPathRelevance: "" };
      }
      if (!role || typeof role !== "object") return null;
      return {
        title: str(role.title || role.role || role.jobTitle || role.name),
        fitReason: str(role.fitReason || role.reason || role.whyItFits || role.whyItMatches),
        matchingSkills: strArr(role.matchingSkills || role.skills || role.skillsUsed),
        careerPathRelevance: str(role.careerPathRelevance || role.relevance || role.careerSignal),
        score: Number(role.score || role.fitScore || 70),
        source: str(role.source || "groq"),
      };
    })
    .filter((role) => {
      if (!role?.title || isPlaceholder(role.title)) return false;
      const key = role.title.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

function normalizeJobSuggestions(jobs) {
  if (!Array.isArray(jobs)) return [];
  const seen = new Set();
  return jobs
    .map((job) => {
      if (typeof job === "string") {
        return {
          jobTitle: str(job),
          jobFamily: "",
          seniorityLevel: "",
          whyItMatches: "",
          skillsUsed: [],
          relatedSearchKeywords: [],
        };
      }
      if (!job || typeof job !== "object") return null;
      return {
        jobTitle: str(job.jobTitle || job.title || job.role),
        jobFamily: str(job.jobFamily || job.family || job.companyType),
        seniorityLevel: str(job.seniorityLevel || job.level),
        whyItMatches: str(job.whyItMatches || job.fitReason || job.reason),
        skillsUsed: strArr(job.skillsUsed || job.matchingSkills || job.requiredSkills),
        relatedSearchKeywords: strArr(job.relatedSearchKeywords || job.keywords),
      };
    })
    .filter((job) => {
      if (!job?.jobTitle || isPlaceholder(job.jobTitle)) return false;
      const key = job.jobTitle.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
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

/** Clamps a value between 0 and 1 */
function clamp(value) {
  return Math.max(0, Math.min(1, Number(value) || 0));
}

/** Clamps a value between 0 and 100 */
function clamp100(value) {
  return Math.max(0, Math.min(100, Number(value) || 0));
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
    resumeQuality: buildEmptyResumeQuality(),
    careerSignals: {},
    keywords: {},
    recruiterInsights: buildEmptyRecruiterInsights(),
    featureHints: buildEmptyFeatureHints(),
    ml_features: buildEmptyMlFeatures(),
    scores: buildEmptyScores(),
    classification: buildEmptyClassification(),
    ats_analysis: buildEmptyAtsAnalysis(),
    hiring_manager_perspective: buildEmptyHiringManagerPerspective(),
    bullet_critique: buildEmptyBulletCritique(),
    missing_signals: [],
    rewrite_suggestions: [],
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

/**
 * Normalizes the resumeQuality object from Groq.
 * This object contains evidence flags used by the local ML insight engine
 * to generate accurate, non-contradictory suggestions.
 *
 * @param {object|null} quality - Raw resumeQuality from Groq
 * @returns {object} Normalized resumeQuality
 */
function normalizeResumeQuality(quality) {
  if (!quality || typeof quality !== "object") return buildEmptyResumeQuality();

  return {
    hasSummary: Boolean(quality.hasSummary),
    hasEducation: Boolean(quality.hasEducation),
    hasProjects: Boolean(quality.hasProjects),
    hasCertifications: Boolean(quality.hasCertifications),
    hasMetrics: Boolean(quality.hasMetrics),
    hasActionVerbs: Boolean(quality.hasActionVerbs),
    metricsExamples: strArr(quality.metricsExamples),
    actionVerbExamples: strArr(quality.actionVerbExamples),
    seniorityLevel: str(quality.seniorityLevel),
    detectedSections: strArr(quality.detectedSections),
    missingSections: strArr(quality.missingSections),
    qualityWarnings: strArr(quality.qualityWarnings),
    accurateImprovementInsights: strArr(quality.accurateImprovementInsights),
  };
}

function buildEmptyResumeQuality() {
  return {
    hasSummary: false,
    hasEducation: false,
    hasProjects: false,
    hasCertifications: false,
    hasMetrics: false,
    hasActionVerbs: false,
    metricsExamples: [],
    actionVerbExamples: [],
    seniorityLevel: "",
    detectedSections: [],
    missingSections: [],
    qualityWarnings: [],
    accurateImprovementInsights: [],
  };
}

/**
 * Normalizes recruiterInsights from Groq.
 * @param {object|null} insights
 * @returns {object}
 */
function normalizeRecruiterInsights(insights) {
  if (!insights || typeof insights !== "object") return buildEmptyRecruiterInsights();
  return {
    strongestSignals: strArr(insights.strongestSignals),
    weakestSignals: strArr(insights.weakestSignals),
    hiringRisks: strArr(insights.hiringRisks),
    hiringAdvantages: strArr(insights.hiringAdvantages),
    likelyInterviewStrengths: strArr(insights.likelyInterviewStrengths),
    likelyRecruiterConcerns: strArr(insights.likelyRecruiterConcerns),
    leadershipSignals: strArr(insights.leadershipSignals),
    communicationSignals: strArr(insights.communicationSignals),
    technicalStrengths: strArr(insights.technicalStrengths),
    cultureFitIndicators: strArr(insights.cultureFitIndicators),
    growthIndicators: strArr(insights.growthIndicators),
  };
}

function buildEmptyRecruiterInsights() {
  return {
    strongestSignals: [], weakestSignals: [], hiringRisks: [],
    hiringAdvantages: [], likelyInterviewStrengths: [], likelyRecruiterConcerns: [],
    leadershipSignals: [], communicationSignals: [], technicalStrengths: [],
    cultureFitIndicators: [], growthIndicators: [],
  };
}

/**
 * Normalizes featureHints from Groq.
 * @param {object|null} hints
 * @returns {object}
 */
function normalizeFeatureHints(hints) {
  if (!hints || typeof hints !== "object") return buildEmptyFeatureHints();
  return {
    rewrittenSummary: str(hints.rewrittenSummary),
    rewrittenBulletPoints: strArr(hints.rewrittenBulletPoints),
    strongerAchievementExamples: strArr(hints.strongerAchievementExamples),
    strongerProjectDescriptions: strArr(hints.strongerProjectDescriptions),
    atsOptimizedPhrases: strArr(hints.atsOptimizedPhrases),
  };
}

function buildEmptyFeatureHints() {
  return {
    rewrittenSummary: "",
    rewrittenBulletPoints: [],
    strongerAchievementExamples: [],
    strongerProjectDescriptions: [],
    atsOptimizedPhrases: [],
  };
}

function normalizeMlFeatures(features) {
  if (!features || typeof features !== "object") return buildEmptyMlFeatures();

  return {
    metric_density: clamp(features.metric_density || 0),
    achievement_density: clamp(features.achievement_density || 0),
    leadership_signal_strength: clamp(features.leadership_signal_strength || 0),
    technical_depth_signal: clamp(features.technical_depth_signal || 0),
    business_impact_signal: clamp(features.business_impact_signal || 0),
    action_verb_strength: clamp(features.action_verb_strength || 0),
    keyword_match_score: clamp(features.keyword_match_score || 0),
    resume_clarity_score: clamp(features.resume_clarity_score || 0),
    credibility_score: clamp(features.credibility_score || 0),
    redundancy_score: clamp(features.redundancy_score || 0),
    years_experience: clamp(features.years_experience || 0),
    role_progression: clamp(features.role_progression || 0),
    promotion_signals: clamp(features.promotion_signals || 0),
    skill_clusters: strArr(features.skill_clusters),
    ats_compatibility: clamp(features.ats_compatibility || 0),
    readability: clamp(features.readability || 0),
    quantified_impact_count: Number(features.quantified_impact_count || 0),
  };
}

function normalizeScores(scores) {
  if (!scores || typeof scores !== "object") return buildEmptyScores();

  return {
    interview_probability: clamp100(scores.interview_probability || 0),
    ats_pass_probability: clamp100(scores.ats_pass_probability || 0),
    shortlist_probability: clamp100(scores.shortlist_probability || 0),
    recruiter_interest_score: clamp100(scores.recruiter_interest_score || 0),
    resume_quality_percentile: clamp100(scores.resume_quality_percentile || 0),
    job_match_score: clamp100(scores.job_match_score || 0),
  };
}

function normalizeClassification(classification) {
  if (!classification || typeof classification !== "object") return buildEmptyClassification();

  return {
    seniority_level: str(classification.seniority_level),
    role_category: str(classification.role_category),
    industry_fit: str(classification.industry_fit),
    experience_level: str(classification.experience_level),
  };
}

function normalizeAtsAnalysis(ats) {
  if (!ats || typeof ats !== "object") return buildEmptyAtsAnalysis();

  return {
    keyword_coverage: clamp(ats.keyword_coverage || 0),
    formatting_score: clamp(ats.formatting_score || 0),
    section_completeness: clamp(ats.section_completeness || 0),
    ats_warnings: strArr(ats.ats_warnings),
    ats_strengths: strArr(ats.ats_strengths),
  };
}

function normalizeHiringManagerPerspective(perspective) {
  if (!perspective || typeof perspective !== "object") return buildEmptyHiringManagerPerspective();

  return {
    first_impression: str(perspective.first_impression),
    key_strengths: strArr(perspective.key_strengths),
    potential_concerns: strArr(perspective.potential_concerns),
    fit_assessment: str(perspective.fit_assessment),
  };
}

function normalizeBulletCritique(critique) {
  if (!critique || typeof critique !== "object") return buildEmptyBulletCritique();

  return {
    strong_bullets: strArr(critique.strong_bullets),
    weak_bullets: strArr(critique.weak_bullets),
    rewrite_suggestions: strArr(critique.rewrite_suggestions),
  };
}

function buildEmptyMlFeatures() {
  return {
    metric_density: 0,
    achievement_density: 0,
    leadership_signal_strength: 0,
    technical_depth_signal: 0,
    business_impact_signal: 0,
    action_verb_strength: 0,
    keyword_match_score: 0,
    resume_clarity_score: 0,
    credibility_score: 0,
    redundancy_score: 0,
    years_experience: 0,
    role_progression: 0,
    promotion_signals: 0,
    skill_clusters: [],
    ats_compatibility: 0,
    readability: 0,
    quantified_impact_count: 0,
  };
}

function buildEmptyScores() {
  return {
    interview_probability: 0,
    ats_pass_probability: 0,
    shortlist_probability: 0,
    recruiter_interest_score: 0,
    resume_quality_percentile: 0,
    job_match_score: 0,
  };
}

function buildEmptyClassification() {
  return {
    seniority_level: "",
    role_category: "",
    industry_fit: "",
    experience_level: "",
  };
}

function buildEmptyAtsAnalysis() {
  return {
    keyword_coverage: 0,
    formatting_score: 0,
    section_completeness: 0,
    ats_warnings: [],
    ats_strengths: [],
  };
}

function buildEmptyHiringManagerPerspective() {
  return {
    first_impression: "",
    key_strengths: [],
    potential_concerns: [],
    fit_assessment: "",
  };
}

function buildEmptyBulletCritique() {
  return {
    strong_bullets: [],
    weak_bullets: [],
    rewrite_suggestions: [],
  };
}

// ─── Legacy exports ───────────────────────────────────────────────────────────

export async function generateJobMatches() {
  return { source: "legacy", jobs: [], message: "Use generateJobSuggestions instead." };
}

export async function regenerateJobMatches() {
  return generateJobMatches();
}
