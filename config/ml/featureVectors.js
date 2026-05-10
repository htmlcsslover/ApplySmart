/**
 * featureVectors.js — Feature Vector Storage and Comparison
 *
 * Stores, retrieves, and compares candidate feature vectors.
 * Designed to scale to multi-candidate comparison for future recruiter dashboard.
 *
 * LocalStorage key: APPLYSMART_FEATURE_VECTOR
 */

import { generateCandidateFeatureVector, saveFeatureVector, getFeatureVector } from "./featureEngineering.js";

/**
 * Computes and caches the feature vector for a structured resume.
 * Returns the vector immediately for use in scoring/ranking.
 *
 * @param {object} structuredResume
 * @returns {object} Feature vector
 */
export function computeAndCacheFeatureVector(structuredResume) {
  const vector = generateCandidateFeatureVector(structuredResume);
  saveFeatureVector(vector);
  return vector;
}

/**
 * Returns the cached feature vector, or computes it fresh if not cached.
 *
 * @param {object} structuredResume
 * @returns {object} Feature vector
 */
export function getOrComputeFeatureVector(structuredResume) {
  const cached = getFeatureVector();
  if (cached) return cached;
  return computeAndCacheFeatureVector(structuredResume);
}

/**
 * Computes a domain-specific strength score from a feature vector.
 * Used by role matching to determine fit for specific job families.
 *
 * @param {object} vector - Feature vector
 * @param {string} domain - One of: "frontend", "backend", "uiux", "cloud", "ai", "leadership", "data"
 * @returns {number} 0.0 → 1.0
 */
export function getDomainStrength(vector, domain) {
  if (!vector) return 0;
  const map = {
    frontend: vector.frontendStrength,
    backend: vector.backendStrength,
    uiux: vector.uiuxStrength,
    cloud: vector.cloudStrength,
    ai: vector.aiStrength,
    leadership: vector.leadershipStrength,
    data: (vector.aiStrength + vector.backendStrength) / 2,
    fullstack: (vector.frontendStrength + vector.backendStrength) / 2,
    devops: vector.cloudStrength,
    product: (vector.leadershipStrength + vector.communicationStrength + vector.businessImpactSignal) / 3,
    management: (vector.leadershipStrength + vector.communicationStrength) / 2,
  };
  return Number(map[domain] || 0);
}

/**
 * Computes cosine similarity between two feature vectors.
 * Used for candidate-to-role and candidate-to-candidate comparison.
 *
 * @param {object} vectorA
 * @param {object} vectorB
 * @returns {number} 0.0 → 1.0 similarity score
 */
export function computeVectorSimilarity(vectorA, vectorB) {
  if (!vectorA || !vectorB) return 0;

  const keys = Object.keys(vectorA).filter((k) => typeof vectorA[k] === "number");
  let dotProduct = 0;
  let magA = 0;
  let magB = 0;

  for (const key of keys) {
    const a = Number(vectorA[key] || 0);
    const b = Number(vectorB[key] || 0);
    dotProduct += a * b;
    magA += a * a;
    magB += b * b;
  }

  const magnitude = Math.sqrt(magA) * Math.sqrt(magB);
  return magnitude === 0 ? 0 : Math.min(1, dotProduct / magnitude);
}

/**
 * Generates a role-requirement vector for comparison against candidate vectors.
 * Used by the role matching engine.
 *
 * @param {object} roleRequirements - { domain, seniority, skills[], leadership, metrics }
 * @returns {object} Pseudo feature vector for the role
 */
export function buildRoleRequirementVector(roleRequirements) {
  const { domain = "fullstack", seniority = "mid", skills = [], leadership = false } = roleRequirements;

  const seniorityMap = {
    executive: 1.0, principal: 0.85, lead: 0.75,
    senior: 0.65, mid: 0.50, junior: 0.30, entry: 0.15,
  };

  const base = {
    yearsExperience: seniorityMap[seniority] || 0.5,
    technicalSkillCount: Math.min(1, skills.length / 15),
    frontendStrength: domain === "frontend" || domain === "fullstack" ? 0.8 : 0.2,
    backendStrength: domain === "backend" || domain === "fullstack" ? 0.8 : 0.2,
    uiuxStrength: domain === "uiux" ? 0.9 : 0.1,
    cloudStrength: domain === "cloud" || domain === "devops" ? 0.9 : 0.2,
    aiStrength: domain === "ai" || domain === "data" ? 0.9 : 0.1,
    leadershipStrength: leadership ? 0.8 : 0.3,
    communicationStrength: leadership ? 0.7 : 0.4,
    projectComplexity: seniorityMap[seniority] || 0.5,
    metricDensity: 0.5,
    atsScore: 0.6,
    resumeReadability: 0.6,
    careerConsistency: 0.6,
    seniorityScore: seniorityMap[seniority] || 0.5,
    recruiterConfidence: 0.6,
    teamworkSignal: 0.5,
    ownershipSignal: leadership ? 0.8 : 0.5,
    innovationSignal: 0.4,
    businessImpactSignal: leadership ? 0.7 : 0.3,
    growthSignal: 0.5,
    technicalDepthSignal: domain !== "management" ? 0.7 : 0.2,
  };

  return base;
}
