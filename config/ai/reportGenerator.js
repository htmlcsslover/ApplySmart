/**
 * reportGenerator.js — Human-readable report generator for Resume Intelligence System
 *
 * Generates comprehensive human reports from structured resume analysis data.
 * Reuses existing render helpers from render.js and adds new report-specific renderers.
 *
 * ARCHITECTURE RULE:
 * - Reuses existing render helpers (safeText, renderBulletList, etc.)
 * - Extends with new renderers for ML features, scores, and analysis sections
 * - Generates recruiter-grade, ATS-grade, and hiring manager perspectives
 * - No DOM manipulation — returns HTML strings for insertion
 */

import { safeText, renderBulletList } from "../ml/render.js";

// ─── Executive Summary ───────────────────────────────────────────────────────────

/**
 * Generates the executive summary section.
 * Combines profile summary, recruiter insights, and overall scores.
 */
export function generateExecutiveSummary(structuredData, scores) {
  const profile = structuredData?.profile || {};
  const recruiterInsights = structuredData?.recruiterInsights || {};
  const mlFeatures = structuredData?.ml_features || {};

  const summary = profile.summary || "";
  const strongestSignals = recruiterInsights.strongestSignals || [];
  const overallScore = scores?.interview_probability || 0;

  if (!summary && strongestSignals.length === 0) return "";

  return `
    <div class="rounded-xl border border-blue-200 bg-blue-50 p-5 dark:border-blue-800 dark:bg-blue-950/30">
      <h3 class="mb-3 text-lg font-bold text-blue-900 dark:text-blue-100">Executive Summary</h3>
      
      ${summary ? `
        <div class="mb-4">
          <p class="text-sm leading-relaxed text-slate-700 dark:text-slate-300">${safeText(summary)}</p>
        </div>
      ` : ""}
      
      ${strongestSignals.length > 0 ? `
        <div class="mb-4">
          <p class="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">Strongest Signals</p>
          <ul class="space-y-1">
            ${strongestSignals.slice(0, 4).map(signal => `
              <li class="flex items-start gap-2 text-sm text-slate-700 dark:text-slate-300">
                <span class="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-blue-500"></span>
                <span>${safeText(signal)}</span>
              </li>
            `).join("")}
          </ul>
        </div>
      ` : ""}
      
      <div class="flex items-center gap-4">
        <div class="flex-1">
          <p class="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">Interview Probability</p>
          <p class="text-2xl font-extrabold text-blue-600 dark:text-blue-400">${overallScore}%</p>
        </div>
        <div class="h-12 w-px bg-slate-300 dark:bg-slate-700"></div>
        <div class="flex-1">
          <p class="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">Years Experience</p>
          <p class="text-2xl font-extrabold text-slate-700 dark:text-slate-300">${mlFeatures.years_experience || 0}</p>
        </div>
      </div>
    </div>
  `;
}

// ─── First Impression ────────────────────────────────────────────────────────────

/**
 * Generates the first impression section from hiring manager perspective.
 */
export function generateFirstImpression(hiringManagerPerspective) {
  const firstImpression = hiringManagerPerspective?.first_impression || "";
  
  if (!firstImpression) return "";

  return `
    <div class="rounded-xl border border-purple-200 bg-purple-50 p-5 dark:border-purple-800 dark:bg-purple-950/30">
      <h3 class="mb-3 text-lg font-bold text-purple-900 dark:text-purple-100">First Impression</h3>
      <p class="text-sm leading-relaxed text-slate-700 dark:text-slate-300">${safeText(firstImpression)}</p>
    </div>
  `;
}

// ─── Strengths & Weaknesses ───────────────────────────────────────────────────────

/**
 * Generates the strengths section combining recruiter insights and ML features.
 */
export function generateStrengths(structuredData, mlFeatures) {
  const recruiterInsights = structuredData?.recruiterInsights || {};
  const hiringManagerPerspective = structuredData?.hiring_manager_perspective || {};
  
  const recruiterStrengths = recruiterInsights.strongestSignals || [];
  const hiringManagerStrengths = hiringManagerPerspective.key_strengths || [];
  const technicalStrengths = recruiterInsights.technicalStrengths || [];
  const leadershipSignals = recruiterInsights.leadershipSignals || [];

  const allStrengths = [
    ...recruiterStrengths.map(s => ({ source: "Recruiter", text: s })),
    ...hiringManagerStrengths.map(s => ({ source: "Hiring Manager", text: s })),
    ...technicalStrengths.map(s => ({ source: "Technical", text: s })),
    ...leadershipSignals.map(s => ({ source: "Leadership", text: s })),
  ];

  if (allStrengths.length === 0) return "";

  return `
    <div class="rounded-xl border border-emerald-200 bg-emerald-50 p-5 dark:border-emerald-800 dark:bg-emerald-950/30">
      <h3 class="mb-3 text-lg font-bold text-emerald-900 dark:text-emerald-100">Strengths</h3>
      <div class="space-y-3">
        ${allStrengths.slice(0, 8).map(strength => `
          <div class="flex items-start gap-3">
            <span class="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500"></span>
            <div class="flex-1">
              <span class="text-xs font-semibold text-emerald-700 dark:text-emerald-300">${safeText(strength.source)}</span>
              <p class="text-sm text-slate-700 dark:text-slate-300">${safeText(strength.text)}</p>
            </div>
          </div>
        `).join("")}
      </div>
    </div>
  `;
}

/**
 * Generates the weaknesses section from recruiter concerns and missing signals.
 */
export function generateWeaknesses(structuredData) {
  const recruiterInsights = structuredData?.recruiterInsights || {};
  const hiringManagerPerspective = structuredData?.hiring_manager_perspective || {};
  const missingSignals = structuredData?.missing_signals || [];
  
  const recruiterConcerns = recruiterInsights.weakestSignals || [];
  const hiringManagerConcerns = hiringManagerPerspective.potential_concerns || [];
  const hiringRisks = recruiterInsights.hiringRisks || [];

  const allWeaknesses = [
    ...recruiterConcerns.map(w => ({ source: "Recruiter", text: w })),
    ...hiringManagerConcerns.map(w => ({ source: "Hiring Manager", text: w })),
    ...hiringRisks.map(w => ({ source: "Risk", text: w })),
    ...missingSignals.map(m => ({ source: "Missing Signal", text: m })),
  ];

  if (allWeaknesses.length === 0) return "";

  return `
    <div class="rounded-xl border border-red-200 bg-red-50 p-5 dark:border-red-800 dark:bg-red-950/30">
      <h3 class="mb-3 text-lg font-bold text-red-900 dark:text-red-100">Areas for Improvement</h3>
      <div class="space-y-3">
        ${allWeaknesses.slice(0, 8).map(weakness => `
          <div class="flex items-start gap-3">
            <span class="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-red-500"></span>
            <div class="flex-1">
              <span class="text-xs font-semibold text-red-700 dark:text-red-300">${safeText(weakness.source)}</span>
              <p class="text-sm text-slate-700 dark:text-slate-300">${safeText(weakness.text)}</p>
            </div>
          </div>
        `).join("")}
      </div>
    </div>
  `;
}

// ─── ATS Analysis ────────────────────────────────────────────────────────────────

/**
 * Generates the ATS analysis section with scores and recommendations.
 */
export function generateAtsAnalysis(atsAnalysis, structuredData) {
  const atsData = structuredData?.ats_analysis || atsAnalysis || {};
  const resumeQuality = structuredData?.resumeQuality || {};

  const keywordCoverage = atsData.keyword_coverage || 0;
  const formattingScore = atsData.formatting_score || 0;
  const sectionCompleteness = atsData.section_completeness || 0;
  const atsWarnings = atsData.ats_warnings || [];
  const atsStrengths = atsData.ats_strengths || [];

  const overallAtsScore = Math.round((keywordCoverage + formattingScore + sectionCompleteness) / 3 * 100);

  return `
    <div class="rounded-xl border border-cyan-200 bg-cyan-50 p-5 dark:border-cyan-800 dark:bg-cyan-950/30">
      <h3 class="mb-4 text-lg font-bold text-cyan-900 dark:text-cyan-100">ATS Analysis</h3>
      
      <div class="mb-4 grid gap-4 sm:grid-cols-3">
        <div>
          <p class="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">Overall Score</p>
          <p class="text-2xl font-extrabold text-cyan-600 dark:text-cyan-400">${overallAtsScore}%</p>
        </div>
        <div>
          <p class="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">Keyword Coverage</p>
          <p class="text-lg font-bold text-slate-700 dark:text-slate-300">${Math.round(keywordCoverage * 100)}%</p>
        </div>
        <div>
          <p class="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">Section Completeness</p>
          <p class="text-lg font-bold text-slate-700 dark:text-slate-300">${Math.round(sectionCompleteness * 100)}%</p>
        </div>
      </div>

      ${atsStrengths.length > 0 ? `
        <div class="mb-4">
          <p class="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">ATS Strengths</p>
          <ul class="space-y-1">
            ${atsStrengths.slice(0, 4).map(strength => `
              <li class="flex items-start gap-2 text-sm text-slate-700 dark:text-slate-300">
                <span class="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-cyan-500"></span>
                <span>${safeText(strength)}</span>
              </li>
            `).join("")}
          </ul>
        </div>
      ` : ""}

      ${atsWarnings.length > 0 ? `
        <div>
          <p class="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">ATS Warnings</p>
          <ul class="space-y-1">
            ${atsWarnings.slice(0, 4).map(warning => `
              <li class="flex items-start gap-2 text-sm text-slate-700 dark:text-slate-300">
                <span class="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500"></span>
                <span>${safeText(warning)}</span>
              </li>
            `).join("")}
          </ul>
        </div>
      ` : ""}
    </div>
  `;
}

// ─── Hiring Manager Perspective ───────────────────────────────────────────────────

/**
 * Generates the hiring manager perspective section.
 */
export function generateHiringManagerPerspective(hiringManagerPerspective) {
  const perspective = hiringManagerPerspective || {};

  const firstImpression = perspective.first_impression || "";
  const keyStrengths = perspective.key_strengths || [];
  const potentialConcerns = perspective.potential_concerns || [];
  const fitAssessment = perspective.fit_assessment || "";

  if (!firstImpression && keyStrengths.length === 0 && potentialConcerns.length === 0 && !fitAssessment) {
    return "";
  }

  return `
    <div class="rounded-xl border border-indigo-200 bg-indigo-50 p-5 dark:border-indigo-800 dark:bg-indigo-950/30">
      <h3 class="mb-4 text-lg font-bold text-indigo-900 dark:text-indigo-100">Hiring Manager Perspective</h3>
      
      ${firstImpression ? `
        <div class="mb-4">
          <p class="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">First Impression</p>
          <p class="text-sm leading-relaxed text-slate-700 dark:text-slate-300">${safeText(firstImpression)}</p>
        </div>
      ` : ""}
      
      ${keyStrengths.length > 0 ? `
        <div class="mb-4">
          <p class="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">Key Strengths</p>
          ${renderBulletList(keyStrengths, 4)}
        </div>
      ` : ""}
      
      ${potentialConcerns.length > 0 ? `
        <div class="mb-4">
          <p class="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">Potential Concerns</p>
          ${renderBulletList(potentialConcerns, 4)}
        </div>
      ` : ""}
      
      ${fitAssessment ? `
        <div>
          <p class="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">Overall Fit Assessment</p>
          <p class="text-sm leading-relaxed text-slate-700 dark:text-slate-300">${safeText(fitAssessment)}</p>
        </div>
      ` : ""}
    </div>
  `;
}

// ─── Bullet Critique ───────────────────────────────────────────────────────────────

/**
 * Generates the bullet critique section with examples and rewrite suggestions.
 */
export function generateBulletCritique(bulletCritique, rewriteSuggestions) {
  const critique = bulletCritique || {};
  const rewrites = rewriteSuggestions || [];

  const strongBullets = critique.strong_bullets || [];
  const weakBullets = critique.weak_bullets || [];
  const critiqueRewrites = critique.rewrite_suggestions || [];

  if (strongBullets.length === 0 && weakBullets.length === 0 && rewrites.length === 0) {
    return "";
  }

  return `
    <div class="rounded-xl border border-amber-200 bg-amber-50 p-5 dark:border-amber-800 dark:bg-amber-950/30">
      <h3 class="mb-4 text-lg font-bold text-amber-900 dark:text-amber-100">Bullet Point Analysis</h3>
      
      ${strongBullets.length > 0 ? `
        <div class="mb-4">
          <p class="mb-2 text-xs font-bold uppercase tracking-wide text-emerald-600 dark:text-emerald-400">Strong Bullets (Examples)</p>
          <ul class="space-y-2">
            ${strongBullets.slice(0, 3).map(bullet => `
              <li class="rounded-lg bg-emerald-100 p-3 text-sm text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">${safeText(bullet)}</li>
            `).join("")}
          </ul>
        </div>
      ` : ""}
      
      ${weakBullets.length > 0 ? `
        <div class="mb-4">
          <p class="mb-2 text-xs font-bold uppercase tracking-wide text-red-600 dark:text-red-400">Bullets Needing Improvement</p>
          <ul class="space-y-2">
            ${weakBullets.slice(0, 3).map(bullet => `
              <li class="rounded-lg bg-red-100 p-3 text-sm text-red-900 dark:bg-red-950/40 dark:text-red-200">${safeText(bullet)}</li>
            `).join("")}
          </ul>
        </div>
      ` : ""}
      
      ${(critiqueRewrites.length > 0 || rewrites.length > 0) ? `
        <div>
          <p class="mb-2 text-xs font-bold uppercase tracking-wide text-blue-600 dark:text-blue-400">Rewrite Suggestions</p>
          <ul class="space-y-2">
            ${[...critiqueRewrites, ...rewrites].slice(0, 5).map(suggestion => `
              <li class="flex items-start gap-2 rounded-lg bg-blue-100 p-3 text-sm text-blue-900 dark:bg-blue-950/40 dark:text-blue-200">
                <span class="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-blue-500"></span>
                <span>${safeText(suggestion)}</span>
              </li>
            `).join("")}
          </ul>
        </div>
      ` : ""}
    </div>
  `;
}

// ─── Missing Signals ──────────────────────────────────────────────────────────────

/**
 * Generates the missing signals section.
 */
export function generateMissingSignals(missingSignals) {
  const signals = Array.isArray(missingSignals) ? missingSignals : [];

  if (signals.length === 0) return "";

  return `
    <div class="rounded-xl border border-slate-200 bg-slate-50 p-5 dark:border-slate-700 dark:bg-slate-950/60">
      <h3 class="mb-3 text-lg font-bold text-slate-900 dark:text-white">Missing Signals</h3>
      <ul class="space-y-2">
        ${signals.slice(0, 8).map(signal => `
          <li class="flex items-start gap-3 text-sm text-slate-700 dark:text-slate-300">
            <span class="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-slate-400"></span>
            <span>${safeText(signal)}</span>
          </li>
        `).join("")}
      </ul>
    </div>
  `;
}

// ─── Final Recommendations ─────────────────────────────────────────────────────────

/**
 * Generates the final recommendations section combining all improvement suggestions.
 */
export function generateFinalRecommendations(structuredData) {
  const suggestions = structuredData?.suggestions || {};
  const featureHints = structuredData?.featureHints || {};
  const resumeQuality = structuredData?.resumeQuality || {};

  const resumeImprovements = suggestions.resumeImprovements || [];
  const accurateInsights = resumeQuality.accurateImprovementInsights || [];
  const rewrittenSummary = featureHints.rewrittenSummary || "";
  const rewrittenBullets = featureHints.rewrittenBulletPoints || [];
  const strongerAchievements = featureHints.strongerAchievementExamples || [];

  const allRecommendations = [
    ...resumeImprovements.map(r => ({ type: "General", text: r })),
    ...accurateInsights.map(i => ({ type: "Insight", text: i })),
    ...strongerAchievements.map(a => ({ type: "Achievement", text: a })),
    ...rewrittenBullets.map(b => ({ type: "Bullet", text: b })),
  ];

  if (allRecommendations.length === 0 && !rewrittenSummary) return "";

  return `
    <div class="rounded-xl border border-violet-200 bg-violet-50 p-5 dark:border-violet-800 dark:bg-violet-950/30">
      <h3 class="mb-4 text-lg font-bold text-violet-900 dark:text-violet-100">Final Recommendations</h3>
      
      ${rewrittenSummary ? `
        <div class="mb-4">
          <p class="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">Suggested Summary Rewrite</p>
          <div class="rounded-lg bg-white p-3 text-sm text-slate-700 dark:bg-slate-900 dark:text-slate-300">${safeText(rewrittenSummary)}</div>
        </div>
      ` : ""}
      
      ${allRecommendations.length > 0 ? `
        <div>
          <p class="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">Priority Improvements</p>
          <div class="space-y-2">
            ${allRecommendations.slice(0, 10).map(rec => `
              <div class="flex items-start gap-3 rounded-lg bg-white p-3 dark:bg-slate-900">
                <span class="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-violet-500"></span>
                <div class="flex-1">
                  <span class="text-xs font-semibold text-violet-700 dark:text-violet-300">${safeText(rec.type)}</span>
                  <p class="text-sm text-slate-700 dark:text-slate-300">${safeText(rec.text)}</p>
                </div>
              </div>
            `).join("")}
          </div>
        </div>
      ` : ""}
    </div>
  `;
}

// ─── Complete Report Generator ─────────────────────────────────────────────────────

/**
 * Generates a complete human-readable report from structured resume data.
 * Combines all sections into a comprehensive analysis report.
 *
 * @param {object} structuredData - Normalized Groq structured resume
 * @returns {string} Complete HTML report
 */
export function generateCompleteReport(structuredData) {
  if (!structuredData) return "";

  const scores = structuredData?.scores || {};
  const mlFeatures = structuredData?.ml_features || {};
  const hiringManagerPerspective = structuredData?.hiring_manager_perspective || {};
  const bulletCritique = structuredData?.bullet_critique || {};
  const missingSignals = structuredData?.missing_signals || [];
  const rewriteSuggestions = structuredData?.rewrite_suggestions || [];

  return `
    <div class="space-y-6">
      ${generateExecutiveSummary(structuredData, scores)}
      ${generateFirstImpression(hiringManagerPerspective)}
      ${generateStrengths(structuredData, mlFeatures)}
      ${generateWeaknesses(structuredData)}
      ${generateAtsAnalysis(null, structuredData)}
      ${generateHiringManagerPerspective(hiringManagerPerspective)}
      ${generateBulletCritique(bulletCritique, rewriteSuggestions)}
      ${generateMissingSignals(missingSignals)}
      ${generateFinalRecommendations(structuredData)}
    </div>
  `;
}

// ─── Helper function for HTML escaping ─────────────────────────────────────────────

function esc(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}
