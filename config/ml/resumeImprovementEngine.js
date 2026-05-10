/**
 * resumeImprovementEngine.js — Evidence-Based Resume Improvement Engine
 *
 * Generates accurate, seniority-aware resume improvement suggestions.
 * Never suggests adding sections that already exist.
 * Never gives generic advice blindly.
 *
 * ARCHITECTURE RULE:
 * - Groq provides resumeQuality flags and raw suggestions.
 * - This module validates, filters, and enriches those suggestions.
 * - All improvements are evidence-based.
 *
 * LocalStorage key: APPLYSMART_RESUME_IMPROVEMENTS
 */

import {
  hasSummarySection,
  hasEducationSection,
  hasProjectsSection,
  hasCertificationsSection,
  hasMetrics,
  hasStrongMetrics,
  hasActionVerbs,
  detectSeniorityLevel,
  getMetricExamples,
} from "./textProcessor.js";

const IMPROVEMENTS_KEY = "APPLYSMART_RESUME_IMPROVEMENTS";

/**
 * Generates accurate, evidence-based resume improvement insights.
 *
 * @param {object} structuredResume - Normalized Groq structured resume
 * @param {object} featureVector - Computed feature vector
 * @param {string} rawText - Raw resume text
 * @returns {string[]} Array of improvement insight strings (max 5)
 */
export function generateResumeImprovements(structuredResume, featureVector, rawText = "") {
  if (!structuredResume) return [];

  const fv = featureVector || {};
  const seniority = detectSeniorityLevel(structuredResume, rawText);
  const quality = structuredResume.resumeQuality || {};
  const experience = structuredResume.experience || [];

  // Collect candidates from Groq and local ML
  const candidates = [
    ...getGroqInsights(structuredResume),
    ...generateLocalInsights(structuredResume, fv, seniority, rawText, quality, experience),
  ];

  // Filter out inaccurate suggestions
  const evidence = buildEvidence(structuredResume, rawText, quality);
  const filtered = filterInaccurate(candidates, evidence);

  // Dedupe and limit
  return dedupeInsights(filtered).slice(0, 5);
}

/**
 * Saves improvements to localStorage.
 * @param {object} improvements
 */
export function saveResumeImprovements(improvements) {
  try {
    localStorage.setItem(IMPROVEMENTS_KEY, JSON.stringify({
      improvements,
      savedAt: new Date().toISOString(),
    }));
  } catch (_) {}
}

/**
 * Retrieves saved improvements.
 * @returns {string[]|null}
 */
export function getSavedResumeImprovements() {
  try {
    const raw = localStorage.getItem(IMPROVEMENTS_KEY);
    return raw ? JSON.parse(raw)?.improvements || null : null;
  } catch (_) {
    return null;
  }
}

// ─── Insight sources ──────────────────────────────────────────────────────────

function getGroqInsights(structuredResume) {
  const insights = [
    ...(structuredResume.resumeQuality?.accurateImprovementInsights || []),
    ...(structuredResume.suggestions?.resumeImprovements || []),
    ...(structuredResume.suggestions?.resumeImprovementInsights || []),
  ];
  return insights.map((s) => String(s || "").trim()).filter(Boolean);
}

function generateLocalInsights(structuredResume, fv, seniority, rawText, quality, experience) {
  const insights = [];
  const isExecutive = seniority === "executive";
  const isSenior = seniority === "senior";
  const isJunior = seniority === "junior";

  // ── Summary ──────────────────────────────────────────────────────────────────
  if (!hasSummarySection(structuredResume, rawText)) {
    if (isExecutive) {
      insights.push("Add an executive summary that highlights your leadership scale, transformation outcomes, and strategic impact.");
    } else if (isJunior) {
      insights.push("Add a brief professional summary (2-3 sentences) that highlights your skills and career direction.");
    } else {
      insights.push("Add a professional summary that clearly communicates your value proposition and target role.");
    }
  } else if (String(structuredResume.profile?.summary || "").length < 80) {
    if (isExecutive) {
      insights.push("Your executive summary is present but brief. Expand it to highlight transformation outcomes, leadership scale, and strategic direction.");
    } else {
      insights.push("Your summary is present but brief. Expand it to clearly communicate your unique value and target role.");
    }
  }

  // ── Metrics ───────────────────────────────────────────────────────────────────
  if (!hasMetrics(rawText)) {
    if (isExecutive) {
      insights.push("Add quantifiable business outcomes — revenue impact, cost savings, team scale, market expansion, or growth percentages.");
    } else {
      insights.push("Add measurable outcomes to experience bullets — percentages, time saved, volume handled, users supported, or project count.");
    }
  } else if (hasStrongMetrics(rawText)) {
    const expWithoutAch = experience.filter((e) => (e.achievements || []).length === 0).length;
    if (expWithoutAch > 0) {
      const examples = getMetricExamples(rawText);
      insights.push(
        `Metrics are already strong${examples.length > 0 ? ` (e.g. ${examples.slice(0, 2).join(", ")})` : ""}. Strengthen the ${expWithoutAch} role${expWithoutAch > 1 ? "s" : ""} that still lack quantified business impact.`
      );
    }
  }

  // ── Action verbs ──────────────────────────────────────────────────────────────
  if (!hasActionVerbs(rawText)) {
    insights.push("Start experience bullets with strong action verbs (Led, Implemented, Delivered, Expanded) to improve readability and ATS performance.");
  }

  // ── Executive-specific ────────────────────────────────────────────────────────
  if (isExecutive) {
    if ((fv.leadershipStrength || 0) < 0.50) {
      insights.push("Add or expand board memberships, governance experience, and investor relations activities to strengthen executive positioning.");
    }
    if ((fv.businessImpactSignal || 0) < 0.50) {
      insights.push("Strengthen transformation outcomes — add enterprise-scale impact, M&A activity, or market expansion evidence.");
    }
  }

  // ── Junior-specific ───────────────────────────────────────────────────────────
  if (isJunior) {
    if (!hasProjectsSection(structuredResume, rawText)) {
      insights.push("Add a projects section to showcase technical work, problem-solving, and hands-on experience.");
    }
    if (!hasCertificationsSection(structuredResume, rawText)) {
      insights.push("Add relevant certifications to strengthen your profile for technical or specialized roles.");
    }
  }

  // ── Skills ────────────────────────────────────────────────────────────────────
  const allSkills = extractAllSkills(structuredResume);
  if (allSkills.length < 5 && !isExecutive) {
    insights.push("Add a skills section with technical skills, tools, and frameworks relevant to your target roles.");
  }

  return insights;
}

// ─── Filtering ────────────────────────────────────────────────────────────────

function buildEvidence(structuredResume, rawText, quality) {
  return {
    hasSummary: hasSummarySection(structuredResume, rawText),
    hasEducation: hasEducationSection(structuredResume, rawText),
    hasProjects: hasProjectsSection(structuredResume, rawText),
    hasCertifications: hasCertificationsSection(structuredResume, rawText),
    hasMetrics: hasMetrics(rawText),
    hasStrongMetrics: hasStrongMetrics(rawText),
    hasActionVerbs: hasActionVerbs(rawText),
    hasSkills: extractAllSkills(structuredResume).length > 0,
  };
}

function filterInaccurate(suggestions, evidence) {
  return suggestions.filter((suggestion) => {
    const text = String(suggestion || "").toLowerCase();
    if (!text) return false;

    if (evidence.hasSummary && /add.*summary|include.*summary|missing.*summary|no summary/.test(text)) return false;
    if (evidence.hasEducation && /add.*education|include.*education|missing.*education/.test(text)) return false;
    if (evidence.hasProjects && /add.*project|include.*project|missing.*project/.test(text)) return false;
    if (evidence.hasCertifications && /add.*certification|add.*certificate|add.*award/.test(text)) return false;
    if (evidence.hasActionVerbs && /use.*action verb|start.*action verb|add.*action verb/.test(text)) return false;
    if (evidence.hasStrongMetrics && /quantify.*achievement|add.*metric|add.*number|add.*percentage/.test(text)) return false;
    if (evidence.hasSkills && /add.*skills section|create.*skills section/.test(text)) return false;

    return true;
  });
}

function dedupeInsights(insights) {
  const seen = new Set();
  return insights.filter((insight) => {
    const key = String(insight || "").toLowerCase().replace(/\s+/g, " ").slice(0, 60);
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function extractAllSkills(structuredResume) {
  const skills = structuredResume.skills || {};
  const all = [];
  for (const arr of Object.values(skills)) {
    if (Array.isArray(arr)) all.push(...arr);
  }
  return [...new Set(all.filter(Boolean))];
}
