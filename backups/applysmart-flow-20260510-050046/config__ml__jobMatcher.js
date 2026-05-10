/**
 * jobMatcher.js
 *
 * Resume-to-job skill matching and target-role fit analysis.
 *
 * Key fix: analyzeFitForTargetRole treats the target role as a PHRASE and
 * uses roleRules for contextual gap detection.  It never splits the role
 * title into individual words to derive skill gaps.
 *
 * Enhanced: Considers current employment context for career transition analysis.
 */

import {
  extractSkillsFromText,
  extractKeywordsFromText,
  getDisplaySkills,
} from "./skillExtractor.js";
import { normalizeText } from "./textProcessor.js";
import { roleRules, findRoleRule } from "./roleRules.js";

// ─── Basic resume ↔ job description matching ─────────────────────────────────

export function matchResumeToJob({ resumeText, jobDescription }) {
  const resumeSkills = extractSkillsFromText(resumeText);
  const jobSkills = extractSkillsFromText(jobDescription);
  const matchedSkills = jobSkills.filter((s) => resumeSkills.includes(s));
  const missingSkills = jobSkills.filter((s) => !resumeSkills.includes(s));
  const score =
    jobSkills.length === 0
      ? 50
      : clampScore((matchedSkills.length / jobSkills.length) * 100);

  return {
    provider: "Local ML",
    score,
    matchedSkills,
    missingSkills,
    jobSkills,
    resumeSkills,
    keywords: extractKeywordsFromText(jobDescription),
    summary: buildSummary(score, matchedSkills, missingSkills, jobSkills),
  };
}

export function matchResumeToGeneratedJobs(resumeAnalysis, jobs) {
  const resumeSkills = resumeAnalysis?.skills || [];
  const currentJob = getCurrentPrimaryJob();
  const partTimeJobs = getPartTimeJobs();

  return (jobs || [])
    .map((job) => {
      const jobSkills = [
        ...(job.requiredSkills || []),
        ...(job.niceToHaveSkills || []),
      ].map((s) => String(s).toLowerCase());
      const requiredSkills = (job.requiredSkills || []).map((s) =>
        String(s).toLowerCase(),
      );
      const matchedSkills = jobSkills.filter((s) => resumeSkills.includes(s));
      const missingSkills = requiredSkills.filter(
        (s) => !resumeSkills.includes(s),
      );
      
      let baseScore =
        requiredSkills.length === 0
          ? 50
          : clampScore((matchedSkills.length / requiredSkills.length) * 100);

      // Career progression bonus
      if (currentJob && isCareerProgression(currentJob.role, job.title)) {
        baseScore += 10;
      }

      // Career transition bonus
      if (currentJob && isCareerTransition(currentJob.role, job.title, matchedSkills)) {
        baseScore += 5;
      }

      return { ...job, score: clampScore(baseScore), matchedSkills, missingSkills };
    })
    .sort((a, b) => b.score - a.score);
}

// ─── Target role fit analysis ─────────────────────────────────────────────────

/**
 * Analyzes how well a resume fits a target role.
 *
 * Uses roleRules for known roles so gaps are CONTEXTUAL (e.g. "project planning"
 * for "Project Manager"), never individual words from the role title.
 *
 * For unknown roles, compares the full phrase against resume content.
 *
 * @param {object} structuredResume - Structured resume data from Groq
 * @param {string} targetRole       - Free-text role input from the user
 * @returns {object} Fit analysis result
 */
export function analyzeFitForTargetRole(structuredResume, targetRole) {
  if (!structuredResume || !targetRole) {
    return emptyFitResult(targetRole);
  }

  const resumeSkills = getDisplaySkills(structuredResume).map((s) =>
    String(s).toLowerCase(),
  );

  // ── Try to find a matching role rule ────────────────────────────────────────
  const rule = findRoleRule(targetRole);

  if (rule) {
    return analyzeWithRoleRule(structuredResume, targetRole, rule, resumeSkills);
  }

  // ── Unknown role: contextual phrase matching ─────────────────────────────────
  return analyzeUnknownRole(structuredResume, targetRole, resumeSkills);
}

// ─── Internal helpers ─────────────────────────────────────────────────────────

function analyzeWithRoleRule(structuredResume, targetRole, rule, resumeSkills) {
  const requiredMatched = rule.requiredSkills.filter((s) =>
    resumeSkills.includes(s.toLowerCase()),
  );
  const niceMatched = rule.niceToHaveSkills.filter((s) =>
    resumeSkills.includes(s.toLowerCase()),
  );
  const allMatched = [...requiredMatched, ...niceMatched];

  // Gaps come from the role's required skills, NOT from splitting the role title
  const gaps = rule.requiredSkills.filter(
    (s) => !resumeSkills.includes(s.toLowerCase()),
  );

  const requiredScore =
    rule.requiredSkills.length === 0
      ? 50
      : (requiredMatched.length / rule.requiredSkills.length) * 70;
  const niceScore =
    rule.niceToHaveSkills.length === 0
      ? 0
      : (niceMatched.length / rule.niceToHaveSkills.length) * 20;
  const experienceBonus = hasRelevantExperience(structuredResume, rule) ? 10 : 0;
  const fitScore = clampScore(requiredScore + niceScore + experienceBonus);

  const fitLevel = getFitLevel(fitScore);

  const whyFits = buildWhyFits(allMatched, structuredResume, rule);
  const improvementTips = buildImprovementTips(gaps, fitScore, resumeSkills);
  const relevantExperience = getRelevantExperience(structuredResume, rule);

  return {
    targetRole,
    fitScore,
    fitLevel,
    whyFits,
    gaps,
    matchingSkills: allMatched,
    relevantExperience,
    improvementTips,
  };
}

function analyzeUnknownRole(structuredResume, targetRole, resumeSkills) {
  const normalisedRole = normalizeText(targetRole);

  // Build a rich context string from the resume to compare against
  const resumeContext = buildResumeContext(structuredResume);
  const normalisedContext = normalizeText(resumeContext);

  // Check how much of the role phrase appears in the resume context
  const roleWords = normalisedRole
    .split(/\s+/)
    .filter((w) => w.length > 3); // only meaningful words

  const contextMatches = roleWords.filter((w) =>
    normalisedContext.includes(w),
  );
  const phraseScore =
    roleWords.length === 0
      ? 50
      : (contextMatches.length / roleWords.length) * 60;

  // Skill score: how many resume skills appear in the role phrase
  const skillMatches = resumeSkills.filter((s) =>
    normalisedRole.includes(normalizeText(s)),
  );
  const skillScore = Math.min(40, skillMatches.length * 8);

  const fitScore = clampScore(phraseScore + skillScore);
  const fitLevel = getFitLevel(fitScore);

  // Gaps: look for common professional skills not in resume
  const genericGaps = buildGenericGaps(normalisedRole, resumeSkills);

  const improvementTips = [];
  if (genericGaps.length > 0) {
    improvementTips.push(
      `Consider developing: ${genericGaps.slice(0, 3).join(", ")}`,
    );
  }
  if (fitScore < 50) {
    improvementTips.push(
      "Build more experience in this domain to strengthen your fit.",
    );
  }

  return {
    targetRole,
    fitScore,
    fitLevel,
    whyFits: skillMatches.slice(0, 5),
    gaps: genericGaps,
    matchingSkills: skillMatches,
    relevantExperience: getRelevantExperience(structuredResume, null),
    improvementTips,
  };
}

function buildResumeContext(structuredResume) {
  const parts = [];

  const profile = structuredResume?.profile || {};
  if (profile.professionalHeadline) parts.push(profile.professionalHeadline);
  if (profile.professionalSummary) parts.push(profile.professionalSummary);

  const experience = structuredResume?.experience || [];
  for (const exp of experience.slice(0, 5)) {
    if (exp.jobTitle) parts.push(exp.jobTitle);
    if (exp.briefDescription) parts.push(exp.briefDescription);
    if (Array.isArray(exp.responsibilities)) {
      parts.push(...exp.responsibilities.slice(0, 2));
    }
  }

  const careerSignals = structuredResume?.careerSignals || {};
  if (Array.isArray(careerSignals.candidateFitForRoles)) {
    parts.push(...careerSignals.candidateFitForRoles);
  }

  const keywords = structuredResume?.keywords || {};
  if (Array.isArray(keywords.domainExpertise)) {
    parts.push(...keywords.domainExpertise);
  }

  return parts.join(" ");
}

function buildGenericGaps(normalisedRole, resumeSkills) {
  // Map common role keywords to expected contextual skills
  const roleSkillMap = {
    manager: [
      "team leadership",
      "stakeholder communication",
      "planning",
      "reporting",
    ],
    lead: ["mentoring", "technical leadership", "code review", "planning"],
    analyst: ["data analysis", "reporting", "sql", "excel"],
    designer: ["figma", "wireframing", "user research", "prototyping"],
    engineer: ["system design", "testing", "version control", "debugging"],
    developer: ["version control", "testing", "debugging", "code review"],
    architect: [
      "system design",
      "scalability",
      "cloud infrastructure",
      "documentation",
    ],
    consultant: [
      "client communication",
      "requirements gathering",
      "documentation",
      "presentation",
    ],
    coordinator: [
      "scheduling",
      "communication",
      "documentation",
      "organisation",
    ],
    specialist: ["domain expertise", "research", "documentation", "reporting"],
  };

  const gaps = [];
  for (const [keyword, skills] of Object.entries(roleSkillMap)) {
    if (normalisedRole.includes(keyword)) {
      for (const skill of skills) {
        if (!resumeSkills.includes(skill.toLowerCase())) {
          gaps.push(skill);
        }
      }
    }
  }

  return [...new Set(gaps)].slice(0, 5);
}

function hasRelevantExperience(structuredResume, rule) {
  const experience = structuredResume?.experience || [];
  const keywords = [
    rule.title.toLowerCase(),
    ...rule.relatedKeywords,
    ...rule.requiredSkills,
  ];

  return experience.some((exp) => {
    const text = normalizeText(
      `${exp.jobTitle || ""} ${exp.briefDescription || ""}`,
    );
    return keywords.some((kw) => text.includes(normalizeText(kw)));
  });
}

function getRelevantExperience(structuredResume, rule) {
  const experience = structuredResume?.experience || [];

  if (!rule) {
    return experience.slice(0, 2).map((exp) => ({
      title: exp.jobTitle || "",
      company: exp.companyName || "",
      highlights: (exp.achievementsMetrics || []).slice(0, 2),
    }));
  }

  const keywords = [
    rule.title.toLowerCase(),
    ...rule.relatedKeywords,
    ...rule.requiredSkills,
  ];

  return experience
    .filter((exp) => {
      const text = normalizeText(
        `${exp.jobTitle || ""} ${exp.briefDescription || ""}`,
      );
      return keywords.some((kw) => text.includes(normalizeText(kw)));
    })
    .slice(0, 3)
    .map((exp) => ({
      title: exp.jobTitle || "",
      company: exp.companyName || "",
      highlights: (exp.achievementsMetrics || []).slice(0, 2),
    }));
}

function buildWhyFits(matchedSkills, structuredResume, rule) {
  const reasons = [];

  if (matchedSkills.length > 0) {
    reasons.push(
      `Your resume shows ${matchedSkills.slice(0, 4).join(", ")} experience.`,
    );
  }

  const headline = structuredResume?.profile?.professionalHeadline || "";
  if (headline && rule.relatedKeywords.some((kw) => headline.toLowerCase().includes(kw))) {
    reasons.push(`Your professional headline aligns with ${rule.title}.`);
  }

  return reasons;
}

function buildImprovementTips(gaps, fitScore, resumeSkills) {
  const tips = [];

  if (gaps.length > 0) {
    tips.push(
      `Consider gaining experience with: ${gaps.slice(0, 3).join(", ")}.`,
    );
  }
  if (fitScore < 50) {
    tips.push(
      "Build more projects or work experience in this domain to strengthen your fit.",
    );
  }
  if (resumeSkills.length < 5) {
    tips.push(
      "Develop more technical skills to broaden career opportunities in this role.",
    );
  }

  return tips;
}

function getFitLevel(score) {
  if (score >= 75) return "Strong fit";
  if (score >= 50) return "Moderate fit";
  return "Low fit";
}

function emptyFitResult(targetRole) {
  return {
    targetRole: targetRole || "Unknown",
    fitScore: 0,
    fitLevel: "No data",
    whyFits: [],
    gaps: [],
    matchingSkills: [],
    relevantExperience: [],
    improvementTips: [],
  };
}

function buildSummary(score, matchedSkills, missingSkills, jobSkills) {
  if (jobSkills.length === 0) {
    return "No known job skills were detected, so the local matcher returned a neutral score.";
  }
  if (score >= 75) {
    return `Strong match. Your resume includes ${matchedSkills.length} of ${jobSkills.length} detected job skills.`;
  }
  if (score >= 50) {
    return `Moderate match. Add truthful examples for missing skills: ${missingSkills.join(", ")}.`;
  }
  return "Low match. The resume is missing many of the skills detected in the job description.";
}

function clampScore(score) {
  return Math.max(0, Math.min(100, Math.round(score)));
}

// ─── Current employment context helpers ─────────────────────────────────────────

/**
 * Gets current primary job from applications.
 */
function getCurrentPrimaryJob() {
  const applications = getApplications();
  const primaryJob = applications.find(app =>
    app.employmentType === "Primary Job" &&
    app.status === "Hired"
  );

  if (primaryJob) {
    return {
      role: primaryJob.role,
      company: primaryJob.company,
      employmentType: primaryJob.employmentType
    };
  }

  return null;
}

/**
 * Gets part-time jobs from applications.
 */
function getPartTimeJobs() {
  const applications = getApplications();
  return applications
    .filter(app => app.employmentType === "Part Time" && app.status === "Hired")
    .map(app => ({
      role: app.role,
      company: app.company,
      employmentType: app.employmentType
    }));
}

function getApplications() {
  try {
    return JSON.parse(localStorage.getItem("applications")) || [];
  } catch (_) {
    return [];
  }
}

/**
 * Checks if target is a career progression from current role.
 */
function isCareerProgression(currentRole, targetRole) {
  if (!currentRole || !targetRole) return false;
  
  const current = normalizeText(currentRole);
  const target = normalizeText(targetRole);
  
  const progressions = [
    ["junior", "mid", "senior", "lead"],
    ["associate", "senior", "lead", "principal"],
    ["developer", "senior developer", "lead developer", "tech lead"],
    ["engineer", "senior engineer", "lead engineer", "principal engineer"],
    ["analyst", "senior analyst", "lead analyst"],
    ["designer", "senior designer", "lead designer"],
  ];
  
  for (const progression of progressions) {
    const currentIndex = progression.findIndex(p => current.includes(p));
    const targetIndex = progression.findIndex(p => target.includes(p));
    
    if (currentIndex !== -1 && targetIndex !== -1 && targetIndex > currentIndex) {
      return true;
    }
  }
  
  return false;
}

/**
 * Checks if target is a career transition (different domain but relevant skills).
 */
function isCareerTransition(currentRole, targetRole, matchedSkills) {
  if (!currentRole || !targetRole) return false;
  
  const current = normalizeText(currentRole);
  const target = normalizeText(targetRole);
  
  const domains = ["engineer", "developer", "designer", "analyst", "manager", "marketing", "sales"];
  const currentDomain = domains.find(d => current.includes(d));
  const targetDomain = domains.find(d => target.includes(d));
  
  if (currentDomain && targetDomain && currentDomain !== targetDomain) {
    return matchedSkills && matchedSkills.length >= 3;
  }
  
  return false;
}
