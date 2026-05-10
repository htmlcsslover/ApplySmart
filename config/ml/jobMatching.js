/**
 * jobMatching.js — ML-Based Job Matching and Ranking System
 *
 * Matches candidates to jobs using ML models and ranking algorithms.
 * Integrates with feature engineering, trained models, and inference pipeline.
 *
 * ARCHITECTURE RULE:
 * - Use trained ML models for job matching when available
 * - Fall back to heuristic scoring when models aren't available
 * - Rank jobs by fit score
 * - Support multiple ranking strategies (ML, heuristic, hybrid)
 * - Cache match results for performance
 */

import { generateCandidateFeatureVector } from "./featureEngineering.js";
import { predictWithModel, loadModel } from "./mlTraining.js";
import { getJobMatchScore } from "./mlInference.js";
import { getStructuredResumeByHash, getActiveResumeHash } from "../resume/resumeStorage.js";

const JOB_MATCH_CACHE_KEY = "APPLYSMART_JOB_MATCH_CACHE";

// ─── Job Matching Strategies ───────────────────────────────────────────────────────

const RANKING_STRATEGIES = {
  ML: "ml", // Use trained ML models
  HEURISTIC: "heuristic", // Use heuristic scoring
  HYBRID: "hybrid", // Combine ML and heuristic
  GROQ: "groq", // Use Groq predictions
};

// ─── Job Matching Pipeline ────────────────────────────────────────────────────────

/**
 * Matches resume to jobs and ranks them by fit score.
 * @param {object[]} jobs - Array of job objects
 * @param {object} structuredResume - Structured resume data
 * @param {object} options - Matching options
 * @returns {object[]} Ranked jobs with fit scores
 */
export async function matchJobs(jobs, structuredResume, options = {}) {
  const {
    strategy = "hybrid",
    useCache = true,
    maxResults = 50,
  } = options;

  if (!jobs || jobs.length === 0) {
    return [];
  }

  if (!structuredResume) {
    throw new Error("Structured resume data is required");
  }

  // Generate feature vector
  const featureVector = generateCandidateFeatureVector(structuredResume);

  // Get resume hash for caching
  const resumeHash = structuredResume._hash || getActiveResumeHash();

  // Check cache
  if (useCache) {
    const cached = getCachedJobMatches(resumeHash, jobs, strategy);
    if (cached) {
      return cached.slice(0, maxResults);
    }
  }

  // Score each job based on strategy
  const scoredJobs = await scoreJobs(jobs, featureVector, structuredResume, strategy);

  // Sort by fit score (descending)
  const rankedJobs = scoredJobs.sort((a, b) => b.fitScore - a.fitScore);

  // Cache results
  if (useCache) {
    cacheJobMatches(resumeHash, jobs, strategy, rankedJobs);
  }

  return rankedJobs.slice(0, maxResults);
}

/**
 * Scores jobs based on matching strategy.
 * @param {object[]} jobs - Array of job objects
 * @param {object} featureVector - Candidate feature vector
 * @param {object} structuredResume - Structured resume
 * @param {string} strategy - Ranking strategy
 * @returns {object[]} Scored jobs
 */
async function scoreJobs(jobs, featureVector, structuredResume, strategy) {
  const scoredJobs = [];

  for (const job of jobs) {
    let fitScore = 0;
    let details = {};

    switch (strategy) {
      case RANKING_STRATEGIES.ML:
        fitScore = await scoreWithML(job, featureVector, structuredResume);
        details = { method: "ml" };
        break;
      case RANKING_STRATEGIES.HEURISTIC:
        fitScore = scoreWithHeuristics(job, featureVector, structuredResume);
        details = { method: "heuristic" };
        break;
      case RANKING_STRATEGIES.GROQ:
        fitScore = scoreWithGroq(job, featureVector, structuredResume);
        details = { method: "groq" };
        break;
      case RANKING_STRATEGIES.HYBRID:
      default:
        fitScore = await scoreWithHybrid(job, featureVector, structuredResume);
        details = { method: "hybrid" };
        break;
    }

    scoredJobs.push({
      ...job,
      fitScore: Math.round(fitScore),
      fitDetails: details,
    });
  }

  return scoredJobs;
}

// ─── ML-Based Scoring ─────────────────────────────────────────────────────────────

/**
 * Scores job using trained ML models.
 * @param {object} job - Job object
 * @param {object} featureVector - Candidate feature vector
 * @param {object} structuredResume - Structured resume
 * @returns {number} Fit score (0-100)
 */
async function scoreWithML(job, featureVector, structuredResume) {
  try {
    // Check if trained model exists for job_match_score
    const model = loadModel("job_match_score", "logistic");
    
    if (!model) {
      // Fall back to heuristic if no model
      return scoreWithHeuristics(job, featureVector, structuredResume);
    }

    // Extract job features
    const jobFeatures = extractJobFeatures(job);
    
    // Combine candidate and job features
    const combinedFeatures = [...Object.values(featureVector), ...Object.values(jobFeatures)];
    
    // Get prediction
    const X = [combinedFeatures];
    const prediction = predictWithModel("job_match_score", "logistic", X);
    
    // Convert probability to score (0-100)
    return prediction[0] * 100;
  } catch (error) {
    console.error("ML scoring failed, falling back to heuristic:", error);
    return scoreWithHeuristics(job, featureVector, structuredResume);
  }
}

/**
 * Extracts features from job description.
 * @param {object} job - Job object
 * @returns {object} Job features
 */
function extractJobFeatures(job) {
  const description = (job.description || job.jobDescription || "").toLowerCase();
  const title = (job.title || job.jobTitle || "").toLowerCase();
  const skills = job.skills || job.requiredSkills || [];
  const requirements = job.requirements || [];

  // Skill domain detection
  const frontendKeywords = ["react", "vue", "angular", "javascript", "html", "css", "typescript"];
  const backendKeywords = ["node", "python", "java", "api", "database", "sql"];
  const cloudKeywords = ["aws", "azure", "gcp", "kubernetes", "docker"];
  const aiKeywords = ["machine learning", "ai", "data science", "tensorflow", "pytorch"];

  const text = `${title} ${description} ${skills.join(" ")} ${requirements.join(" ")}`;

  return {
    requires_frontend: frontendKeywords.some(k => text.includes(k)) ? 1 : 0,
    requires_backend: backendKeywords.some(k => text.includes(k)) ? 1 : 0,
    requires_cloud: cloudKeywords.some(k => text.includes(k)) ? 1 : 0,
    requires_ai: aiKeywords.some(k => text.includes(k)) ? 1 : 0,
    skill_requirement_count: skills.length,
    description_length: description.length,
    seniority_level: detectSeniorityLevel(title),
  };
}

/**
 * Detects seniority level from job title.
 * @param {string} title - Job title
 * @returns {number} Seniority score (0-1)
 */
function detectSeniorityLevel(title) {
  const lower = title.toLowerCase();
  
  if (lower.includes("senior") || lower.includes("lead") || lower.includes("principal")) {
    return 1;
  } else if (lower.includes("mid") || lower.includes("intermediate")) {
    return 0.5;
  } else if (lower.includes("junior") || lower.includes("entry")) {
    return 0.25;
  }
  
  return 0.5; // Default to mid-level
}

// ─── Heuristic Scoring ─────────────────────────────────────────────────────────────

/**
 * Scores job using heuristic rules.
 * @param {object} job - Job object
 * @param {object} featureVector - Candidate feature vector
 * @param {object} structuredResume - Structured resume
 * @returns {number} Fit score (0-100)
 */
function scoreWithHeuristics(job, featureVector, structuredResume) {
  const jobFeatures = extractJobFeatures(job);
  const skills = structuredResume?.skills || {};
  const candidateSkills = [
    ...(skills.technicalSkills || []),
    ...(skills.tools || []),
    ...(skills.frameworks || []),
  ].map(s => s.toLowerCase());

  const jobSkills = (job.skills || job.requiredSkills || []).map(s => s.toLowerCase());

  // Skill overlap score
  const skillOverlap = calculateSkillOverlap(candidateSkills, jobSkills);

  // Domain match score
  const domainMatch = calculateDomainMatch(featureVector, jobFeatures);

  // Seniority match score
  const seniorityMatch = calculateSeniorityMatch(featureVector, jobFeatures);

  // Experience match score
  const experienceMatch = calculateExperienceMatch(featureVector, job);

  // Weighted combination
  const fitScore = 
    (skillOverlap * 40) +
    (domainMatch * 25) +
    (seniorityMatch * 20) +
    (experienceMatch * 15);

  return Math.min(100, Math.max(0, fitScore));
}

/**
 * Calculates skill overlap between candidate and job.
 * @param {string[]} candidateSkills - Candidate skills
 * @param {string[]} jobSkills - Job skills
 * @returns {number} Overlap score (0-100)
 */
function calculateSkillOverlap(candidateSkills, jobSkills) {
  if (jobSkills.length === 0) return 50; // Neutral if no job skills specified

  const candidateSet = new Set(candidateSkills);
  let matchCount = 0;

  for (const jobSkill of jobSkills) {
    // Check for exact match or partial match
    if (candidateSet.has(jobSkill)) {
      matchCount++;
    } else {
      // Check for partial match (e.g., "react" matches "reactjs")
      for (const candidateSkill of candidateSkills) {
        if (jobSkill.includes(candidateSkill) || candidateSkill.includes(jobSkill)) {
          matchCount += 0.5;
          break;
        }
      }
    }
  }

  return (matchCount / jobSkills.length) * 100;
}

/**
 * Calculates domain match between candidate and job.
 * @param {object} featureVector - Candidate feature vector
 * @param {object} jobFeatures - Job features
 * @returns {number} Domain match score (0-100)
 */
function calculateDomainMatch(featureVector, jobFeatures) {
  let matchScore = 0;
  let matchCount = 0;

  if (jobFeatures.requires_frontend && featureVector.frontendStrength > 0.3) {
    matchScore += featureVector.frontendStrength * 100;
    matchCount++;
  }
  if (jobFeatures.requires_backend && featureVector.backendStrength > 0.3) {
    matchScore += featureVector.backendStrength * 100;
    matchCount++;
  }
  if (jobFeatures.requires_cloud && featureVector.cloudStrength > 0.3) {
    matchScore += featureVector.cloudStrength * 100;
    matchCount++;
  }
  if (jobFeatures.requires_ai && featureVector.aiStrength > 0.3) {
    matchScore += featureVector.aiStrength * 100;
    matchCount++;
  }

  return matchCount > 0 ? matchScore / matchCount : 50;
}

/**
 * Calculates seniority match between candidate and job.
 * @param {object} featureVector - Candidate feature vector
 * @param {object} jobFeatures - Job features
 * @returns {number} Seniority match score (0-100)
 */
function calculateSeniorityMatch(featureVector, jobFeatures) {
  const candidateSeniority = featureVector.seniorityScore; // 0-1
  const jobSeniority = jobFeatures.seniority_level; // 0-1

  // Calculate difference (0 = perfect match, 1 = complete mismatch)
  const difference = Math.abs(candidateSeniority - jobSeniority);
  
  // Convert to match score (100 = perfect match, 0 = complete mismatch)
  return (1 - difference) * 100;
}

/**
 * Calculates experience match between candidate and job.
 * @param {object} featureVector - Candidate feature vector
 * @param {object} job - Job object
 * @returns {number} Experience match score (0-100)
 */
function calculateExperienceMatch(featureVector, job) {
  const candidateYears = featureVector.yearsExperience * 25; // Convert to actual years
  const minYears = job.minYears || job.experienceRequired || 0;
  const maxYears = job.maxYears || 100;

  if (candidateYears >= minYears && candidateYears <= maxYears) {
    return 100;
  } else if (candidateYears < minYears) {
    // Underqualified - penalty based on gap
    const gap = minYears - candidateYears;
    return Math.max(0, 100 - (gap * 20));
  } else {
    // Overqualified - slight penalty but still good
    return 85;
  }
}

// ─── Groq-Based Scoring ───────────────────────────────────────────────────────────

/**
 * Scores job using Groq predictions.
 * @param {object} job - Job object
 * @param {object} featureVector - Candidate feature vector
 * @param {object} structuredResume - Structured resume
 * @returns {number} Fit score (0-100)
 */
function scoreWithGroq(job, featureVector, structuredResume) {
  // Use the general job_match_score from Groq predictions
  const groqScores = structuredResume?.scores || {};
  const baseScore = groqScores.job_match_score || 50;

  // Adjust based on job-specific factors
  const jobFeatures = extractJobFeatures(job);
  const domainAdjustment = calculateDomainMatch(featureVector, jobFeatures) - 50;
  const seniorityAdjustment = calculateSeniorityMatch(featureVector, jobFeatures) - 50;

  return Math.min(100, Math.max(0, baseScore + domainAdjustment * 0.3 + seniorityAdjustment * 0.2));
}

// ─── Hybrid Scoring ───────────────────────────────────────────────────────────────

/**
 * Scores job using hybrid approach (combines ML, heuristic, and Groq).
 * @param {object} job - Job object
 * @param {object} featureVector - Candidate feature vector
 * @param {object} structuredResume - Structured resume
 * @returns {number} Fit score (0-100)
 */
async function scoreWithHybrid(job, featureVector, structuredResume) {
  const mlScore = await scoreWithML(job, featureVector, structuredResume);
  const heuristicScore = scoreWithHeuristics(job, featureVector, structuredResume);
  const groqScore = scoreWithGroq(job, featureVector, structuredResume);

  // Weighted combination: 40% ML, 35% heuristic, 25% Groq
  return (mlScore * 0.4) + (heuristicScore * 0.35) + (groqScore * 0.25);
}

// ─── Caching ───────────────────────────────────────────────────────────────────────

/**
 * Caches job match results.
 * @param {string} resumeHash - Resume hash
 * @param {object[]} jobs - Jobs array
 * @param {string} strategy - Strategy used
 * @param {object[]} rankedJobs - Ranked jobs
 */
function cacheJobMatches(resumeHash, jobs, strategy, rankedJobs) {
  try {
    const cache = JSON.parse(localStorage.getItem(JOB_MATCH_CACHE_KEY) || "{}");
    const jobHashes = jobs.map(j => generateJobHash(j)).join("_");
    const key = `${resumeHash}_${jobHashes}_${strategy}`;
    
    cache[key] = {
      rankedJobs,
      cachedAt: new Date().toISOString(),
      strategy,
    };
    
    localStorage.setItem(JOB_MATCH_CACHE_KEY, JSON.stringify(cache));
  } catch (error) {
    console.error("Failed to cache job matches:", error);
  }
}

/**
 * Gets cached job match results.
 * @param {string} resumeHash - Resume hash
 * @param {object[]} jobs - Jobs array
 * @param {string} strategy - Strategy used
 * @returns {object[]|null} Cached ranked jobs
 */
function getCachedJobMatches(resumeHash, jobs, strategy) {
  try {
    const cache = JSON.parse(localStorage.getItem(JOB_MATCH_CACHE_KEY) || "{}");
    const jobHashes = jobs.map(j => generateJobHash(j)).join("_");
    const key = `${resumeHash}_${jobHashes}_${strategy}`;
    
    const cached = cache[key];
    if (!cached) return null;

    // Check cache age (invalidate after 24 hours)
    const cacheAge = Date.now() - new Date(cached.cachedAt).getTime();
    if (cacheAge > 24 * 60 * 60 * 1000) {
      delete cache[key];
      localStorage.setItem(JOB_MATCH_CACHE_KEY, JSON.stringify(cache));
      return null;
    }

    return cached.rankedJobs;
  } catch (_) {
    return null;
  }
}

/**
 * Generates a hash for a job object.
 * @param {object} job - Job object
 * @returns {string} Job hash
 */
function generateJobHash(job) {
  const key = `${job.title}_${job.company}_${job.location}`.toLowerCase();
  let hash = 0;
  for (let i = 0; i < key.length; i++) {
    hash = ((hash << 5) - hash) + key.charCodeAt(i);
    hash = hash & hash;
  }
  return Math.abs(hash).toString(36);
}

/**
 * Clears job match cache.
 */
export function clearJobMatchCache() {
  localStorage.removeItem(JOB_MATCH_CACHE_KEY);
}

// ─── Ranking Utilities ───────────────────────────────────────────────────────────

/**
 * Filters jobs by minimum fit score.
 * @param {object[]} rankedJobs - Ranked jobs
 * @param {number} minScore - Minimum score (0-100)
 * @returns {object[]} Filtered jobs
 */
export function filterJobsByScore(rankedJobs, minScore = 50) {
  return rankedJobs.filter(job => job.fitScore >= minScore);
}

/**
 * Groups jobs by fit score range.
 * @param {object[]} rankedJobs - Ranked jobs
 * @returns {object} Grouped jobs
 */
export function groupJobsByScoreRange(rankedJobs) {
  return {
    excellent: rankedJobs.filter(j => j.fitScore >= 80),
    good: rankedJobs.filter(j => j.fitScore >= 60 && j.fitScore < 80),
    fair: rankedJobs.filter(j => j.fitScore >= 40 && j.fitScore < 60),
    poor: rankedJobs.filter(j => j.fitScore < 40),
  };
}

/**
 * Gets top N jobs by fit score.
 * @param {object[]} rankedJobs - Ranked jobs
 * @param {number} n - Number of jobs to return
 * @returns {object[]} Top N jobs
 */
export function getTopJobs(rankedJobs, n = 10) {
  return rankedJobs.slice(0, n);
}
