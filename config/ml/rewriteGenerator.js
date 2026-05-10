/**
 * rewriteGenerator.js — Resume Rewrite Generation
 *
 * Stores, retrieves, and applies Groq-generated resume rewrites.
 * Groq may generate rewrites. This module stores and renders them.
 *
 * ARCHITECTURE RULE:
 * - Groq generates rewrite content (semantic understanding).
 * - This module stores, normalizes, dedupes, and renders rewrites (ML layer).
 * - No Groq calls here.
 *
 * LocalStorage key: APPLYSMART_RESUME_REWRITES
 */

const REWRITES_KEY = "APPLYSMART_RESUME_REWRITES";

/**
 * Extracts and normalizes rewrite data from Groq structured output.
 * Groq may include rewrites in recruiterInsights.featureHints or suggestions.
 *
 * @param {object} structuredResume - Normalized Groq structured resume
 * @returns {object} Normalized rewrite object
 */
export function extractRewrites(structuredResume) {
  if (!structuredResume) return buildEmptyRewrites();

  const recruiterInsights = structuredResume.recruiterInsights || {};
  const featureHints = structuredResume.featureHints || {};
  const suggestions = structuredResume.suggestions || {};

  return {
    rewrittenSummary: extractRewrittenSummary(structuredResume, recruiterInsights, featureHints),
    rewrittenBulletPoints: extractRewrittenBullets(recruiterInsights, featureHints),
    strongerAchievementExamples: extractAchievementExamples(structuredResume, featureHints),
    strongerProjectDescriptions: extractProjectDescriptions(structuredResume, featureHints),
    atsOptimizedPhrases: extractAtsOptimizedPhrases(structuredResume, featureHints),
  };
}

/**
 * Saves rewrites to localStorage.
 * @param {object} rewrites
 */
export function saveRewrites(rewrites) {
  try {
    localStorage.setItem(REWRITES_KEY, JSON.stringify({
      rewrites,
      savedAt: new Date().toISOString(),
    }));
  } catch (_) {}
}

/**
 * Retrieves saved rewrites.
 * @returns {object|null}
 */
export function getRewrites() {
  try {
    const raw = localStorage.getItem(REWRITES_KEY);
    return raw ? JSON.parse(raw)?.rewrites || null : null;
  } catch (_) {
    return null;
  }
}

/**
 * Generates a stronger version of an experience bullet using local ML patterns.
 * Used when Groq rewrites are not available.
 *
 * @param {string} bullet - Original bullet text
 * @param {string[]} metrics - Available metrics from the resume
 * @returns {string} Strengthened bullet
 */
export function strengthenBullet(bullet, metrics = []) {
  const text = String(bullet || "").trim();
  if (!text) return text;

  // Already has a metric — return as-is
  if (/\d+%|\$\d|\d+\s*(users?|clients?|employees?)/.test(text)) return text;

  // Suggest adding a metric if available
  if (metrics.length > 0) {
    return `${text} (consider adding: ${metrics[0]})`;
  }

  return text;
}

// ─── Extraction helpers ───────────────────────────────────────────────────────

function extractRewrittenSummary(structuredResume, recruiterInsights, featureHints) {
  // Check if Groq provided a rewritten summary
  const rewrite = featureHints.rewrittenSummary || recruiterInsights.rewrittenSummary;
  if (rewrite && String(rewrite).length > 30) return String(rewrite).trim();

  // Fall back to the existing profile summary
  return String(structuredResume.profile?.summary || "").trim();
}

function extractRewrittenBullets(recruiterInsights, featureHints) {
  const bullets = featureHints.rewrittenBulletPoints || recruiterInsights.rewrittenBulletPoints || [];
  if (!Array.isArray(bullets)) return [];
  return bullets.map((b) => String(b || "").trim()).filter(Boolean);
}

function extractAchievementExamples(structuredResume, featureHints) {
  const fromHints = featureHints.strongerAchievementExamples || [];
  if (Array.isArray(fromHints) && fromHints.length > 0) {
    return fromHints.map((a) => String(a || "").trim()).filter(Boolean);
  }

  // Extract existing achievements from experience
  const achievements = (structuredResume.experience || [])
    .flatMap((e) => e.achievements || e.achievementsMetrics || [])
    .map((a) => String(a || "").trim())
    .filter(Boolean);

  return [...new Set(achievements)].slice(0, 5);
}

function extractProjectDescriptions(structuredResume, featureHints) {
  const fromHints = featureHints.strongerProjectDescriptions || [];
  if (Array.isArray(fromHints) && fromHints.length > 0) {
    return fromHints.map((p) => String(p || "").trim()).filter(Boolean);
  }

  // Extract existing project descriptions
  return (structuredResume.projects || [])
    .map((p) => String(p.description || "").trim())
    .filter(Boolean)
    .slice(0, 3);
}

function extractAtsOptimizedPhrases(structuredResume, featureHints) {
  const fromHints = featureHints.atsOptimizedPhrases || [];
  if (Array.isArray(fromHints) && fromHints.length > 0) {
    return fromHints.map((p) => String(p || "").trim()).filter(Boolean);
  }

  // Generate from skills
  const skills = structuredResume.skills || {};
  const allSkills = [];
  for (const arr of Object.values(skills)) {
    if (Array.isArray(arr)) allSkills.push(...arr);
  }

  return [...new Set(allSkills.filter(Boolean))].slice(0, 10);
}

function buildEmptyRewrites() {
  return {
    rewrittenSummary: "",
    rewrittenBulletPoints: [],
    strongerAchievementExamples: [],
    strongerProjectDescriptions: [],
    atsOptimizedPhrases: [],
  };
}
