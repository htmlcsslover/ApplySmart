/**
 * atsScorer.js — ATS Analysis Engine
 *
 * Generates recruiter-grade ATS analysis from structured resume data.
 * All scores are derived from actual resume evidence — never invented.
 *
 * ARCHITECTURE RULE:
 * - Groq extracts structured data.
 * - This module scores ATS readiness using local ML only.
 * - No Groq calls here.
 *
 * LocalStorage key: APPLYSMART_ATS_ANALYSIS
 */

import { normalizeText } from "./textProcessor.js";

const ATS_ANALYSIS_KEY = "APPLYSMART_ATS_ANALYSIS";

const STRONG_ACTION_VERBS = [
  "led", "directed", "managed", "oversaw", "built", "implemented",
  "developed", "created", "launched", "delivered", "transformed",
  "established", "drove", "spearheaded", "orchestrated", "designed",
  "architected", "scaled", "optimized", "streamlined", "championed",
  "negotiated", "secured", "expanded", "reduced", "increased",
  "achieved", "exceeded", "surpassed", "pioneered", "founded",
];

const METRIC_PATTERNS = [
  /\d+(\.\d+)?%/,
  /\$\s*\d[\d,]*(\.\d+)?\s*(b|m|k|billion|million|thousand)?/i,
  /\d[\d,]+\s*\+?\s*(employees?|users?|clients?|countries)/i,
  /\b(doubled|tripled|10x|5x|2x)\b/i,
  /\d+\s*(consecutive\s+)?(quarters?|years?|months?)/i,
];

/**
 * Generates a full ATS analysis from structured resume data.
 *
 * @param {object} structuredResume - Normalized Groq structured resume
 * @param {string} rawText - Raw resume text
 * @returns {object} ATS analysis object
 */
export function generateAtsAnalysis(structuredResume, rawText = "") {
  if (!structuredResume) return buildEmptyAtsAnalysis();

  const text = String(rawText || "").toLowerCase();
  const experience = structuredResume.experience || [];
  const skills = structuredResume.skills || {};
  const quality = structuredResume.resumeQuality || {};

  const keywordCoverage = computeKeywordCoverage(structuredResume, text);
  const formattingReadability = computeFormattingReadability(structuredResume);
  const sectionCompleteness = computeSectionCompleteness(structuredResume, quality);
  const metricStrength = computeMetricStrength(text, experience);
  const actionVerbStrength = computeActionVerbStrength(text, experience);
  const semanticClarity = computeSemanticClarity(experience);
  const recruiterReadability = computeRecruiterReadability(structuredResume);

  const atsScore = Math.round(
    keywordCoverage * 0.20 +
    sectionCompleteness * 0.20 +
    metricStrength * 0.20 +
    actionVerbStrength * 0.15 +
    formattingReadability * 0.10 +
    semanticClarity * 0.10 +
    recruiterReadability * 0.05
  );

  return {
    atsScore: Math.min(100, Math.max(0, atsScore)),
    keywordCoverage: pct(keywordCoverage),
    formattingReadability: pct(formattingReadability),
    sectionCompleteness: pct(sectionCompleteness),
    metricStrength: pct(metricStrength),
    recruiterReadability: pct(recruiterReadability),
    actionVerbStrength: pct(actionVerbStrength),
    semanticClarity: pct(semanticClarity),
    roleAlignment: computeRoleAlignment(structuredResume),
    detectedKeywords: extractDetectedKeywords(structuredResume),
    missingKeywords: extractMissingKeywords(structuredResume, quality),
    atsWarnings: generateAtsWarnings(structuredResume, quality, text),
    atsStrengths: generateAtsStrengths(structuredResume, quality, text),
  };
}

/**
 * Saves ATS analysis to localStorage.
 * @param {object} analysis
 */
export function saveAtsAnalysis(analysis) {
  try {
    localStorage.setItem(ATS_ANALYSIS_KEY, JSON.stringify({
      analysis,
      savedAt: new Date().toISOString(),
    }));
  } catch (_) {}
}

/**
 * Retrieves saved ATS analysis.
 * @returns {object|null}
 */
export function getAtsAnalysis() {
  try {
    const raw = localStorage.getItem(ATS_ANALYSIS_KEY);
    return raw ? JSON.parse(raw)?.analysis || null : null;
  } catch (_) {
    return null;
  }
}

// ─── Computation helpers ──────────────────────────────────────────────────────

function computeKeywordCoverage(structuredResume, text) {
  const allSkills = extractAllSkills(structuredResume);
  if (allSkills.length === 0) return 0.2;

  const foundInText = allSkills.filter((skill) =>
    text.includes(skill.toLowerCase())
  ).length;

  return clamp(foundInText / Math.max(allSkills.length, 1));
}

function computeFormattingReadability(structuredResume) {
  let score = 0;
  const experience = structuredResume.experience || [];

  // Has consistent date formats
  const withDates = experience.filter((e) => /\d{4}/.test(e.employmentDates || "")).length;
  score += clamp(withDates / Math.max(experience.length, 1)) * 0.30;

  // Has descriptions
  const withDesc = experience.filter((e) => String(e.description || "").length > 20).length;
  score += clamp(withDesc / Math.max(experience.length, 1)) * 0.30;

  // Has profile summary
  if (String(structuredResume.profile?.summary || "").length > 50) score += 0.20;

  // Has skills section
  const allSkills = extractAllSkills(structuredResume);
  if (allSkills.length >= 5) score += 0.20;

  return clamp(score);
}

function computeSectionCompleteness(structuredResume, quality) {
  let score = 0;
  const sections = [
    quality.hasSummary,
    (structuredResume.experience || []).length > 0,
    quality.hasEducation,
    quality.hasProjects,
    quality.hasCertifications,
    extractAllSkills(structuredResume).length > 0,
  ];

  const present = sections.filter(Boolean).length;
  return clamp(present / sections.length);
}

function computeMetricStrength(text, experience) {
  let count = 0;
  for (const pattern of METRIC_PATTERNS) {
    if (pattern.test(text)) count++;
  }

  const achievementCount = experience.flatMap((e) => e.achievements || []).length;
  count += achievementCount;

  return clamp(count / 15);
}

function computeActionVerbStrength(text, experience) {
  const bulletTexts = experience.flatMap((e) => [
    ...(e.responsibilities || []),
    ...(e.achievements || []),
  ]).map((b) => String(b || "").toLowerCase());

  if (bulletTexts.length === 0) {
    // Fall back to raw text scan
    const found = STRONG_ACTION_VERBS.filter((v) => text.includes(v)).length;
    return clamp(found / 10);
  }

  const withVerbs = bulletTexts.filter((bullet) =>
    STRONG_ACTION_VERBS.some((v) => bullet.startsWith(v) || bullet.includes(` ${v} `))
  ).length;

  return clamp(withVerbs / Math.max(bulletTexts.length, 1));
}

function computeSemanticClarity(experience) {
  if (experience.length === 0) return 0.3;

  let score = 0;
  for (const exp of experience) {
    const desc = String(exp.description || "");
    const resp = (exp.responsibilities || []).length;
    const ach = (exp.achievements || []).length;

    if (desc.length > 30) score += 0.4;
    if (resp >= 2) score += 0.3;
    if (ach >= 1) score += 0.3;
  }

  return clamp(score / experience.length);
}

function computeRecruiterReadability(structuredResume) {
  let score = 0;
  const profile = structuredResume.profile || {};

  if (String(profile.summary || "").length > 80) score += 0.25;
  if (profile.fullName) score += 0.10;
  if (profile.email || profile.phone) score += 0.10;
  if ((structuredResume.experience || []).length >= 2) score += 0.25;
  if (extractAllSkills(structuredResume).length >= 8) score += 0.15;
  if ((structuredResume.education || []).length > 0) score += 0.15;

  return clamp(score);
}

function computeRoleAlignment(structuredResume) {
  const roles = structuredResume.suggestions?.suggestedRoles || [];
  if (roles.length === 0) return "Not determined";

  const topRole = roles[0];
  if (typeof topRole === "string") return topRole;
  return topRole.title || "Not determined";
}

function extractDetectedKeywords(structuredResume) {
  const allSkills = extractAllSkills(structuredResume);
  return allSkills.slice(0, 15);
}

function extractMissingKeywords(structuredResume, quality) {
  return (quality.missingSections || []).slice(0, 5);
}

function generateAtsWarnings(structuredResume, quality, text) {
  const warnings = [];

  if (!quality.hasSummary) {
    warnings.push("No professional summary detected — ATS systems may rank this resume lower.");
  }
  if (!quality.hasMetrics) {
    warnings.push("No quantified metrics found — ATS keyword matching may be weaker without numeric evidence.");
  }
  if (!quality.hasActionVerbs) {
    warnings.push("Limited action verb usage — ATS systems favor active, results-oriented language.");
  }
  if ((structuredResume.experience || []).length === 0) {
    warnings.push("No work experience detected — resume may not pass ATS screening for experienced roles.");
  }
  if (extractAllSkills(structuredResume).length < 5) {
    warnings.push("Fewer than 5 skills detected — ATS keyword matching will be limited.");
  }

  return warnings.slice(0, 4);
}

function generateAtsStrengths(structuredResume, quality, text) {
  const strengths = [];

  if (quality.hasMetrics) {
    strengths.push("Quantified metrics present — strong ATS keyword and impact signal.");
  }
  if (quality.hasActionVerbs) {
    strengths.push("Action-oriented language detected — aligns with ATS scoring preferences.");
  }
  if (quality.hasSummary) {
    strengths.push("Professional summary present — improves ATS section detection.");
  }
  if (extractAllSkills(structuredResume).length >= 10) {
    strengths.push("Strong skill keyword density — improves ATS match rate.");
  }
  if ((structuredResume.certifications || []).length > 0) {
    strengths.push("Certifications present — adds credentialing keywords for ATS matching.");
  }

  return strengths.slice(0, 4);
}

// ─── Utilities ────────────────────────────────────────────────────────────────

function extractAllSkills(structuredResume) {
  const skills = structuredResume.skills || {};
  const all = [];
  for (const arr of Object.values(skills)) {
    if (Array.isArray(arr)) all.push(...arr);
  }
  return [...new Set(all.filter(Boolean).map((s) => String(s).trim().toLowerCase()))];
}

function clamp(value) {
  return Math.max(0, Math.min(1, Number(value) || 0));
}

function pct(value) {
  return Math.round(clamp(value) * 100);
}

function buildEmptyAtsAnalysis() {
  return {
    atsScore: 0,
    keywordCoverage: 0,
    formattingReadability: 0,
    sectionCompleteness: 0,
    metricStrength: 0,
    recruiterReadability: 0,
    actionVerbStrength: 0,
    semanticClarity: 0,
    roleAlignment: "Not determined",
    detectedKeywords: [],
    missingKeywords: [],
    atsWarnings: [],
    atsStrengths: [],
  };
}
