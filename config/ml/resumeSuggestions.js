/**
 * resumeSuggestions.js — Evidence-based resume improvement insights
 *
 * This module generates accurate, conditional resume suggestions.
 * It inspects what already exists in the resume BEFORE generating advice.
 *
 * Rules:
 * - Never suggest adding a section that already exists.
 * - Never suggest using action verbs if they are already present.
 * - Never suggest quantifying achievements if strong metrics already exist.
 * - Suggestions must be seniority-aware (executive ≠ junior advice).
 * - Groq suggestions are used as primary source, then filtered for accuracy.
 * - Local validators catch anything Groq missed.
 */

import {
  safeText,
  hasSummarySection,
  hasEducationSection,
  hasProjectsSection,
  hasCertificationsSection,
  hasMetrics,
  hasStrongMetrics,
  hasActionVerbs,
  detectSeniorityLevel,
  getMetricExamples,
  getActionVerbExamples,
} from "./textProcessor.js";

// ─── Main entry point ─────────────────────────────────────────────────────────

/**
 * Generates accurate, evidence-based resume improvement insights.
 * Uses Groq's resumeQuality data as primary source, then validates
 * and supplements with local ML checks.
 *
 * @param {object} structuredResume - Normalized structured resume from Groq
 * @param {string} [rawText=""] - Raw resume text for local validation
 * @returns {string[]} Array of accurate improvement insight strings (max 5)
 */
export function generateAccurateResumeInsights(structuredResume, rawText = "") {
  if (!structuredResume) return [];

  // Build the evidence object from both Groq output and local validators
  const evidence = buildResumeEvidence(structuredResume, rawText);
  const seniority = evidence.seniority;

  // Collect candidate insights from multiple sources
  const candidates = [];

  // 1. Use Groq's resumeQuality.accurateImprovementInsights as primary source
  const groqQualityInsights = getGroqQualityInsights(structuredResume);
  candidates.push(...groqQualityInsights);

  // 2. Use Groq's suggestions.resumeImprovements as secondary source
  const groqSuggestions = getGroqSuggestions(structuredResume);
  candidates.push(...groqSuggestions);

  // 3. Add local ML insights based on evidence gaps
  const localInsights = generateLocalInsights(evidence, seniority);
  candidates.push(...localInsights);

  // Filter out inaccurate suggestions, dedupe, and limit
  const filtered = filterInaccurateSuggestions(candidates, evidence);
  const deduped = dedupeInsights(filtered);
  const limited = deduped.slice(0, 5);

  // If resume is already strong, prepend a positive framing
  if (isResumeAlreadyStrong(evidence) && limited.length > 0) {
    return [
      "Your resume is already strong. Suggested refinements:",
      ...limited,
    ].slice(0, 6);
  }

  return limited;
}

/**
 * Main export used by mlService.js.
 * Wraps generateAccurateResumeInsights with backward-compatible signature.
 *
 * @param {object} structuredResume - Structured resume data from Groq
 * @returns {string[]} Array of improvement insight strings
 */
export function getResumeImprovementInsights(structuredResume) {
  // Try to get raw text from the structured resume or localStorage
  const rawText = getRawResumeText();
  return generateAccurateResumeInsights(structuredResume, rawText);
}

// ─── Evidence builder ─────────────────────────────────────────────────────────

/**
 * Builds a complete evidence object from Groq output + local validators.
 * This is the single source of truth for what the resume contains.
 *
 * @param {object} structuredResume
 * @param {string} rawText
 * @returns {object} Evidence object
 */
function buildResumeEvidence(structuredResume, rawText) {
  const quality = structuredResume?.resumeQuality || {};
  const experience = structuredResume?.experience || [];
  const skills = structuredResume?.skills || {};

  // Prefer Groq's quality flags; fall back to local validators
  const hasSummary =
    quality.hasSummary === true || hasSummarySection(structuredResume, rawText);

  const hasEducation =
    quality.hasEducation === true || hasEducationSection(structuredResume, rawText);

  const hasProjects =
    quality.hasProjects === true || hasProjectsSection(structuredResume, rawText);

  const hasCertifications =
    quality.hasCertifications === true || hasCertificationsSection(structuredResume, rawText);

  const metricsPresent =
    quality.hasMetrics === true || hasMetrics(rawText);

  const strongMetrics =
    metricsPresent && (hasStrongMetrics(rawText) || (quality.metricsExamples || []).length >= 3);

  const actionVerbsPresent =
    quality.hasActionVerbs === true || hasActionVerbs(rawText);

  const seniority = detectSeniorityLevel(structuredResume, rawText);

  // Skill presence
  const allSkillArrays = Object.values(skills).filter(Array.isArray);
  const totalSkills = allSkillArrays.reduce((sum, arr) => sum + arr.length, 0);
  const hasTechnicalSkills = totalSkills > 0;
  const hasCategorizedSkills = allSkillArrays.filter((arr) => arr.length > 0).length >= 2;

  // Experience quality
  const hasExperience = experience.length > 0;
  const experienceWithAchievements = experience.filter(
    (e) => Array.isArray(e.achievements) && e.achievements.length > 0,
  ).length;
  const experienceWithoutAchievements = experience.length - experienceWithAchievements;

  // Profile quality
  const profileSummary = String(
    structuredResume?.profile?.summary ||
    structuredResume?.profile?.professionalSummary ||
    "",
  ).trim();
  const summaryLength = profileSummary.length;
  const summaryIsGeneric = summaryLength > 0 && summaryLength < 80;

  // Metric examples for contextual suggestions
  const metricExamples =
    quality.metricsExamples?.length > 0
      ? quality.metricsExamples
      : getMetricExamples(rawText);

  const actionVerbExamples =
    quality.actionVerbExamples?.length > 0
      ? quality.actionVerbExamples
      : getActionVerbExamples(rawText);

  // Detected sections from Groq
  const detectedSections = quality.detectedSections || [];
  const missingSections = quality.missingSections || [];

  return {
    hasSummary,
    hasEducation,
    hasProjects,
    hasCertifications,
    metricsPresent,
    strongMetrics,
    actionVerbsPresent,
    seniority,
    hasTechnicalSkills,
    hasCategorizedSkills,
    hasExperience,
    experienceWithAchievements,
    experienceWithoutAchievements,
    summaryLength,
    summaryIsGeneric,
    metricExamples,
    actionVerbExamples,
    detectedSections,
    missingSections,
    totalSkills,
  };
}

// ─── Insight sources ──────────────────────────────────────────────────────────

function getGroqQualityInsights(structuredResume) {
  const insights = structuredResume?.resumeQuality?.accurateImprovementInsights;
  if (!Array.isArray(insights)) return [];
  return insights.map(safeText).filter(Boolean);
}

function getGroqSuggestions(structuredResume) {
  const improvements =
    structuredResume?.suggestions?.resumeImprovements ||
    structuredResume?.suggestions?.resumeImprovementInsights ||
    [];
  if (!Array.isArray(improvements)) return [];
  return improvements.map(safeText).filter(Boolean);
}

/**
 * Generates local ML insights based on evidence gaps.
 * These are only added when Groq didn't already cover them.
 *
 * @param {object} evidence
 * @param {string} seniority
 * @returns {string[]}
 */
function generateLocalInsights(evidence, seniority) {
  const insights = [];
  const isExecutive = seniority === "executive";
  const isSenior = seniority === "senior";
  const isJunior = seniority === "junior";

  // ── Summary ──────────────────────────────────────────────────────────────────
  if (!evidence.hasSummary) {
    if (isExecutive) {
      insights.push(
        "Add an executive summary that highlights your leadership scale, transformation outcomes, and strategic impact.",
      );
    } else if (isJunior) {
      insights.push(
        "Add a brief professional summary (2-3 sentences) that highlights your skills and career direction.",
      );
    } else {
      insights.push(
        "Add a professional summary that clearly communicates your value proposition and target role.",
      );
    }
  } else if (evidence.summaryIsGeneric) {
    if (isExecutive) {
      insights.push(
        "Your executive summary is present. Consider making it more targeted toward your specific leadership domain and strategic outcomes.",
      );
    } else {
      insights.push(
        "Your summary is present but brief. Expand it to clearly communicate your unique value and target role.",
      );
    }
  }

  // ── Metrics ───────────────────────────────────────────────────────────────────
  if (!evidence.metricsPresent) {
    if (isExecutive) {
      insights.push(
        "Add quantifiable business outcomes to your experience — revenue impact, cost savings, team scale, market expansion, or growth percentages.",
      );
    } else {
      insights.push(
        "Add measurable outcomes to experience bullets — percentages, time saved, volume handled, users supported, or project count.",
      );
    }
  } else if (evidence.strongMetrics && evidence.experienceWithoutAchievements > 0) {
    insights.push(
      `Metrics are already strong${evidence.metricExamples.length > 0 ? ` (e.g. ${evidence.metricExamples.slice(0, 2).join(", ")})` : ""}. Strengthen the ${evidence.experienceWithoutAchievements} role${evidence.experienceWithoutAchievements > 1 ? "s" : ""} that still lack quantified business impact.`,
    );
  }

  // ── Action verbs ──────────────────────────────────────────────────────────────
  if (!evidence.actionVerbsPresent) {
    insights.push(
      "Start experience bullets with strong action verbs (Led, Implemented, Delivered, Expanded) to improve readability and ATS performance.",
    );
  }
  // If action verbs are present, we do NOT suggest adding them

  // ── Skills ────────────────────────────────────────────────────────────────────
  if (!evidence.hasTechnicalSkills && !isExecutive) {
    insights.push(
      "Add a skills section with technical skills, tools, and frameworks relevant to your target roles.",
    );
  } else if (evidence.hasTechnicalSkills && !evidence.hasCategorizedSkills && !isExecutive) {
    insights.push(
      "Organize your skills by category (Technical, Tools, Frameworks, Languages) so recruiters can scan them faster.",
    );
  }

  // ── Education ─────────────────────────────────────────────────────────────────
  if (!evidence.hasEducation && !isExecutive) {
    insights.push(
      "Add your educational background including degree, institution, and graduation year.",
    );
  }
  // For executives, education is optional — don't suggest it

  // ── Projects ─────────────────────────────────────────────────────────────────
  if (!evidence.hasProjects && isJunior) {
    insights.push(
      "Add a projects section to showcase technical work, problem-solving, and hands-on experience.",
    );
  }

  // ── Certifications ────────────────────────────────────────────────────────────
  if (!evidence.hasCertifications && isJunior) {
    insights.push(
      "Add relevant certifications to strengthen your profile for technical or specialized roles.",
    );
  }
  // For executives, certifications are not essential — don't suggest them

  // ── Executive-specific insights ───────────────────────────────────────────────
  if (isExecutive) {
    // These are only added if not already covered by Groq
    insights.push(
      "Consider adding a Key Executive Achievements section near the top to highlight your most impactful outcomes at a glance.",
    );
    insights.push(
      "If targeting board or advisory roles, add or expand board memberships, governance experience, and investor relations activities.",
    );
  }

  return insights;
}

// ─── Filtering ────────────────────────────────────────────────────────────────

/**
 * Removes suggestions that are contradicted by resume evidence.
 * This is the core accuracy filter.
 *
 * @param {string[]} suggestions - Raw suggestion strings
 * @param {object} evidence - Resume evidence object
 * @returns {string[]} Filtered suggestions
 */
export function filterInaccurateSuggestions(suggestions, evidence) {
  return suggestions.filter((suggestion) => {
    const text = safeText(suggestion).toLowerCase();
    if (!text) return false;

    // ── Block suggestions contradicted by evidence ──────────────────────────

    // "Add summary" — blocked if summary exists
    if (evidence.hasSummary && isSuggestionAbout(text, [
      "add.*summary", "add.*profile section", "add.*career objective",
      "include.*summary", "create.*summary", "write.*summary",
      "missing.*summary", "no summary",
    ])) return false;

    // "Add education" — blocked if education exists
    if (evidence.hasEducation && isSuggestionAbout(text, [
      "add.*education", "include.*education", "add.*degree",
      "add.*academic", "educational background",
      "missing.*education", "no education",
    ])) return false;

    // "Add projects" — blocked if projects exist
    if (evidence.hasProjects && isSuggestionAbout(text, [
      "add.*project", "include.*project", "create.*project section",
      "add.*portfolio", "missing.*project", "no project",
    ])) return false;

    // "Add certifications" — blocked if certifications/awards exist
    if (evidence.hasCertifications && isSuggestionAbout(text, [
      "add.*certification", "add.*certificate", "add.*award",
      "include.*certification", "missing.*certification",
      "no certification", "consider.*certification",
    ])) return false;

    // "Use action verbs" — blocked if action verbs already present
    if (evidence.actionVerbsPresent && isSuggestionAbout(text, [
      "use.*action verb", "start.*action verb", "begin.*action verb",
      "add.*action verb", "include.*action verb",
      "use stronger verbs", "use active verbs",
    ])) return false;

    // "Quantify achievements" — blocked if strong metrics already present
    if (evidence.strongMetrics && isSuggestionAbout(text, [
      "quantify.*achievement", "add.*metric", "add.*number",
      "include.*metric", "add.*percentage", "add.*data",
      "use.*number", "measure.*impact", "add.*kpi",
    ])) return false;

    // "Add skills section" — blocked if skills already present
    if (evidence.hasTechnicalSkills && isSuggestionAbout(text, [
      "add.*skills section", "create.*skills section",
      "include.*skills section", "missing.*skills",
    ])) return false;

    return true;
  });
}

/**
 * Checks if a suggestion text matches any of the given patterns.
 *
 * @param {string} text - Lowercased suggestion text
 * @param {string[]} patterns - Array of regex pattern strings
 * @returns {boolean}
 */
function isSuggestionAbout(text, patterns) {
  return patterns.some((pattern) => new RegExp(pattern, "i").test(text));
}

/**
 * Deduplicates insights by normalized content.
 * Removes near-duplicates (same first 60 chars after normalization).
 *
 * @param {string[]} insights
 * @returns {string[]}
 */
function dedupeInsights(insights) {
  const seen = new Set();
  return insights.filter((insight) => {
    const key = safeText(insight).toLowerCase().replace(/\s+/g, " ").slice(0, 60);
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/**
 * Returns true if the resume is already strong across key dimensions.
 *
 * @param {object} evidence
 * @returns {boolean}
 */
function isResumeAlreadyStrong(evidence) {
  return (
    evidence.hasSummary &&
    evidence.hasExperience &&
    evidence.strongMetrics &&
    evidence.actionVerbsPresent &&
    (evidence.hasEducation || evidence.seniority === "executive")
  );
}

// ─── Legacy export (kept for backward compatibility) ──────────────────────────

export function generateResumeSuggestions({
  resumeText = "",
  jobDescription = "",
  resumeAnalysis = null,
  generatedSuggestions = null,
} = {}) {
  // This legacy function is no longer the primary path.
  // getResumeImprovementInsights() is used instead.
  const suggestions = [];

  if (generatedSuggestions?.resumeImprovements?.length) {
    suggestions.push(...generatedSuggestions.resumeImprovements.map(safeText).filter(Boolean));
  }

  return [...new Set(suggestions)].slice(0, 5);
}

export function hasSectionData(structuredResume, section) {
  const evidence = buildResumeEvidence(structuredResume, "");
  const map = {
    hasSummary: evidence.hasSummary,
    hasEducation: evidence.hasEducation,
    hasProjects: evidence.hasProjects,
    hasCertifications: evidence.hasCertifications,
    hasMetrics: evidence.metricsPresent,
    hasActionVerbs: evidence.actionVerbsPresent,
    hasTechnicalSkills: evidence.hasTechnicalSkills,
  };
  return Boolean(map[section]);
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Tries to retrieve raw resume text from localStorage for local validation.
 * Falls back to empty string if not available.
 *
 * @returns {string}
 */
function getRawResumeText() {
  try {
    return localStorage.getItem("APPLYSMART_RESUME_TEXT") || "";
  } catch (_) {
    return "";
  }
}
