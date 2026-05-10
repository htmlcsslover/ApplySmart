/**
 * roleRecommender.js
 *
 * Recommends roles from resume text or structured resume data.
 * Uses roleRules for scoring; deduplicates results.
 * Considers current employment for career transition analysis.
 */

import { roleRules } from "./roleRules.js";
import { extractSkillsFromText } from "./skillExtractor.js";
import { dedupeArray } from "./textProcessor.js";

/**
 * Scores all role rules against a resume and returns the top matches.
 * Accepts either raw resume text or a structured resume object.
 *
 * @param {string|object} resumeInput - Raw resume text or structured resume
 * @returns {Array} Top 5 scored role matches
 */
export function recommendRolesFromResume(resumeInput) {
  const resumeSkills = extractResumeSkills(resumeInput);

  return roleRules
    .map((role) => {
      const requiredMatches = role.requiredSkills.filter((s) =>
        resumeSkills.includes(s.toLowerCase()),
      );
      const niceToHaveMatches = role.niceToHaveSkills.filter((s) =>
        resumeSkills.includes(s.toLowerCase()),
      );
      const matchedSkills = [...requiredMatches, ...niceToHaveMatches];
      const missingSkills = [
        ...role.requiredSkills,
        ...role.niceToHaveSkills,
      ].filter((s) => !resumeSkills.includes(s.toLowerCase()));

      const requiredScore =
        role.requiredSkills.length === 0
          ? 0
          : (requiredMatches.length / role.requiredSkills.length) * 75;
      const niceToHaveScore =
        role.niceToHaveSkills.length === 0
          ? 0
          : (niceToHaveMatches.length / role.niceToHaveSkills.length) * 25;

      return {
        title: role.title,
        score: Math.round(requiredScore + niceToHaveScore),
        matchedSkills,
        missingSkills,
        description: role.description,
      };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);
}

/**
 * Gets suggested roles from structured resume analysis.
 * Combines Groq suggestions with career signal roles, considers current employment, then deduplicates.
 *
 * @param {object} structuredResume - Structured resume data from Groq
 * @returns {object[]} Deduplicated suggested role objects with scores
 */
export function getSuggestedRoles(structuredResume) {
  if (!structuredResume) return [];

  const roles = [];
  const currentJob = getCurrentPrimaryJob();
  const partTimeJobs = getPartTimeJobs();

  // Primary: Groq-provided suggestions (handle both new and legacy shape)
  const groqRoles =
    structuredResume.suggestions?.suggestedRoles ||
    structuredResume.suggestions?.suggestedRolesBasedOnResume ||
    [];
  if (Array.isArray(groqRoles)) {
    groqRoles.forEach(role => {
      const normalized = normalizeGroqRole(role);
      if (!normalized) return;
      roles.push({
        ...normalized,
        score: normalized.score || 75,
        source: "groq",
      });
    });
  }

  // Secondary: career signal fit roles
  if (Array.isArray(structuredResume.careerSignals?.candidateFitForRoles)) {
    structuredResume.careerSignals.candidateFitForRoles.forEach(role => {
      const normalized = normalizeGroqRole(role);
      if (!normalized) return;
      roles.push({
        ...normalized,
        score: normalized.score || 65,
        source: "careerSignals",
      });
    });
  }

  // Tertiary: local ML role scoring with current employment context
  const localRoles = recommendRolesFromResumeWithContext(structuredResume, currentJob, partTimeJobs)
    .filter((r) => r.score >= 30);
  roles.push(...localRoles);

  // Deduplicate by title, keeping highest score
  const deduplicated = dedupeRolesByTitle(roles);

  // Sort by score
  return deduplicated.sort((a, b) => b.score - a.score).slice(0, 8);
}

/**
 * Recommends roles considering current employment context.
 * Prioritizes career progression and transition opportunities.
 */
function recommendRolesFromResumeWithContext(structuredResume, currentJob, partTimeJobs) {
  const resumeSkills = extractResumeSkills(structuredResume);
  const currentRole = currentJob?.role || currentJob?.jobTitle || "";
  
  return roleRules
    .map((role) => {
      const requiredMatches = role.requiredSkills.filter((s) =>
        resumeSkills.includes(s.toLowerCase()),
      );
      const niceToHaveMatches = role.niceToHaveSkills.filter((s) =>
        resumeSkills.includes(s.toLowerCase()),
      );
      const matchedSkills = [...requiredMatches, ...niceToHaveMatches];
      const missingSkills = [
        ...role.requiredSkills,
        ...role.niceToHaveSkills,
      ].filter((s) => !resumeSkills.includes(s.toLowerCase()));

      let baseScore = 0;
      const requiredScore =
        role.requiredSkills.length === 0
          ? 0
          : (requiredMatches.length / role.requiredSkills.length) * 75;
      const niceToHaveScore =
        role.niceToHaveSkills.length === 0
          ? 0
          : (niceToHaveMatches.length / role.niceToHaveSkills.length) * 25;

      baseScore = requiredScore + niceToHaveScore;

      // Career progression bonus
      if (currentRole && isCareerProgression(currentRole, role.title)) {
        baseScore += 15;
      }

      // Career transition bonus (if user has relevant skills)
      if (currentRole && isCareerTransition(currentRole, role.title, matchedSkills)) {
        baseScore += 10;
      }

      // Same domain bonus
      if (currentRole && isInSameDomain(currentRole, role.title)) {
        baseScore += 5;
      }

      return {
        title: role.title,
        score: Math.round(baseScore),
        matchedSkills,
        missingSkills,
        description: role.description,
        fitReason: role.description,
        matchingSkills: matchedSkills,
        careerPathRelevance: buildCareerPathRelevance(structuredResume, role.title, currentRole),
        source: "localML"
      };
    });
}

function normalizeGroqRole(role) {
  if (typeof role === "string") {
    const title = role.trim();
    return title
      ? { title, fitReason: "", matchingSkills: [], careerPathRelevance: "", score: 75 }
      : null;
  }

  if (!role || typeof role !== "object") return null;

  const title = String(role.title || role.role || role.jobTitle || role.name || "").trim();
  if (!title) return null;

  return {
    title,
    fitReason: String(role.fitReason || role.reason || role.whyItFits || role.whyItMatches || "").trim(),
    matchingSkills: normalizeArray(role.matchingSkills || role.skills || role.skillsUsed),
    careerPathRelevance: String(role.careerPathRelevance || role.relevance || role.careerSignal || "").trim(),
    score: Number(role.score || role.fitScore || 75),
  };
}

function normalizeArray(value) {
  return Array.isArray(value)
    ? value.map((item) => String(item || "").trim()).filter(Boolean)
    : [];
}

function buildCareerPathRelevance(structuredResume, roleTitle, currentRole) {
  const titles = (structuredResume?.experience || [])
    .map((exp) => exp.jobTitle || exp.title)
    .filter(Boolean)
    .slice(0, 3);
  const signals = [currentRole, ...titles].filter(Boolean);
  if (!signals.length) return "Suggested from resume skills, projects, and education signals.";
  return `Connects ${signals.join(", ")} toward ${roleTitle}.`;
}

/**
 * Deduplicates roles by title, keeping the highest score.
 */
function dedupeRolesByTitle(roles) {
  const roleMap = new Map();
  
  roles.forEach(role => {
    if (!role?.title) return;
    const normalizedTitle = normalizeText(role.title).toLowerCase();
    const existing = roleMap.get(normalizedTitle);
    
    if (!existing || role.score > existing.score) {
      roleMap.set(normalizedTitle, role);
    }
  });
  
  return Array.from(roleMap.values());
}

/**
 * Normalizes text for comparison.
 */
function normalizeText(text) {
  return String(text || "").trim().toLowerCase();
}

/**
 * Checks if target is a career progression from current.
 */
function isCareerProgression(currentRole, targetRole) {
  const current = normalizeText(currentRole);
  const target = normalizeText(targetRole);
  
  const progressions = [
    ["junior", "mid", "senior", "lead"],
    ["associate", "senior", "lead", "principal"],
    ["developer", "senior developer", "lead developer", "tech lead"],
    ["engineer", "senior engineer", "lead engineer", "principal engineer"],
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
  const current = normalizeText(currentRole);
  const target = normalizeText(targetRole);
  
  const domains = ["engineer", "developer", "designer", "analyst", "manager", "marketing", "sales"];
  const currentDomain = domains.find(d => current.includes(d));
  const targetDomain = domains.find(d => target.includes(d));
  
  if (currentDomain && targetDomain && currentDomain !== targetDomain) {
    return matchedSkills.length >= 3;
  }
  
  return false;
}

/**
 * Checks if roles are in the same domain.
 */
function isInSameDomain(currentRole, targetRole) {
  const current = normalizeText(currentRole);
  const target = normalizeText(targetRole);
  
  const domains = ["engineer", "developer", "designer", "analyst", "manager"];
  const currentDomain = domains.find(d => current.includes(d));
  const targetDomain = domains.find(d => target.includes(d));
  
  return currentDomain && targetDomain && currentDomain === targetDomain;
}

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

// ─── Private helpers ──────────────────────────────────────────────────────────

function extractResumeSkills(resumeInput) {
  if (!resumeInput) return [];

  // Structured resume object
  if (typeof resumeInput === "object" && resumeInput.skills) {
    const skillsObj = resumeInput.skills;
    const all = [];
    for (const arr of Object.values(skillsObj)) {
      if (Array.isArray(arr)) all.push(...arr);
    }
    return all.map((s) => String(s).toLowerCase());
  }

  // Array of skills
  if (Array.isArray(resumeInput)) {
    return resumeInput.map((s) => String(s).toLowerCase());
  }

  // Raw text
  return extractSkillsFromText(String(resumeInput)).map((s) =>
    String(s).toLowerCase(),
  );
}
