/**
 * candidateRanking.js — Candidate Ranking Engine
 *
 * Generates recruiter-grade candidate rankings from feature vectors,
 * ATS analysis, and recruiter signals.
 *
 * ARCHITECTURE RULE:
 * - Groq extracts structured data.
 * - This module ranks candidates using local ML only.
 * - Rankings are evidence-based — never invented.
 * - Designed to scale to multi-candidate comparison.
 *
 * LocalStorage key: APPLYSMART_CANDIDATE_RANKING
 */

const CANDIDATE_RANKING_KEY = "APPLYSMART_CANDIDATE_RANKING";

/**
 * Generates a recruiter-grade candidate ranking.
 *
 * @param {object} featureVector - Computed feature vector
 * @param {object} atsAnalysis - ATS analysis object
 * @param {object} recruiterSignals - Recruiter signals object
 * @param {object} structuredResume - Normalized Groq structured resume
 * @returns {object} Candidate ranking
 */
export function generateCandidateRanking(featureVector, atsAnalysis, recruiterSignals, structuredResume) {
  if (!featureVector) return buildEmptyRanking();

  const fv = featureVector;
  const ats = atsAnalysis || {};
  const signals = recruiterSignals || {};
  const profile = structuredResume?.profile || {};

  // Overall candidate strength (0-100)
  const overallCandidateStrength = computeOverallStrength(fv, ats);

  // Role fit level
  const roleFitLevel = getRoleFitLevel(overallCandidateStrength);

  // Hiring recommendation
  const hiringRecommendation = getHiringRecommendation(overallCandidateStrength, fv, ats);

  // Interview readiness
  const interviewReadiness = getInterviewReadiness(fv, ats);

  // Estimated role level
  const estimatedRoleLevel = getEstimatedRoleLevel(fv, profile);

  // Strongest fit areas
  const strongestFitAreas = getStrongestFitAreas(fv, signals);

  // Weakest fit areas
  const weakestFitAreas = getWeakestFitAreas(fv, signals);

  const ranking = {
    overallCandidateStrength: Math.round(overallCandidateStrength),
    roleFitLevel,
    recruiterConfidence: Math.round((fv.recruiterConfidence || 0) * 100),
    hiringRecommendation,
    strongestFitAreas,
    weakestFitAreas,
    interviewReadiness,
    estimatedRoleLevel,
    atsScore: ats.atsScore || 0,
    seniorityScore: Math.round((fv.seniorityScore || 0) * 100),
    technicalDepth: Math.round((fv.technicalDepthSignal || 0) * 100),
    leadershipScore: Math.round((fv.leadershipStrength || 0) * 100),
    metricDensity: Math.round((fv.metricDensity || 0) * 100),
  };

  return ranking;
}

/**
 * Saves candidate ranking to localStorage.
 * @param {object} ranking
 */
export function saveCandidateRanking(ranking) {
  try {
    localStorage.setItem(CANDIDATE_RANKING_KEY, JSON.stringify({
      ranking,
      savedAt: new Date().toISOString(),
    }));
  } catch (_) {}
}

/**
 * Retrieves saved candidate ranking.
 * @returns {object|null}
 */
export function getCandidateRanking() {
  try {
    const raw = localStorage.getItem(CANDIDATE_RANKING_KEY);
    return raw ? JSON.parse(raw)?.ranking || null : null;
  } catch (_) {
    return null;
  }
}

// ─── Computation helpers ──────────────────────────────────────────────────────

function computeOverallStrength(fv, ats) {
  return Math.min(100, Math.max(0,
    (fv.recruiterConfidence || 0) * 30 +
    ((ats.atsScore || 0) / 100) * 20 +
    (fv.metricDensity || 0) * 20 +
    (fv.seniorityScore || 0) * 15 +
    (fv.careerConsistency || 0) * 10 +
    (fv.resumeReadability || 0) * 5
  ) * 100);
}

function getRoleFitLevel(strength) {
  if (strength >= 75) return "Strong Fit";
  if (strength >= 55) return "Good Fit";
  if (strength >= 35) return "Moderate Fit";
  return "Weak Fit";
}

function getHiringRecommendation(strength, fv, ats) {
  if (strength >= 78 && (fv.recruiterConfidence || 0) >= 0.70) {
    return "Highly Recommend Interview";
  }
  if (strength >= 62) {
    return "Recommend Interview";
  }
  if (strength >= 45) {
    return "Possible Candidate";
  }
  if (strength >= 30) {
    return "Needs Further Review";
  }
  return "Not Recommended";
}

function getInterviewReadiness(fv, ats) {
  const score = (
    (fv.metricDensity || 0) * 0.35 +
    (fv.resumeReadability || 0) * 0.25 +
    ((ats.atsScore || 0) / 100) * 0.20 +
    (fv.leadershipStrength || 0) * 0.20
  );

  if (score >= 0.70) return "Interview Ready";
  if (score >= 0.50) return "Mostly Ready";
  if (score >= 0.30) return "Needs Preparation";
  return "Significant Preparation Needed";
}

function getEstimatedRoleLevel(fv, profile) {
  const seniority = String(profile.seniorityLevel || "").toLowerCase();
  if (seniority) {
    const map = {
      "executive": "Executive / C-Suite",
      "principal": "Principal / Staff",
      "lead": "Lead / Senior Lead",
      "senior": "Senior",
      "mid-level": "Mid-Level",
      "junior": "Junior",
      "entry-level": "Entry-Level",
    };
    if (map[seniority]) return map[seniority];
  }

  const score = fv.seniorityScore || 0;
  if (score >= 0.85) return "Executive / C-Suite";
  if (score >= 0.70) return "Senior Lead / Director";
  if (score >= 0.55) return "Senior";
  if (score >= 0.40) return "Mid-Level";
  if (score >= 0.25) return "Junior";
  return "Entry-Level";
}

function getStrongestFitAreas(fv, signals) {
  const areas = [];

  const domainScores = [
    { label: "Frontend Development", score: fv.frontendStrength || 0 },
    { label: "Backend Development", score: fv.backendStrength || 0 },
    { label: "Cloud & DevOps", score: fv.cloudStrength || 0 },
    { label: "AI & Data Science", score: fv.aiStrength || 0 },
    { label: "UI/UX Design", score: fv.uiuxStrength || 0 },
    { label: "Leadership", score: fv.leadershipStrength || 0 },
    { label: "Business Impact", score: fv.businessImpactSignal || 0 },
    { label: "Communication", score: fv.communicationStrength || 0 },
  ];

  return domainScores
    .filter((d) => d.score >= 0.50)
    .sort((a, b) => b.score - a.score)
    .slice(0, 4)
    .map((d) => d.label);
}

function getWeakestFitAreas(fv, signals) {
  const areas = [];

  if ((fv.metricDensity || 0) < 0.25) areas.push("Quantified Impact");
  if ((fv.resumeReadability || 0) < 0.35) areas.push("Resume Clarity");
  if ((fv.careerConsistency || 0) < 0.40) areas.push("Career Consistency");
  if ((fv.technicalDepthSignal || 0) < 0.25) areas.push("Technical Depth");
  if ((fv.leadershipStrength || 0) < 0.25 && (fv.seniorityScore || 0) >= 0.60) {
    areas.push("Leadership Evidence");
  }

  return areas.slice(0, 3);
}

function buildEmptyRanking() {
  return {
    overallCandidateStrength: 0,
    roleFitLevel: "Weak Fit",
    recruiterConfidence: 0,
    hiringRecommendation: "Needs Further Review",
    strongestFitAreas: [],
    weakestFitAreas: [],
    interviewReadiness: "Significant Preparation Needed",
    estimatedRoleLevel: "Unknown",
    atsScore: 0,
    seniorityScore: 0,
    technicalDepth: 0,
    leadershipScore: 0,
    metricDensity: 0,
  };
}
