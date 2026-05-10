/**
 * recruiterSignals.js — Recruiter-Grade Signal Extraction
 *
 * Converts feature vectors and structured resume data into
 * recruiter-readable intelligence signals.
 *
 * ARCHITECTURE RULE:
 * - Groq extracts raw structured data.
 * - This module interprets that data through a recruiter lens.
 * - Signals are evidence-based — never invented.
 * - Language is professional and recruiter-grade.
 *
 * LocalStorage key: APPLYSMART_RECRUITER_INSIGHTS
 */

import { normalizeText } from "./textProcessor.js";

const RECRUITER_INSIGHTS_KEY = "APPLYSMART_RECRUITER_INSIGHTS";

/**
 * Generates recruiter-grade intelligence signals from structured resume + feature vector.
 *
 * @param {object} structuredResume - Normalized Groq structured resume
 * @param {object} featureVector - Computed feature vector
 * @returns {object} Recruiter insights object
 */
export function generateRecruiterSignals(structuredResume, featureVector) {
  if (!structuredResume) return buildEmptyRecruiterSignals();

  const profile = structuredResume.profile || {};
  const experience = structuredResume.experience || [];
  const skills = structuredResume.skills || {};
  const projects = structuredResume.projects || [];
  const certifications = structuredResume.certifications || [];
  const quality = structuredResume.resumeQuality || {};
  const fv = featureVector || {};

  const insights = {
    strongestSignals: extractStrongestSignals(fv, experience, skills, quality),
    weakestSignals: extractWeakestSignals(fv, experience, quality),
    hiringRisks: extractHiringRisks(fv, experience, quality, profile),
    hiringAdvantages: extractHiringAdvantages(fv, experience, skills, certifications, quality),
    likelyInterviewStrengths: extractInterviewStrengths(fv, experience, skills, profile),
    likelyRecruiterConcerns: extractRecruiterConcerns(fv, experience, quality, profile),
    leadershipSignals: extractLeadershipSignals(fv, experience, profile),
    communicationSignals: extractCommunicationSignals(fv, experience),
    technicalStrengths: extractTechnicalStrengths(fv, skills, experience),
    cultureFitIndicators: extractCultureFitIndicators(fv, experience),
    growthIndicators: extractGrowthIndicators(fv, experience, profile),
  };

  return insights;
}

/**
 * Saves recruiter insights to localStorage.
 * @param {object} insights
 */
export function saveRecruiterInsights(insights) {
  try {
    localStorage.setItem(RECRUITER_INSIGHTS_KEY, JSON.stringify({
      insights,
      savedAt: new Date().toISOString(),
    }));
  } catch (_) {}
}

/**
 * Retrieves saved recruiter insights.
 * @returns {object|null}
 */
export function getRecruiterInsights() {
  try {
    const raw = localStorage.getItem(RECRUITER_INSIGHTS_KEY);
    return raw ? JSON.parse(raw)?.insights || null : null;
  } catch (_) {
    return null;
  }
}

// ─── Signal extractors ────────────────────────────────────────────────────────

function extractStrongestSignals(fv, experience, skills, quality) {
  const signals = [];

  if (fv.metricDensity >= 0.6) {
    signals.push("Strong quantified impact across multiple roles with measurable business outcomes.");
  }
  if (fv.leadershipStrength >= 0.6) {
    signals.push("Demonstrated leadership experience with evidence of team management and organizational influence.");
  }
  if (fv.technicalDepthSignal >= 0.65) {
    signals.push("Deep technical expertise spanning multiple technology domains.");
  }
  if (fv.seniorityScore >= 0.75) {
    signals.push("Executive or senior-level career trajectory with progressive responsibility.");
  }
  if (fv.careerConsistency >= 0.75) {
    signals.push("Consistent employment history with minimal gaps and clear career progression.");
  }
  if (fv.businessImpactSignal >= 0.55) {
    signals.push("Strong business impact orientation with evidence of revenue, cost, or growth contributions.");
  }
  if (fv.innovationSignal >= 0.55) {
    signals.push("Track record of launching, building, or pioneering new initiatives.");
  }
  if (quality.hasMetrics && (quality.metricsExamples || []).length >= 3) {
    signals.push(`Concrete performance metrics present: ${(quality.metricsExamples || []).slice(0, 3).join(", ")}.`);
  }

  return signals.slice(0, 5);
}

function extractWeakestSignals(fv, experience, quality) {
  const signals = [];

  if (fv.metricDensity < 0.25) {
    signals.push("Limited quantified outcomes — most experience bullets describe responsibilities rather than measurable impact.");
  }
  if (fv.resumeReadability < 0.35) {
    signals.push("Experience descriptions lack sufficient detail to assess scope and depth of contributions.");
  }
  if (fv.careerConsistency < 0.40) {
    signals.push("Employment timeline shows potential gaps or inconsistencies that may require clarification.");
  }
  if (fv.technicalDepthSignal < 0.25 && fv.seniorityScore < 0.5) {
    signals.push("Technical skill breadth appears limited relative to the candidate's experience level.");
  }
  if (!quality.hasProjects && fv.seniorityScore < 0.5) {
    signals.push("No project portfolio evidence — important for technical and creative roles.");
  }

  return signals.slice(0, 4);
}

function extractHiringRisks(fv, experience, quality, profile) {
  const risks = [];

  if (fv.careerConsistency < 0.40) {
    risks.push("Employment gaps or frequent role changes may indicate retention risk.");
  }
  if (fv.metricDensity < 0.20) {
    risks.push("Absence of quantified outcomes makes it difficult to assess actual performance impact.");
  }
  if (experience.length === 0) {
    risks.push("No verifiable work experience detected — candidate may be entry-level or resume is incomplete.");
  }
  if (fv.seniorityScore >= 0.75 && fv.technicalDepthSignal < 0.30) {
    risks.push("Senior-level candidate with limited technical depth signals — may be better suited for non-technical leadership.");
  }
  if (!quality.hasSummary) {
    risks.push("No professional summary — recruiter cannot quickly assess candidate positioning.");
  }

  return risks.slice(0, 4);
}

function extractHiringAdvantages(fv, experience, skills, certifications, quality) {
  const advantages = [];

  if (fv.recruiterConfidence >= 0.70) {
    advantages.push("High overall candidate confidence score — strong resume quality and evidence density.");
  }
  if (certifications.length > 0) {
    advantages.push(`Holds ${certifications.length} formal certification${certifications.length > 1 ? "s" : ""} — demonstrates commitment to professional development.`);
  }
  if (fv.leadershipStrength >= 0.65 && fv.communicationStrength >= 0.55) {
    advantages.push("Combined leadership and communication signals suggest strong executive presence.");
  }
  if (fv.businessImpactSignal >= 0.60) {
    advantages.push("Business impact orientation aligns well with revenue-generating or cost-optimization roles.");
  }
  if (fv.technicalDepthSignal >= 0.70) {
    advantages.push("Deep technical expertise positions candidate well for senior individual contributor or architect roles.");
  }
  if (quality.hasMetrics && quality.hasActionVerbs) {
    advantages.push("Resume demonstrates both quantified impact and strong action-oriented language — ATS-optimized.");
  }

  return advantages.slice(0, 5);
}

function extractInterviewStrengths(fv, experience, skills, profile) {
  const strengths = [];

  if (fv.leadershipStrength >= 0.60) {
    strengths.push("Likely to demonstrate strong behavioral examples of team leadership and organizational influence.");
  }
  if (fv.metricDensity >= 0.50) {
    strengths.push("Can speak to quantified outcomes — strong STAR-method interview responses expected.");
  }
  if (fv.technicalDepthSignal >= 0.60) {
    strengths.push("Technical depth suggests strong performance in system design and technical problem-solving rounds.");
  }
  if (fv.innovationSignal >= 0.50) {
    strengths.push("Track record of building and launching suggests strong responses to innovation and initiative questions.");
  }
  if (fv.communicationStrength >= 0.55) {
    strengths.push("Communication signals suggest comfort with executive-level stakeholder and cross-functional discussions.");
  }

  return strengths.slice(0, 4);
}

function extractRecruiterConcerns(fv, experience, quality, profile) {
  const concerns = [];

  if (fv.metricDensity < 0.25) {
    concerns.push("Candidate may struggle to articulate measurable impact during behavioral interviews.");
  }
  if (fv.careerConsistency < 0.45) {
    concerns.push("Employment timeline inconsistencies should be addressed directly during screening.");
  }
  if (fv.seniorityScore >= 0.70 && fv.leadershipStrength < 0.40) {
    concerns.push("Senior title without corresponding leadership signals — scope of authority may be narrower than title implies.");
  }
  if (!quality.hasEducation && fv.seniorityScore < 0.50) {
    concerns.push("No formal education detected — may be a concern for roles with degree requirements.");
  }
  if (fv.technicalDepthSignal < 0.25 && fv.seniorityScore < 0.60) {
    concerns.push("Limited technical skill evidence for a technical role — may require skills assessment.");
  }

  return concerns.slice(0, 4);
}

function extractLeadershipSignals(fv, experience, profile) {
  const signals = [];
  const seniority = String(profile.seniorityLevel || "").toLowerCase();

  if (fv.leadershipStrength >= 0.70) {
    signals.push("Strong organizational leadership with evidence of team building and strategic direction.");
  }
  if (seniority === "executive" || fv.seniorityScore >= 0.85) {
    signals.push("Executive-level leadership with board, investor, or C-suite interaction signals.");
  }
  if (fv.businessImpactSignal >= 0.60 && fv.leadershipStrength >= 0.50) {
    signals.push("Business-oriented leadership with demonstrated P&L or revenue accountability.");
  }

  const teamLeadExp = experience.filter((e) =>
    /\b(team|reports|headcount|managed|led|director|vp|head)\b/i.test(
      `${e.jobTitle} ${e.description} ${(e.responsibilities || []).join(" ")}`
    )
  );
  if (teamLeadExp.length > 0) {
    signals.push(`Leadership evidence found in ${teamLeadExp.length} role${teamLeadExp.length > 1 ? "s" : ""}.`);
  }

  return signals.slice(0, 4);
}

function extractCommunicationSignals(fv, experience) {
  const signals = [];

  if (fv.communicationStrength >= 0.60) {
    signals.push("Strong stakeholder communication signals — likely comfortable with executive presentations and cross-functional alignment.");
  }
  if (fv.communicationStrength >= 0.40 && fv.communicationStrength < 0.60) {
    signals.push("Moderate communication signals — evidence of team collaboration and client interaction.");
  }

  return signals.slice(0, 3);
}

function extractTechnicalStrengths(fv, skills, experience) {
  const strengths = [];
  const allSkills = [];
  for (const arr of Object.values(skills)) {
    if (Array.isArray(arr)) allSkills.push(...arr);
  }

  if (fv.frontendStrength >= 0.60) strengths.push("Frontend development expertise.");
  if (fv.backendStrength >= 0.60) strengths.push("Backend and API development expertise.");
  if (fv.cloudStrength >= 0.60) strengths.push("Cloud infrastructure and DevOps expertise.");
  if (fv.aiStrength >= 0.60) strengths.push("AI/ML and data science expertise.");
  if (fv.uiuxStrength >= 0.60) strengths.push("UI/UX design expertise.");

  if (allSkills.length >= 15) {
    strengths.push(`Broad technical skill set with ${allSkills.length} identified skills across multiple domains.`);
  }

  return strengths.slice(0, 5);
}

function extractCultureFitIndicators(fv, experience) {
  const indicators = [];

  if (fv.teamworkSignal >= 0.55) {
    indicators.push("Strong collaborative work style — evidence of cross-functional and team-oriented contributions.");
  }
  if (fv.ownershipSignal >= 0.60) {
    indicators.push("High ownership mentality — demonstrates accountability and end-to-end delivery mindset.");
  }
  if (fv.innovationSignal >= 0.50) {
    indicators.push("Innovation-oriented — track record of building new things and driving change.");
  }
  if (fv.growthSignal >= 0.50) {
    indicators.push("Growth mindset — evidence of career progression and expanding responsibilities.");
  }

  return indicators.slice(0, 4);
}

function extractGrowthIndicators(fv, experience, profile) {
  const indicators = [];

  if (fv.growthSignal >= 0.55) {
    indicators.push("Career trajectory shows consistent upward progression and expanding scope.");
  }
  if (experience.length >= 3 && fv.careerConsistency >= 0.65) {
    indicators.push("Stable multi-role career with demonstrated ability to grow within and across organizations.");
  }
  if (fv.seniorityScore >= 0.65 && fv.yearsExperience >= 0.40) {
    indicators.push("Seniority level aligns with years of experience — suggests consistent performance and advancement.");
  }

  return indicators.slice(0, 3);
}

function buildEmptyRecruiterSignals() {
  return {
    strongestSignals: [],
    weakestSignals: [],
    hiringRisks: [],
    hiringAdvantages: [],
    likelyInterviewStrengths: [],
    likelyRecruiterConcerns: [],
    leadershipSignals: [],
    communicationSignals: [],
    technicalStrengths: [],
    cultureFitIndicators: [],
    growthIndicators: [],
  };
}
