/**
 * canonicalModel.js — Single source of truth for resume analysis data.
 *
 * EVERY render path reads from this shape. Nothing else.
 *
 * Canonical flow:
 *   Groq JSON / local parse → buildCanonical*() → save to localStorage → render
 */

import { createResumeHash } from "./resumeStorage.js";
import {
  buildCategorizedSkillBuckets,
  dedupeSkillsBySemanticMeaning,
} from "./resumeSkillClassifier.js";

// ─── Schema helpers ───────────────────────────────────────────────────────────

function str(v) {
  if (v === null || v === undefined) return "";
  return String(v).replace(/\s+/g, " ").trim();
}

function strArr(v) {
  if (!Array.isArray(v)) return [];
  const seen = new Set();
  return v
    .map((x) => str(typeof x === "object" && x !== null ? (x.name || x.title || x.text || x.skill || "") : x))
    .filter((x) => {
      if (!x || x.length < 2) return false;
      const k = x.toLowerCase();
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
}

function isFullSentence(s) {
  const words = s.split(/\s+/);
  return words.length > 5 || (s.length > 50 && !s.includes(","));
}

function filterSkillArray(arr) {
  return strArr(arr).filter((s) => !isFullSentence(s) && s.length <= 60);
}

function clamp01(v) {
  return Math.max(0, Math.min(1, Number(v) || 0));
}

function isPlaceholder(v) {
  const l = str(v).toLowerCase();
  return ["", "unknown", "unknown title", "unknown company", "n/a", "not provided", "not specified", "none"].includes(l);
}

// ─── Empty canonical ──────────────────────────────────────────────────────────

export function buildEmptyCanonical() {
  return {
    resumeId: "",
    source: "local",
    analyzedAt: new Date().toISOString(),

    profile: {
      name: "", title: "", email: "", phone: "", location: "", links: [], summary: "",
    },

    experience: [],
    education: [],
    certifications: [],
    projects: [],

    skills: {
      technical: [], soft: [], businessOperations: [], customerSupport: [],
      projectManagement: [], financeAccounting: [], cloudSecurity: [], designUx: [],
    },

    careerHighlights: [],

    careerIntelligence: {
      strengths: [], gaps: [], upskillRecommendations: [],
      suggestedRoles: [], suggestedJobs: [], targetRoleAnalysis: null,
      resumeFeedback: [], careerRoadmap: {},
    },

    confidence: {
      overall: 0, profile: 0, experience: 0, skills: 0,
      certifications: 0, careerIntelligence: 0,
    },
  };
}

// ─── Build from Groq response ─────────────────────────────────────────────────

export function buildCanonicalFromGroq(groqData, resumeText) {
  const raw = groqData || {};
  const canonical = buildEmptyCanonical();

  canonical.resumeId = createResumeHash(resumeText || "");
  canonical.source = "groq";
  canonical.analyzedAt = new Date().toISOString();

  // Profile
  const p = raw.profile || {};
  const contact = p.contactInformation || {};
  canonical.profile = {
    name: str(p.fullName || p.name || ""),
    title: str(p.professionalHeadline || p.title || ""),
    email: str(p.email || contact.email || ""),
    phone: str(p.phone || contact.phoneNumber || contact.phone || ""),
    location: str(p.location || contact.location || ""),
    links: filterLinks(p),
    summary: cleanSummary(str(p.summary || p.professionalSummary || "")),
  };

  // Experience
  canonical.experience = normalizeExperienceArray(raw.experience);

  // Education
  canonical.education = normalizeEducationArray(raw.education);

  // Certifications
  canonical.certifications = normalizeCertArray(raw.certifications);

  // Projects
  canonical.projects = normalizeProjectArray(raw.projects);

  // Skills — merge all Groq skill categories into our canonical categories
  canonical.skills = buildCanonicalSkills(raw.skills, raw.experience, raw.certifications);

  // Career highlights
  canonical.careerHighlights = strArr(raw.careerHighlights || []).slice(0, 24);

  // Career Intelligence
  canonical.careerIntelligence = buildCanonicalCareerIntelligence(raw);

  // Confidence
  canonical.confidence = computeConfidence(canonical);

  return canonical;
}

// ─── Build from local parser ──────────────────────────────────────────────────

export function buildCanonicalFromLocal(parsedData, careerIntel, resumeText) {
  const canonical = buildEmptyCanonical();

  canonical.resumeId = createResumeHash(resumeText || "");
  canonical.source = "local";
  canonical.analyzedAt = new Date().toISOString();

  // Profile
  const contact = parsedData?._contact || {};
  canonical.profile = {
    name: extractLikelyName(parsedData),
    title: careerIntel?.inferredTitle || inferTitleFromExperience(parsedData?.experiences),
    email: str(contact.email || ""),
    phone: str(contact.phone || ""),
    location: str(contact.location || ""),
    links: [str(contact.linkedin || "")].filter(Boolean),
    summary: cleanSummary(str(parsedData?.profile || "")),
  };

  // Experience
  canonical.experience = (parsedData?.experiences || [])
    .filter((e) => e && (e.jobTitle || e.title || e.company))
    .map((e) => ({
      role: str(e.jobTitle || e.title || ""),
      company: str(e.company || ""),
      location: "",
      startDate: "",
      endDate: "",
      summary: str(e.description || ""),
      achievements: strArr(e.achievements || []),
      skills: strArr(e.technologies || []),
    }))
    .filter((e) => !isPlaceholder(e.role) || !isPlaceholder(e.company));

  // Education
  canonical.education = (parsedData?.education || []).map((e) =>
    typeof e === "string"
      ? { institution: str(e), degree: "", field: "", date: "" }
      : { institution: str(e.institution || ""), degree: str(e.degree || ""), field: str(e.fieldOfStudy || ""), date: str(e.graduationDate || "") }
  ).filter((e) => e.institution || e.degree);

  // Certifications
  canonical.certifications = (parsedData?.certifications || []).map((c) =>
    typeof c === "string"
      ? { name: str(c), issuer: "", issuedDate: "", expirationDate: "", credentialId: "", category: "" }
      : { name: str(c.name || ""), issuer: str(c.issuer || ""), issuedDate: str(c.date || ""), expirationDate: "", credentialId: "", category: str(c.category || "") }
  ).filter((c) => c.name);

  // Projects
  canonical.projects = (parsedData?.projects || []).map((p) =>
    typeof p === "string"
      ? { name: str(p).slice(0, 80), description: str(p), technologies: [], achievements: [] }
      : { name: str(p.name || "").slice(0, 120), description: str(p.description || ""), technologies: strArr(p.technologies || []), achievements: strArr(p.achievements || []) }
  ).filter((p) => p.name);

  // Skills — merge parser skills + career intel skills
  const allSkills = [
    ...(parsedData?.skills || []),
    ...(parsedData?.softSkills || []),
    ...(careerIntel?.skills || []),
  ];
  canonical.skills = buildCanonicalSkillsFromFlat(allSkills);

  // Career highlights
  canonical.careerHighlights = strArr(parsedData?.careerHighlights || []).slice(0, 24);

  // Career Intelligence from local analysis
  if (careerIntel) {
    canonical.careerIntelligence = {
      strengths: normalizeStrengths(careerIntel.strengths || []),
      gaps: normalizeGaps(careerIntel.gaps || []),
      upskillRecommendations: normalizeUpskill(careerIntel.upskillRecommendations || []),
      suggestedRoles: normalizeSuggestedRoles(careerIntel.suggestedRoles || []),
      suggestedJobs: normalizeSuggestedJobs(careerIntel.suggestedJobs || []),
      targetRoleAnalysis: null,
      resumeFeedback: normalizeResumeFeedback(careerIntel.resumeFeedback || []),
      careerRoadmap: careerIntel.careerRoadmap || {},
    };
  }

  // Confidence
  canonical.confidence = computeConfidence(canonical);

  return canonical;
}

// ─── Internal normalizers ─────────────────────────────────────────────────────

function normalizeExperienceArray(experience) {
  if (!Array.isArray(experience)) return [];
  return experience
    .filter((e) => e && typeof e === "object")
    .map((e) => ({
      role: str(e.jobTitle || e.title || e.role || ""),
      company: str(e.company || e.companyName || ""),
      location: str(e.location || ""),
      startDate: str(e.startDate || ""),
      endDate: str(e.endDate || ""),
      summary: str(e.description || e.briefDescription || ""),
      achievements: strArr(e.achievements || e.achievementsMetrics || e.responsibilities || []),
      skills: filterSkillArray(e.technologies || e.technologiesUsed || []),
    }))
    .filter((e) => !isPlaceholder(e.role) || !isPlaceholder(e.company));
}

function normalizeEducationArray(education) {
  if (!Array.isArray(education)) return [];
  return education
    .filter((e) => e && typeof e === "object")
    .map((e) => ({
      institution: str(e.institution || e.school || ""),
      degree: str(e.degree || ""),
      field: str(e.fieldOfStudy || e.major || ""),
      date: str(e.graduationDate || e.date || ""),
    }))
    .filter((e) => !isPlaceholder(e.institution) || !isPlaceholder(e.degree));
}

function normalizeCertArray(certs) {
  if (!Array.isArray(certs)) return [];
  return certs
    .filter((c) => c && typeof c === "object")
    .map((c) => ({
      name: str(c.name || c.title || ""),
      issuer: str(c.issuer || c.organization || ""),
      issuedDate: str(c.date || c.issuedDate || ""),
      expirationDate: str(c.expirationDate || ""),
      credentialId: str(c.credentialId || ""),
      category: str(c.category || ""),
    }))
    .filter((c) => !isPlaceholder(c.name));
}

function normalizeProjectArray(projects) {
  if (!Array.isArray(projects)) return [];
  return projects
    .filter((p) => p && typeof p === "object")
    .map((p) => ({
      name: str(p.name || p.title || "").slice(0, 120),
      description: str(p.description || ""),
      technologies: filterSkillArray(p.technologies || []),
      achievements: strArr(p.outcomes || p.achievements || p.results || []),
    }))
    .filter((p) => !isPlaceholder(p.name));
}

/** Merge Groq's skill categories into our canonical 8 buckets */
function buildCanonicalSkills(groqSkills, experience, certs) {
  if (!groqSkills || typeof groqSkills !== "object") {
    return buildCanonicalSkillsFromFlat([]);
  }

  // Collect ALL skills from Groq categories
  const allSkills = [
    ...(groqSkills.technicalSkills || []),
    ...(groqSkills.softSkills || []),
    ...(groqSkills.tools || []),
    ...(groqSkills.frameworks || []),
    ...(groqSkills.languages || []),
    ...(groqSkills.coreCompetencies || []),
    ...(groqSkills.designSkills || []),
    ...(groqSkills.businessOperations || []),
    ...(groqSkills.customerSupport || []),
    ...(groqSkills.projectManagement || []),
  ];

  // Also infer skills from experience technologies
  if (Array.isArray(experience)) {
    for (const exp of experience) {
      if (Array.isArray(exp.technologies)) allSkills.push(...exp.technologies);
      if (Array.isArray(exp.technologiesUsed)) allSkills.push(...exp.technologiesUsed);
    }
  }

  return buildCanonicalSkillsFromFlat(allSkills);
}

/** Classify flat skill list into canonical 8 categories */
function buildCanonicalSkillsFromFlat(allSkills) {
  const cleaned = filterSkillArray(allSkills);
  const buckets = buildCategorizedSkillBuckets(cleaned);
  const bc = buckets.byCategory || {};

  return {
    technical: bc.technical || [],
    soft: bc.soft || [],
    businessOperations: bc.businessOps || [],
    customerSupport: bc.customerSupport || [],
    projectManagement: bc.projectManagement || [],
    financeAccounting: [], // populated from businessOps if finance-specific keywords
    cloudSecurity: [],
    designUx: bc.designUx || [],
  };
}

function buildCanonicalCareerIntelligence(raw) {
  const ci = raw.careerIntelligence || {};
  const sugg = raw.suggestions || {};

  return {
    strengths: normalizeStrengths(ci.strengths || []),
    gaps: normalizeGaps(ci.gaps || []),
    upskillRecommendations: normalizeUpskill(ci.upskillRecommendations || []),
    suggestedRoles: normalizeSuggestedRoles(
      ci.suggestedRoles || sugg.suggestedRoles || sugg.suggestedRolesBasedOnResume || [],
    ),
    suggestedJobs: normalizeSuggestedJobs(
      ci.suggestedJobs || sugg.suggestedJobs || sugg.suggestedJobsBasedOnSkills || [],
    ),
    targetRoleAnalysis: null,
    resumeFeedback: normalizeResumeFeedback(ci.resumeFeedback || []),
    careerRoadmap: normalizeCareerRoadmap(ci.careerRoadmap || {}),
  };
}

function normalizeStrengths(arr) {
  if (!Array.isArray(arr)) return [];
  return arr
    .map((s) => ({
      signal: str(typeof s === "string" ? s : s.signal || s.name || s.title || ""),
      evidence: str(typeof s === "string" ? "" : s.evidence || s.description || ""),
      category: str(typeof s === "string" ? "" : s.category || ""),
    }))
    .filter((s) => s.signal);
}

function normalizeGaps(arr) {
  if (!Array.isArray(arr)) return [];
  return arr
    .map((g) => ({
      signal: str(typeof g === "string" ? g : g.signal || g.name || g.title || ""),
      impact: str(typeof g === "string" ? "" : g.impact || g.description || ""),
      category: str(typeof g === "string" ? "" : g.category || ""),
    }))
    .filter((g) => g.signal);
}

function normalizeUpskill(arr) {
  if (!Array.isArray(arr)) return [];
  return arr
    .map((u) => ({
      skill: str(typeof u === "string" ? u : u.skill || u.name || ""),
      reason: str(typeof u === "string" ? "" : u.reason || u.description || ""),
      priority: str(typeof u === "string" ? "Medium" : u.priority || "Medium"),
      relatedTargetRoles: strArr(typeof u === "object" ? (u.relatedTargetRoles || u.roles || []) : []),
      learningCategory: str(typeof u === "string" ? "" : u.learningCategory || u.category || ""),
    }))
    .filter((u) => u.skill);
}

function normalizeSuggestedRoles(arr) {
  if (!Array.isArray(arr)) return [];
  const seen = new Set();
  return arr
    .map((r) => {
      if (typeof r === "string") return { title: str(r), whyItMatches: "", requiredSkills: [], missingSkills: [], matchLevel: "Potential" };
      if (!r || typeof r !== "object") return null;
      return {
        title: str(r.title || r.role || r.jobTitle || r.name || ""),
        whyItMatches: str(r.whyItMatches || r.fitReason || r.reason || r.description || ""),
        requiredSkills: filterSkillArray(r.requiredSkills || r.matchingSkills || r.skillsUsed || []),
        missingSkills: filterSkillArray(r.missingSkills || []),
        matchLevel: str(r.matchLevel || (r.fitScore >= 75 ? "Strong" : r.fitScore >= 50 ? "Good" : "Potential")),
      };
    })
    .filter((r) => {
      if (!r || isPlaceholder(r.title)) return false;
      const k = r.title.toLowerCase();
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
}

function normalizeSuggestedJobs(arr) {
  if (!Array.isArray(arr)) return [];
  const seen = new Set();
  return arr
    .map((j) => {
      if (typeof j === "string") return { jobTitle: str(j), jobFamily: "", seniorityLevel: "", whyItMatches: "", skillsUsed: [], missingSkills: [], matchLevel: "Potential" };
      if (!j || typeof j !== "object") return null;
      return {
        jobTitle: str(j.jobTitle || j.title || j.role || j.name || ""),
        jobFamily: str(j.jobFamily || j.family || j.companyType || ""),
        seniorityLevel: str(j.seniorityLevel || j.level || ""),
        whyItMatches: str(j.whyItMatches || j.fitReason || j.reason || ""),
        skillsUsed: filterSkillArray(j.skillsUsed || j.matchingSkills || j.requiredSkills || []),
        missingSkills: filterSkillArray(j.missingSkills || []),
        matchLevel: str(j.matchLevel || "Potential"),
      };
    })
    .filter((j) => {
      if (!j || isPlaceholder(j.jobTitle)) return false;
      const k = j.jobTitle.toLowerCase();
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
}

function normalizeResumeFeedback(arr) {
  if (!Array.isArray(arr)) return [];
  return arr
    .map((f) => ({
      category: str(typeof f === "string" ? "General" : f.category || "General"),
      feedback: str(typeof f === "string" ? f : f.feedback || f.text || f.description || ""),
      priority: str(typeof f === "string" ? "Medium" : f.priority || "Medium"),
    }))
    .filter((f) => f.feedback);
}

function normalizeCareerRoadmap(roadmap) {
  if (!roadmap || typeof roadmap !== "object") return {};
  return {
    currentLevel: str(roadmap.currentLevel || ""),
    nextLevel: str(roadmap.nextLevel || ""),
    targetLevel: str(roadmap.targetLevel || ""),
    stepsToNextLevel: strArr(roadmap.stepsToNextLevel || []),
    stepsToTargetLevel: strArr(roadmap.stepsToTargetLevel || []),
    timelineEstimate: str(roadmap.timelineEstimate || ""),
    keySkillsToDevelop: filterSkillArray(roadmap.keySkillsToDevelop || []),
  };
}

// ─── Profile helpers ──────────────────────────────────────────────────────────

function filterLinks(profile) {
  const links = [];
  const portfolio = str(profile.portfolioWebsite || profile.portfolio || profile.website || "");
  const linkedin = str(profile.linkedin || profile.contactInformation?.linkedin || "");
  if (portfolio) links.push(portfolio);
  if (linkedin && linkedin !== portfolio) links.push(linkedin);
  return links;
}

function cleanSummary(summary) {
  if (!summary) return "";
  // Strip section labels
  let s = summary.replace(/^\s*(executive|professional)\s+summary\s*:?\s*/i, "");
  s = s.replace(/^\s*profile\s*:?\s*/i, "");
  // Limit to 4 sentences
  const sentences = s.match(/[^.!?]+[.!?]+/g);
  if (sentences && sentences.length > 4) {
    return sentences.slice(0, 4).join(" ").trim();
  }
  return s.trim();
}

function extractLikelyName(parsedData) {
  const lines = str(parsedData?.cleanText || "")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

  for (const line of lines.slice(0, 6)) {
    if (line.length > 80) continue;
    if (/@|https?:|www\.|linkedin\.com/i.test(line)) continue;
    if (/^\+?\d[\d\s().-]{8,}\d$/.test(line)) continue;
    if (/professional summary|executive summary|summary|profile|experience|skills$/i.test(line)) continue;
    if (/^[A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,3}$/.test(line)) return line;
  }
  const firstLine = lines[0] || "";
  if (!firstLine || firstLine.length > 80 || /@|https?:|www\./i.test(firstLine)) return "";
  return firstLine;
}

function inferTitleFromExperience(experiences) {
  const first = (experiences || []).find((e) => e && (e.jobTitle || e.title));
  return str(first?.jobTitle || first?.title || "");
}

// ─── Confidence scoring ───────────────────────────────────────────────────────

function computeConfidence(canonical) {
  const c = { overall: 0, profile: 0, experience: 0, skills: 0, certifications: 0, careerIntelligence: 0 };

  // Profile confidence
  const p = canonical.profile;
  let pScore = 0;
  if (p.name) pScore += 0.3;
  if (p.title) pScore += 0.2;
  if (p.summary && p.summary.length > 20) pScore += 0.2;
  if (p.email || p.phone) pScore += 0.15;
  if (p.location) pScore += 0.15;
  c.profile = clamp01(pScore);

  // Experience confidence
  c.experience = canonical.experience.length > 0 ? clamp01(0.5 + canonical.experience.length * 0.1) : 0;

  // Skills confidence
  const totalSkills = Object.values(canonical.skills).reduce((sum, arr) => sum + arr.length, 0);
  c.skills = totalSkills > 0 ? clamp01(0.3 + totalSkills * 0.05) : 0;

  // Certifications
  c.certifications = canonical.certifications.length > 0 ? clamp01(0.5 + canonical.certifications.length * 0.1) : 0;

  // Career intelligence
  const ci = canonical.careerIntelligence;
  let ciScore = 0;
  if (ci.strengths.length > 0) ciScore += 0.2;
  if (ci.suggestedRoles.length > 0) ciScore += 0.2;
  if (ci.suggestedJobs.length > 0) ciScore += 0.2;
  if (ci.upskillRecommendations.length > 0) ciScore += 0.2;
  if (ci.careerRoadmap?.currentLevel) ciScore += 0.2;
  c.careerIntelligence = clamp01(ciScore);

  // Overall
  c.overall = clamp01(c.profile * 0.25 + c.experience * 0.25 + c.skills * 0.2 + c.certifications * 0.1 + c.careerIntelligence * 0.2);

  return c;
}

// ─── Validation ───────────────────────────────────────────────────────────────

export function validateCanonical(canonical) {
  if (!canonical || typeof canonical !== "object") return false;
  if (!canonical.resumeId) return false;
  if (!canonical.analyzedAt) return false;
  if (!canonical.profile || typeof canonical.profile !== "object") return false;
  return true;
}
