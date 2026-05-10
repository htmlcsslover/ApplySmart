import { skills, softSkills } from "./skillDictionary.js";
import {
  normalizeText,
  tokenizeText,
  removeDuplicateWords,
  dedupeArray,
} from "./textProcessor.js";

export function extractSkillsFromText(text) {
  const normalizedText = normalizeText(text);

  return skills.filter((skill) => {
    const escapedSkill = skill.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const normalizedSkill = escapedSkill.replace(/\s+/g, "\\s+");

    return new RegExp(`(^|\\W)${normalizedSkill}(\\W|$)`, "i").test(
      normalizedText,
    );
  });
}

export function extractSoftSkillsFromText(text) {
  const normalizedText = normalizeText(text);

  return softSkills.filter((skill) => {
    const escapedSkill = skill.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const normalizedSkill = escapedSkill.replace(/\s+/g, "\\s+");

    return new RegExp(`(^|\\W)${normalizedSkill}(\\W|$)`, "i").test(
      normalizedText,
    );
  });
}

export function extractKeywordsFromText(text) {
  const ignoredWords = new Set([
    "and",
    "the",
    "with",
    "for",
    "you",
    "your",
    "our",
    "are",
    "will",
    "from",
    "this",
    "that",
    "role",
    "work",
    "team",
    "job",
  ]);

  return removeDuplicateWords(tokenizeText(text))
    .filter((word) => word.length >= 4 && !ignoredWords.has(word))
    .slice(0, 20);
}

/**
 * Extracts all skills from a structured resume object.
 * Handles both the new flat shape and the old nested shape.
 * @param {object} structuredResume - Structured resume data from Groq analysis
 * @returns {array} All skills from the resume
 */
export function extractAllSkillsFromStructuredResume(structuredResume) {
  if (!structuredResume || !structuredResume.skills) return [];

  const allSkills = [];
  const s = structuredResume.skills;

  // New shape fields
  const newFields = [
    "technicalSkills", "softSkills", "tools", "frameworks", "languages",
    "businessOperations", "customerSupport", "projectManagement",
  ];
  // Legacy shape fields
  const legacyFields = [
    "coreCompetencies", "toolsFrameworks", "programmingLanguages",
    "designSkills", "developmentSkills", "agileWorkflowExperience",
    "accessibilityKnowledge", "cloudInfrastructureKnowledge",
  ];

  for (const field of [...newFields, ...legacyFields]) {
    if (Array.isArray(s[field])) {
      allSkills.push(...s[field]);
    }
  }

  return allSkills;
}

/**
 * Merges multiple skill arrays and deduplicates.
 * @param {array} skillGroups - Array of skill arrays to merge
 * @returns {array} Deduplicated merged skills
 */
export function mergeAndDedupeSkills(skillGroups) {
  const merged = [];

  for (const group of skillGroups || []) {
    if (Array.isArray(group)) {
      merged.push(...group);
    }
  }

  return dedupeArray(merged);
}

/**
 * Returns deduplicated, normalized skills for UI display.
 * Only uses data from structured resume, never hardcodes skills.
 * @param {object} structuredResume - Structured resume data
 * @returns {array} Display skills
 */
export function getDisplaySkills(structuredResume) {
  const allSkills = extractAllSkillsFromStructuredResume(structuredResume);
  return dedupeArray(allSkills.map((s) => String(s).trim()).filter(Boolean));
}

const INFER_PATTERNS = [
  { label: "Strategic planning", re: /\bstrategic\s+planning\b/i },
  { label: "Financial planning", re: /\bfinancial\s+planning\b/i },
  { label: "Operations management", re: /\boperations\s+management\b/i },
  { label: "Business development", re: /\bbusiness\s+development\b/i },
  { label: "Stakeholder management", re: /\bstakeholder\s+management\b/i },
  { label: "Change management", re: /\bchange\s+management\b/i },
  { label: "ITIL", re: /\bITIL\b/i },
  { label: "Agile delivery", re: /\bagile\b.*\b(deliver|delivery|team)\b/i },
  { label: "Risk management", re: /\brisk\s+management\b/i },
  { label: "KPI management", re: /\bKPIs?\b|\bkey\s+performance\b/i },
  { label: "Account management", re: /\baccount\s+management\b/i },
  { label: "Process improvement", re: /\bprocess\s+improvement\b/i },
  { label: "Team leadership", re: /\bteam\s+leadership\b|\blead\s+teams?\b/i },
  { label: "Executive communication", re: /\bexecutive\s+(briefings?|communication)\b/i },
  { label: "Data-driven decisions", re: /\bdata[-\s]?driven\b/i },
];

/**
 * Infers additional skill phrases from titles, bullets, and certifications (no LLM).
 */
export function inferSkillsFromResumeContext(structuredResume) {
  if (!structuredResume) return [];
  const chunks = [];
  const push = (v) => {
    if (typeof v === "string" && v.trim()) chunks.push(v);
  };

  (structuredResume.experience || []).forEach((e) => {
    push(e.jobTitle);
    push(e.title);
    push(e.description);
    push(e.briefDescription);
    (e.achievements || e.achievementsMetrics || []).forEach(push);
    (e.responsibilities || []).forEach(push);
  });

  (structuredResume.certifications || []).forEach((c) => {
    push(typeof c === "string" ? c : c.name);
  });

  (structuredResume.careerHighlights || []).forEach(push);

  const blob = chunks.join(" \n ");
  const found = [];
  for (const { label, re } of INFER_PATTERNS) {
    if (re.test(blob)) found.push(label);
  }
  return dedupeArray(found);
}
