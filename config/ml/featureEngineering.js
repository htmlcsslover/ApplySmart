/**
 * featureEngineering.js — Candidate Feature Engineering Layer
 *
 * ARCHITECTURE RULE:
 * - Groq handles semantic understanding (tokenization, attention, extraction).
 * - This module handles feature engineering: converting Groq's structured output
 *   into normalized numerical signals that the ML ranking and scoring layers use.
 * - Extended with ML training features for predictive modeling.
 *
 * Feature vectors are 0.0 → 1.0 normalized scores.
 * They are derived ONLY from actual resume evidence — never invented.
 *
 * LocalStorage key: APPLYSMART_FEATURE_VECTOR
 */

import { normalizeText } from "./textProcessor.js";

const FEATURE_VECTOR_KEY = "APPLYSMART_FEATURE_VECTOR";
const ML_PREDICTIONS_KEY = "APPLYSMART_ML_PREDICTIONS";

// ─── Skill domain keyword maps ────────────────────────────────────────────────

const FRONTEND_KEYWORDS = [
  "html", "css", "javascript", "typescript", "react", "vue", "angular",
  "svelte", "tailwind", "bootstrap", "sass", "scss", "webpack", "vite",
  "next.js", "nuxt", "gatsby", "responsive design", "accessibility", "wcag",
  "ui", "ux", "figma", "storybook", "jest", "cypress", "playwright",
];

const BACKEND_KEYWORDS = [
  "node", "express", "fastapi", "django", "flask", "spring", "rails",
  "laravel", "php", "python", "java", "go", "rust", "c#", ".net",
  "rest", "graphql", "grpc", "api", "microservices", "sql", "postgres",
  "mysql", "mongodb", "redis", "kafka", "rabbitmq", "nginx", "apache",
];

const UIUX_KEYWORDS = [
  "figma", "sketch", "adobe xd", "invision", "zeplin", "prototyping",
  "wireframing", "user research", "usability testing", "design systems",
  "interaction design", "information architecture", "ux writing",
  "accessibility", "user flows", "personas", "journey mapping",
];

const CLOUD_KEYWORDS = [
  "aws", "azure", "gcp", "google cloud", "kubernetes", "docker",
  "terraform", "ansible", "ci/cd", "devops", "jenkins", "github actions",
  "cloudformation", "lambda", "s3", "ec2", "rds", "serverless",
  "infrastructure as code", "helm", "istio", "prometheus", "grafana",
];

const AI_KEYWORDS = [
  "machine learning", "deep learning", "neural network", "nlp",
  "natural language processing", "computer vision", "tensorflow", "pytorch",
  "scikit-learn", "pandas", "numpy", "data science", "llm", "gpt",
  "transformers", "hugging face", "langchain", "rag", "embeddings",
  "reinforcement learning", "generative ai", "prompt engineering",
];

const LEADERSHIP_KEYWORDS = [
  "led", "managed", "directed", "oversaw", "supervised", "mentored",
  "coached", "hired", "built team", "team of", "reports", "headcount",
  "vp", "director", "head of", "chief", "president", "founder",
  "executive", "c-suite", "board", "stakeholder", "cross-functional",
];

const COMMUNICATION_KEYWORDS = [
  "presented", "communicated", "collaborated", "negotiated", "facilitated",
  "stakeholder", "executive", "board", "client", "customer", "partner",
  "vendor", "cross-functional", "alignment", "consensus", "briefed",
  "reported to", "liaison", "spokesperson",
];

const BUSINESS_IMPACT_KEYWORDS = [
  "revenue", "profit", "cost", "savings", "roi", "growth", "market share",
  "acquisition", "retention", "churn", "conversion", "pipeline", "quota",
  "budget", "p&l", "ebitda", "arr", "mrr", "kpi", "okr", "nps",
];

const INNOVATION_KEYWORDS = [
  "launched", "pioneered", "invented", "patented", "created", "built",
  "designed", "architected", "founded", "established", "introduced",
  "transformed", "disrupted", "innovated", "first", "new", "novel",
];

const OWNERSHIP_KEYWORDS = [
  "owned", "responsible for", "accountable", "drove", "spearheaded",
  "championed", "led initiative", "end-to-end", "full ownership",
  "delivered", "shipped", "launched", "completed", "achieved",
];

const TEAMWORK_KEYWORDS = [
  "collaborated", "partnered", "worked with", "team", "cross-functional",
  "coordinated", "aligned", "supported", "contributed", "participated",
  "joint", "shared", "collective", "together",
];

const GROWTH_KEYWORDS = [
  "promoted", "advanced", "progressed", "grew", "expanded role",
  "increased responsibility", "took on", "additional scope",
  "fast-tracked", "accelerated", "exceeded", "outperformed",
];

// ─── Main feature vector generator ───────────────────────────────────────────

/**
 * Generates a normalized candidate feature vector from structured resume data.
 * All scores are 0.0 → 1.0.
 *
 * @param {object} structuredResume - Normalized Groq structured resume
 * @returns {object} Feature vector with 22 normalized signals
 */
export function generateCandidateFeatureVector(structuredResume) {
  if (!structuredResume) return buildEmptyFeatureVector();

  const rawText = getRawText(structuredResume);
  const allSkills = extractAllSkills(structuredResume);
  const experience = structuredResume.experience || [];
  const achievements = extractAllAchievements(experience);
  const profile = structuredResume.profile || {};

  const vector = {
    // ── Experience ──────────────────────────────────────────────────────────
    yearsExperience: computeYearsExperience(profile, experience),

    // ── Skill counts ────────────────────────────────────────────────────────
    technicalSkillCount: clamp(allSkills.length / 30),

    // ── Domain strengths ────────────────────────────────────────────────────
    frontendStrength: domainScore(rawText, allSkills, FRONTEND_KEYWORDS),
    backendStrength: domainScore(rawText, allSkills, BACKEND_KEYWORDS),
    uiuxStrength: domainScore(rawText, allSkills, UIUX_KEYWORDS),
    cloudStrength: domainScore(rawText, allSkills, CLOUD_KEYWORDS),
    aiStrength: domainScore(rawText, allSkills, AI_KEYWORDS),

    // ── Soft signals ────────────────────────────────────────────────────────
    leadershipStrength: signalScore(rawText, LEADERSHIP_KEYWORDS),
    communicationStrength: signalScore(rawText, COMMUNICATION_KEYWORDS),
    teamworkSignal: signalScore(rawText, TEAMWORK_KEYWORDS),
    ownershipSignal: signalScore(rawText, OWNERSHIP_KEYWORDS),
    innovationSignal: signalScore(rawText, INNOVATION_KEYWORDS),
    businessImpactSignal: signalScore(rawText, BUSINESS_IMPACT_KEYWORDS),
    growthSignal: signalScore(rawText, GROWTH_KEYWORDS),

    // ── Quality signals ──────────────────────────────────────────────────────
    projectComplexity: computeProjectComplexity(structuredResume),
    metricDensity: computeMetricDensity(rawText, achievements),
    atsScore: computeAtsSignal(structuredResume, rawText),
    resumeReadability: computeReadabilitySignal(structuredResume),
    careerConsistency: computeCareerConsistency(experience),
    seniorityScore: computeSeniorityScore(profile, rawText),
    recruiterConfidence: 0, // computed last
    technicalDepthSignal: 0, // computed last
  };

  // Derived signals
  vector.technicalDepthSignal = clamp(
    (vector.frontendStrength + vector.backendStrength + vector.cloudStrength + vector.aiStrength) / 4
  );
  vector.recruiterConfidence = clamp(
    (vector.metricDensity * 0.25) +
    (vector.seniorityScore * 0.20) +
    (vector.careerConsistency * 0.15) +
    (vector.atsScore * 0.15) +
    (vector.leadershipStrength * 0.10) +
    (vector.technicalDepthSignal * 0.10) +
    (vector.resumeReadability * 0.05)
  );

  return vector;
}

/**
 * Saves the feature vector to localStorage.
 * @param {object} vector
 */
export function saveFeatureVector(vector) {
  try {
    localStorage.setItem(FEATURE_VECTOR_KEY, JSON.stringify({
      vector,
      savedAt: new Date().toISOString(),
    }));
  } catch (_) {}
}

/**
 * Retrieves the saved feature vector.
 * @returns {object|null}
 */
export function getFeatureVector() {
  try {
    const raw = localStorage.getItem(FEATURE_VECTOR_KEY);
    return raw ? JSON.parse(raw)?.vector || null : null;
  } catch (_) {
    return null;
  }
}

// ─── ML Training Features & Predictions ───────────────────────────────────────────

/**
 * Computes ML training predictions from feature vector.
 * These are local ML predictions that complement Groq's predictions.
 *
 * @param {object} featureVector - Computed feature vector
 * @param {object} groqScores - Scores from Groq (if available)
 * @returns {object} ML predictions object
 */
export function computeMlPredictions(featureVector, groqScores = {}) {
  if (!featureVector) return buildEmptyMlPredictions();

  const fv = featureVector;

  // Compute interview probability based on multiple signals
  const interviewProbability = clamp100(
    (fv.metricDensity * 30) +
    (fv.resumeReadability * 20) +
    (fv.seniorityScore * 15) +
    (fv.technicalDepthSignal * 15) +
    (fv.leadershipStrength * 10) +
    (fv.careerConsistency * 10)
  );

  // Compute ATS pass probability
  const atsPassProbability = clamp100(
    (fv.atsScore * 40) +
    (fv.resumeReadability * 25) +
    (fv.technicalSkillCount * 20) +
    (fv.actionVerbStrength * 15)
  );

  // Compute shortlist probability
  const shortlistProbability = clamp100(
    (fv.recruiterConfidence * 35) +
    (fv.metricDensity * 25) +
    (fv.technicalDepthSignal * 20) +
    (fv.seniorityScore * 20)
  );

  // Compute recruiter interest score
  const recruiterInterestScore = clamp100(
    (fv.recruiterConfidence * 40) +
    (fv.businessImpactSignal * 25) +
    (fv.leadershipStrength * 20) +
    (fv.communicationStrength * 15)
  );

  // Compute resume quality percentile (estimated)
  const resumeQualityPercentile = clamp100(
    (fv.recruiterConfidence * 35) +
    (fv.metricDensity * 25) +
    (fv.atsScore * 20) +
    (fv.technicalDepthSignal * 20)
  );

  // Compute job match score (general, without specific job)
  const jobMatchScore = clamp100(
    (fv.technicalDepthSignal * 30) +
    (fv.recruiterConfidence * 25) +
    (fv.seniorityScore * 20) +
    (fv.careerConsistency * 15) +
    (fv.businessImpactSignal * 10)
  );

  // Blend with Groq scores if available (weighted average: 60% local ML, 40% Groq)
  const finalInterviewProb = groqScores.interview_probability !== undefined
    ? clamp100((interviewProbability * 0.6) + (groqScores.interview_probability * 0.4))
    : interviewProbability;

  const finalAtsPassProb = groqScores.ats_pass_probability !== undefined
    ? clamp100((atsPassProbability * 0.6) + (groqScores.ats_pass_probability * 0.4))
    : atsPassProbability;

  const finalShortlistProb = groqScores.shortlist_probability !== undefined
    ? clamp100((shortlistProbability * 0.6) + (groqScores.shortlist_probability * 0.4))
    : shortlistProbability;

  const finalRecruiterInterest = groqScores.recruiter_interest_score !== undefined
    ? clamp100((recruiterInterestScore * 0.6) + (groqScores.recruiter_interest_score * 0.4))
    : recruiterInterestScore;

  const finalQualityPercentile = groqScores.resume_quality_percentile !== undefined
    ? clamp100((resumeQualityPercentile * 0.6) + (groqScores.resume_quality_percentile * 0.4))
    : resumeQualityPercentile;

  const finalJobMatchScore = groqScores.job_match_score !== undefined
    ? clamp100((jobMatchScore * 0.6) + (groqScores.job_match_score * 0.4))
    : jobMatchScore;

  return {
    interview_probability: Math.round(finalInterviewProb),
    ats_pass_probability: Math.round(finalAtsPassProb),
    shortlist_probability: Math.round(finalShortlistProb),
    recruiter_interest_score: Math.round(finalRecruiterInterest),
    resume_quality_percentile: Math.round(finalQualityPercentile),
    job_match_score: Math.round(finalJobMatchScore),
    // Store local ML predictions separately for training data
    local_ml: {
      interview_probability: Math.round(interviewProbability),
      ats_pass_probability: Math.round(atsPassProbability),
      shortlist_probability: Math.round(shortlistProbability),
      recruiter_interest_score: Math.round(recruiterInterestScore),
      resume_quality_percentile: Math.round(resumeQualityPercentile),
      job_match_score: Math.round(jobMatchScore),
    },
    // Store Groq predictions separately
    groq_predictions: groqScores,
  };
}

/**
 * Saves ML predictions to localStorage.
 * @param {object} predictions
 */
export function saveMlPredictions(predictions) {
  try {
    localStorage.setItem(ML_PREDICTIONS_KEY, JSON.stringify({
      predictions,
      savedAt: new Date().toISOString(),
    }));
  } catch (_) {}
}

/**
 * Retrieves saved ML predictions.
 * @returns {object|null}
 */
export function getMlPredictions() {
  try {
    const raw = localStorage.getItem(ML_PREDICTIONS_KEY);
    return raw ? JSON.parse(raw)?.predictions || null : null;
  } catch (_) {
    return null;
  }
}

/**
 * Builds training dataset row from structured resume and feature vector.
 * This is used for ML model training.
 *
 * @param {object} structuredResume - Normalized Groq structured resume
 * @param {object} featureVector - Computed feature vector
 * @param {object} predictions - ML predictions
 * @param {object} outcome - Actual outcome (if available for training)
 * @returns {object} Training data row
 */
export function buildTrainingDataRow(structuredResume, featureVector, predictions, outcome = null) {
  return {
    // Feature vector (22 signals)
    features: featureVector,
    // Predictions (6 scores)
    predictions: predictions,
    // Actual outcome (for supervised learning)
    outcome: outcome,
    // Metadata
    resume_hash: structuredResume._hash || null,
    timestamp: new Date().toISOString(),
    model_version: "v1.0",
    prompt_version: "v2.0",
  };
}

// ─── Computation helpers ──────────────────────────────────────────────────────

function computeYearsExperience(profile, experience) {
  // Try profile field first
  const yearsStr = String(profile.yearsOfExperience || "");
  const yearsMatch = yearsStr.match(/(\d+)/);
  if (yearsMatch) {
    return clamp(parseInt(yearsMatch[1]) / 25); // normalize to 25-year max
  }

  // Estimate from experience dates
  if (experience.length === 0) return 0;

  let totalMonths = 0;
  for (const exp of experience) {
    const dates = String(exp.employmentDates || "");
    const years = dates.match(/\d{4}/g);
    if (years && years.length >= 2) {
      const start = parseInt(years[0]);
      const end = years[years.length - 1].toLowerCase() === "present"
        ? new Date().getFullYear()
        : parseInt(years[years.length - 1]);
      totalMonths += Math.max(0, (end - start) * 12);
    }
  }

  return clamp(totalMonths / (25 * 12));
}

function domainScore(rawText, allSkills, keywords) {
  const text = rawText.toLowerCase();
  const skillsLower = allSkills.map((s) => s.toLowerCase());
  let matches = 0;

  for (const kw of keywords) {
    if (text.includes(kw) || skillsLower.some((s) => s.includes(kw) || kw.includes(s))) {
      matches++;
    }
  }

  return clamp(matches / Math.max(keywords.length * 0.3, 1));
}

function signalScore(rawText, keywords) {
  const text = rawText.toLowerCase();
  let matches = 0;
  for (const kw of keywords) {
    if (text.includes(kw.toLowerCase())) matches++;
  }
  return clamp(matches / Math.max(keywords.length * 0.25, 1));
}

function computeProjectComplexity(structuredResume) {
  const projects = structuredResume.projects || [];
  if (projects.length === 0) return 0;

  let score = 0;
  for (const proj of projects) {
    const techCount = (proj.technologies || []).length;
    const hasOutcomes = (proj.outcomes || []).length > 0;
    const descLength = String(proj.description || "").length;
    score += clamp(techCount / 8) * 0.4;
    score += hasOutcomes ? 0.3 : 0;
    score += clamp(descLength / 200) * 0.3;
  }

  return clamp(score / projects.length);
}

function computeMetricDensity(rawText, achievements) {
  const METRIC_PATTERNS = [
    /\d+(\.\d+)?%/g,
    /\$\s*\d[\d,]*(\.\d+)?\s*(b|m|k|billion|million|thousand)?/gi,
    /\d[\d,]+\s*\+?\s*(employees?|users?|clients?|countries)/gi,
    /\b(doubled|tripled|10x|5x|2x)\b/gi,
  ];

  let totalMatches = 0;
  for (const pattern of METRIC_PATTERNS) {
    const matches = rawText.match(pattern) || [];
    totalMatches += matches.length;
  }

  // Also count achievements array items
  totalMatches += achievements.length;

  return clamp(totalMatches / 20); // normalize to 20 metrics max
}

function computeAtsSignal(structuredResume, rawText) {
  let score = 0;
  const quality = structuredResume.resumeQuality || {};

  if (quality.hasSummary) score += 0.15;
  if (quality.hasEducation) score += 0.10;
  if (quality.hasProjects) score += 0.10;
  if (quality.hasCertifications) score += 0.10;
  if (quality.hasMetrics) score += 0.20;
  if (quality.hasActionVerbs) score += 0.15;

  const allSkills = extractAllSkills(structuredResume);
  score += clamp(allSkills.length / 20) * 0.20;

  return clamp(score);
}

function computeReadabilitySignal(structuredResume) {
  let score = 0;
  const experience = structuredResume.experience || [];

  // Has descriptions
  const withDesc = experience.filter((e) => String(e.description || "").length > 20).length;
  score += clamp(withDesc / Math.max(experience.length, 1)) * 0.30;

  // Has responsibilities
  const withResp = experience.filter((e) => (e.responsibilities || []).length > 0).length;
  score += clamp(withResp / Math.max(experience.length, 1)) * 0.25;

  // Has achievements
  const withAch = experience.filter((e) => (e.achievements || []).length > 0).length;
  score += clamp(withAch / Math.max(experience.length, 1)) * 0.25;

  // Profile summary exists
  const summary = String(structuredResume.profile?.summary || "");
  if (summary.length > 50) score += 0.20;

  return clamp(score);
}

function computeCareerConsistency(experience) {
  if (experience.length <= 1) return experience.length === 1 ? 0.7 : 0;

  // Check for date gaps
  const dates = experience
    .map((e) => {
      const match = String(e.employmentDates || "").match(/\d{4}/g);
      return match ? match.map(Number) : null;
    })
    .filter(Boolean);

  if (dates.length < 2) return 0.6;

  let gapYears = 0;
  for (let i = 0; i < dates.length - 1; i++) {
    const endYear = dates[i][dates[i].length - 1];
    const startYear = dates[i + 1][0];
    const gap = startYear - endYear;
    if (gap > 1) gapYears += gap;
  }

  return clamp(1 - gapYears / 10);
}

function computeSeniorityScore(profile, rawText) {
  const seniority = String(profile.seniorityLevel || "").toLowerCase();
  const seniorityMap = {
    "executive": 1.0,
    "principal": 0.85,
    "lead": 0.75,
    "senior": 0.65,
    "mid-level": 0.50,
    "junior": 0.30,
    "entry-level": 0.15,
  };

  if (seniorityMap[seniority] !== undefined) return seniorityMap[seniority];

  // Fallback: scan raw text
  const text = rawText.toLowerCase();
  if (/\b(ceo|coo|cfo|cto|president|founder|chief)\b/.test(text)) return 1.0;
  if (/\b(vp|vice president|director|head of)\b/.test(text)) return 0.80;
  if (/\b(senior|lead|principal|staff)\b/.test(text)) return 0.65;
  if (/\b(manager|mid|mid-level)\b/.test(text)) return 0.50;
  if (/\b(junior|associate|entry)\b/.test(text)) return 0.25;

  return 0.40; // default mid
}

// ─── Utility helpers ──────────────────────────────────────────────────────────

function extractAllSkills(structuredResume) {
  const skills = structuredResume.skills || {};
  const all = [];
  for (const arr of Object.values(skills)) {
    if (Array.isArray(arr)) all.push(...arr);
  }
  return [...new Set(all.filter(Boolean).map((s) => String(s).trim()))];
}

function extractAllAchievements(experience) {
  return experience.flatMap((e) => e.achievements || e.achievementsMetrics || []);
}

function getRawText(structuredResume) {
  try {
    return localStorage.getItem("APPLYSMART_RESUME_TEXT") || buildFallbackText(structuredResume);
  } catch (_) {
    return buildFallbackText(structuredResume);
  }
}

function buildFallbackText(structuredResume) {
  const parts = [];
  const p = structuredResume.profile || {};
  if (p.summary) parts.push(p.summary);
  for (const exp of structuredResume.experience || []) {
    parts.push(exp.jobTitle || "", exp.description || "");
    parts.push(...(exp.responsibilities || []), ...(exp.achievements || []));
  }
  const skills = structuredResume.skills || {};
  for (const arr of Object.values(skills)) {
    if (Array.isArray(arr)) parts.push(...arr);
  }
  return parts.join(" ").toLowerCase();
}

function clamp(value) {
  return Math.max(0, Math.min(1, Number(value) || 0));
}

function clamp100(value) {
  return Math.max(0, Math.min(100, Number(value) || 0));
}

function buildEmptyMlPredictions() {
  return {
    interview_probability: 0,
    ats_pass_probability: 0,
    shortlist_probability: 0,
    recruiter_interest_score: 0,
    resume_quality_percentile: 0,
    job_match_score: 0,
    local_ml: {
      interview_probability: 0,
      ats_pass_probability: 0,
      shortlist_probability: 0,
      recruiter_interest_score: 0,
      resume_quality_percentile: 0,
      job_match_score: 0,
    },
    groq_predictions: {},
  };
}

function buildEmptyFeatureVector() {
  return {
    yearsExperience: 0, technicalSkillCount: 0,
    frontendStrength: 0, backendStrength: 0, uiuxStrength: 0,
    cloudStrength: 0, aiStrength: 0, leadershipStrength: 0,
    communicationStrength: 0, projectComplexity: 0, metricDensity: 0,
    atsScore: 0, resumeReadability: 0, careerConsistency: 0,
    seniorityScore: 0, recruiterConfidence: 0, teamworkSignal: 0,
    ownershipSignal: 0, innovationSignal: 0, businessImpactSignal: 0,
    growthSignal: 0, technicalDepthSignal: 0,
  };
}
