/**
 * roleMatching.js — Role Matching Engine
 *
 * Matches candidate feature vectors against role profiles.
 * Uses contextual role understanding — never splits role titles into individual words.
 *
 * ARCHITECTURE RULE:
 * - Groq extracts structured resume data.
 * - This module computes role fit using feature vectors and role profiles.
 * - "Project Manager" maps to contextual skills, not "project" + "manager".
 *
 * LocalStorage key: APPLYSMART_ROLE_MATCHES
 */

import { getDomainStrength, computeVectorSimilarity, buildRoleRequirementVector } from "./featureVectors.js";
import { normalizeText } from "./textProcessor.js";

const ROLE_MATCHES_KEY = "APPLYSMART_ROLE_MATCHES";

// ─── Role profile definitions ─────────────────────────────────────────────────
// Each role maps to contextual skills and requirements — not word fragments.

const ROLE_PROFILES = {
  "frontend developer": {
    domain: "frontend",
    seniority: "mid",
    contextualSkills: ["html", "css", "javascript", "responsive design", "accessibility", "ui components", "browser apis"],
    leadership: false,
    keywords: ["frontend", "front-end", "ui developer", "web developer", "react developer", "vue developer"],
  },
  "backend developer": {
    domain: "backend",
    seniority: "mid",
    contextualSkills: ["api design", "database management", "server-side logic", "authentication", "performance optimization"],
    leadership: false,
    keywords: ["backend", "back-end", "server-side", "api developer", "node developer", "python developer"],
  },
  "full stack developer": {
    domain: "fullstack",
    seniority: "mid",
    contextualSkills: ["frontend development", "backend development", "api integration", "database design", "deployment"],
    leadership: false,
    keywords: ["full stack", "fullstack", "full-stack"],
  },
  "software engineer": {
    domain: "fullstack",
    seniority: "mid",
    contextualSkills: ["software design", "algorithms", "data structures", "testing", "code review", "system design"],
    leadership: false,
    keywords: ["software engineer", "software developer", "application developer"],
  },
  "devops engineer": {
    domain: "devops",
    seniority: "mid",
    contextualSkills: ["ci/cd pipelines", "infrastructure automation", "container orchestration", "monitoring", "cloud deployment"],
    leadership: false,
    keywords: ["devops", "site reliability", "sre", "platform engineer", "infrastructure engineer"],
  },
  "data scientist": {
    domain: "data",
    seniority: "mid",
    contextualSkills: ["statistical modeling", "machine learning", "data analysis", "python", "feature engineering", "model deployment"],
    leadership: false,
    keywords: ["data scientist", "ml engineer", "machine learning engineer", "ai engineer"],
  },
  "data analyst": {
    domain: "data",
    seniority: "mid",
    contextualSkills: ["data analysis", "sql", "visualization", "reporting", "business intelligence", "excel"],
    leadership: false,
    keywords: ["data analyst", "business analyst", "analytics engineer"],
  },
  "ux designer": {
    domain: "uiux",
    seniority: "mid",
    contextualSkills: ["user research", "wireframing", "prototyping", "usability testing", "design systems", "figma"],
    leadership: false,
    keywords: ["ux designer", "ui designer", "product designer", "interaction designer"],
  },
  "product manager": {
    domain: "product",
    seniority: "mid",
    contextualSkills: ["product strategy", "roadmap planning", "stakeholder management", "user research", "agile coordination", "prioritization", "go-to-market"],
    leadership: true,
    keywords: ["product manager", "product owner", "pm", "product lead"],
  },
  "project manager": {
    domain: "management",
    seniority: "mid",
    contextualSkills: ["project planning", "stakeholder communication", "roadmap management", "risk management", "agile delivery", "team coordination", "budget management", "milestone tracking"],
    leadership: true,
    keywords: ["project manager", "programme manager", "delivery manager", "scrum master", "pmo"],
  },
  "engineering manager": {
    domain: "management",
    seniority: "senior",
    contextualSkills: ["team leadership", "technical direction", "hiring", "performance management", "cross-functional collaboration", "roadmap ownership"],
    leadership: true,
    keywords: ["engineering manager", "tech lead manager", "development manager"],
  },
  "cto": {
    domain: "leadership",
    seniority: "executive",
    contextualSkills: ["technology strategy", "architecture governance", "team scaling", "board communication", "vendor management", "digital transformation"],
    leadership: true,
    keywords: ["cto", "chief technology officer", "vp engineering", "head of engineering"],
  },
  "ceo": {
    domain: "leadership",
    seniority: "executive",
    contextualSkills: ["corporate strategy", "investor relations", "board governance", "organizational leadership", "market expansion", "p&l ownership"],
    leadership: true,
    keywords: ["ceo", "chief executive officer", "president", "founder", "co-founder", "managing director"],
  },
};

/**
 * Matches a target role against the candidate's feature vector and structured resume.
 * Returns a detailed fit analysis using contextual role profiles.
 *
 * @param {string} targetRole - Free-text role input from user
 * @param {object} structuredResume - Normalized Groq structured resume
 * @param {object} featureVector - Computed feature vector
 * @returns {object} Role match result
 */
export function matchRoleToCandidate(targetRole, structuredResume, featureVector) {
  if (!targetRole || !structuredResume) return buildEmptyRoleMatch(targetRole);

  const normalizedRole = normalizeText(targetRole).toLowerCase();
  const profile = findRoleProfile(normalizedRole);

  if (profile) {
    return matchWithProfile(targetRole, profile, structuredResume, featureVector);
  }

  return matchWithoutProfile(targetRole, structuredResume, featureVector);
}

/**
 * Saves role matches to localStorage.
 * @param {object} matches
 */
export function saveRoleMatches(matches) {
  try {
    localStorage.setItem(ROLE_MATCHES_KEY, JSON.stringify({
      matches,
      savedAt: new Date().toISOString(),
    }));
  } catch (_) {}
}

/**
 * Retrieves saved role matches.
 * @returns {object|null}
 */
export function getRoleMatches() {
  try {
    const raw = localStorage.getItem(ROLE_MATCHES_KEY);
    return raw ? JSON.parse(raw)?.matches || null : null;
  } catch (_) {
    return null;
  }
}

// ─── Matching logic ───────────────────────────────────────────────────────────

function findRoleProfile(normalizedRole) {
  // Exact match
  if (ROLE_PROFILES[normalizedRole]) return ROLE_PROFILES[normalizedRole];

  // Keyword match
  for (const [profileKey, profile] of Object.entries(ROLE_PROFILES)) {
    if (profile.keywords.some((kw) => normalizedRole.includes(kw) || kw.includes(normalizedRole))) {
      return profile;
    }
  }

  return null;
}

function matchWithProfile(targetRole, profile, structuredResume, featureVector) {
  const fv = featureVector || {};
  const allSkills = extractAllSkills(structuredResume);
  const rawText = getRawText(structuredResume);

  // Skill match against contextual skills (not word fragments)
  const matchedContextualSkills = profile.contextualSkills.filter((skill) =>
    allSkills.some((s) => normalizeText(s).includes(normalizeText(skill)) || normalizeText(skill).includes(normalizeText(s))) ||
    rawText.toLowerCase().includes(skill.toLowerCase())
  );

  const skillMatchRatio = matchedContextualSkills.length / Math.max(profile.contextualSkills.length, 1);

  // Domain strength
  const domainStr = getDomainStrength(fv, profile.domain);

  // Leadership requirement
  const leadershipFit = profile.leadership
    ? (fv.leadershipStrength || 0)
    : 1.0;

  // Seniority alignment
  const seniorityFit = computeSeniorityFit(profile.seniority, fv.seniorityScore || 0);

  // Overall fit score (0-100)
  const fitScore = Math.round(
    skillMatchRatio * 40 +
    domainStr * 30 +
    leadershipFit * 15 +
    seniorityFit * 15
  );

  const fitLevel = getFitLevel(fitScore);

  // Gaps: missing contextual skills (not word fragments)
  const gaps = profile.contextualSkills.filter((skill) =>
    !matchedContextualSkills.includes(skill)
  );

  // Why they fit
  const whyFits = buildWhyFits(matchedContextualSkills, fv, profile, structuredResume);

  return {
    targetRole,
    fitScore: Math.min(100, Math.max(0, fitScore)),
    fitLevel,
    matchedContextualSkills,
    gaps: gaps.slice(0, 6),
    whyFits,
    improvementTips: buildImprovementTips(gaps, fv, profile),
    matchingSkills: matchedContextualSkills,
    relevantExperience: extractRelevantExperience(structuredResume, profile),
    roleProfile: profile.domain,
  };
}

function matchWithoutProfile(targetRole, structuredResume, featureVector) {
  const fv = featureVector || {};
  const allSkills = extractAllSkills(structuredResume);
  const rawText = getRawText(structuredResume);
  const normalizedRole = normalizeText(targetRole).toLowerCase();

  // Find skills that relate to the role phrase (not individual words)
  const matchingSkills = allSkills.filter((skill) => {
    const s = normalizeText(skill).toLowerCase();
    return normalizedRole.includes(s) || s.includes(normalizedRole.split(" ")[0]);
  });

  // Check experience for role-related content
  const relevantExp = (structuredResume.experience || []).filter((exp) => {
    const expText = normalizeText(`${exp.jobTitle} ${exp.description}`).toLowerCase();
    return normalizedRole.split(" ").some((word) => word.length > 3 && expText.includes(word));
  });

  const fitScore = Math.round(
    (matchingSkills.length / Math.max(allSkills.length * 0.3, 1)) * 50 +
    (relevantExp.length > 0 ? 30 : 0) +
    (fv.recruiterConfidence || 0) * 20
  );

  return {
    targetRole,
    fitScore: Math.min(100, Math.max(0, fitScore)),
    fitLevel: getFitLevel(fitScore),
    matchedContextualSkills: matchingSkills,
    gaps: buildGenericGaps(normalizedRole, allSkills),
    whyFits: matchingSkills.length > 0
      ? [`Your resume shows ${matchingSkills.slice(0, 3).join(", ")} experience relevant to this role.`]
      : [],
    improvementTips: fitScore < 50
      ? ["Build more experience in this domain to strengthen your fit."]
      : [],
    matchingSkills,
    relevantExperience: relevantExp.slice(0, 2).map((e) => ({
      title: e.jobTitle,
      company: e.company,
    })),
    roleProfile: "general",
  };
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function computeSeniorityFit(requiredSeniority, candidateSeniorityScore) {
  const seniorityMap = {
    executive: 0.90, principal: 0.80, lead: 0.70,
    senior: 0.60, mid: 0.45, junior: 0.25, entry: 0.15,
  };
  const required = seniorityMap[requiredSeniority] || 0.45;
  const diff = Math.abs(candidateSeniorityScore - required);
  return Math.max(0, 1 - diff * 2);
}

function getFitLevel(score) {
  if (score >= 75) return "Strong Fit";
  if (score >= 55) return "Good Fit";
  if (score >= 35) return "Moderate Fit";
  return "Weak Fit";
}

function buildWhyFits(matchedSkills, fv, profile, structuredResume) {
  const reasons = [];

  if (matchedSkills.length > 0) {
    reasons.push(`Resume demonstrates ${matchedSkills.slice(0, 3).join(", ")} experience directly relevant to this role.`);
  }
  if (profile.leadership && (fv.leadershipStrength || 0) >= 0.55) {
    reasons.push("Leadership signals align with the management requirements of this role.");
  }
  if ((fv.metricDensity || 0) >= 0.40) {
    reasons.push("Quantified impact evidence strengthens fit for performance-oriented roles.");
  }

  return reasons.slice(0, 3);
}

function buildImprovementTips(gaps, fv, profile) {
  const tips = [];

  if (gaps.length > 0) {
    tips.push(`Strengthen experience with: ${gaps.slice(0, 3).join(", ")}.`);
  }
  if (profile.leadership && (fv.leadershipStrength || 0) < 0.40) {
    tips.push("Add evidence of team leadership, mentoring, or organizational influence.");
  }
  if ((fv.metricDensity || 0) < 0.30) {
    tips.push("Add quantified outcomes to experience bullets to demonstrate measurable impact.");
  }

  return tips.slice(0, 3);
}

function buildGenericGaps(normalizedRole, allSkills) {
  const roleKeywordMap = {
    manager: ["stakeholder communication", "project planning", "team coordination", "reporting"],
    lead: ["technical leadership", "mentoring", "code review", "architecture decisions"],
    analyst: ["data analysis", "reporting", "sql", "visualization"],
    designer: ["user research", "prototyping", "design systems", "figma"],
    engineer: ["system design", "testing", "version control", "debugging"],
    developer: ["version control", "testing", "code review", "deployment"],
  };

  const gaps = [];
  for (const [keyword, skills] of Object.entries(roleKeywordMap)) {
    if (normalizedRole.includes(keyword)) {
      for (const skill of skills) {
        if (!allSkills.some((s) => normalizeText(s).includes(normalizeText(skill)))) {
          gaps.push(skill);
        }
      }
    }
  }

  return [...new Set(gaps)].slice(0, 5);
}

function extractRelevantExperience(structuredResume, profile) {
  return (structuredResume.experience || [])
    .filter((exp) => {
      const text = normalizeText(`${exp.jobTitle} ${exp.description}`).toLowerCase();
      return profile.keywords.some((kw) => text.includes(kw)) ||
             profile.contextualSkills.some((skill) => text.includes(normalizeText(skill)));
    })
    .slice(0, 2)
    .map((e) => ({ title: e.jobTitle, company: e.company }));
}

function extractAllSkills(structuredResume) {
  const skills = structuredResume.skills || {};
  const all = [];
  for (const arr of Object.values(skills)) {
    if (Array.isArray(arr)) all.push(...arr);
  }
  return [...new Set(all.filter(Boolean).map((s) => String(s).trim()))];
}

function getRawText(structuredResume) {
  try {
    return localStorage.getItem("APPLYSMART_RESUME_TEXT") || "";
  } catch (_) {
    return "";
  }
}

function buildEmptyRoleMatch(targetRole) {
  return {
    targetRole: targetRole || "Unknown",
    fitScore: 0,
    fitLevel: "Weak Fit",
    matchedContextualSkills: [],
    gaps: [],
    whyFits: [],
    improvementTips: [],
    matchingSkills: [],
    relevantExperience: [],
    roleProfile: "unknown",
  };
}
