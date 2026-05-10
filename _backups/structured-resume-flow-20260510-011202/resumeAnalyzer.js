import { extractSkillsFromText, extractKeywordsFromText } from "../ml/skillExtractor.js";
import { normalizeText } from "../ml/textProcessor.js";
import { saveResumeAnalysis } from "./resumeStorage.js";
import { parseResumeText } from "./resumeParser.js";

export function analyzeAndStoreResume(resumeText, parsedResume = null, options = {}) {
  const cleanResumeText = String(resumeText || "").trim();
  const parsedData = parsedResume || parseResumeText(cleanResumeText);
  const skills = extractSkillsFromText(cleanResumeText);
  const keywords = extractKeywordsFromText(cleanResumeText);
  const targetRoles = normalizeTargetRoles(options.targetRoles);
  const analysis = {
    resumeText: cleanResumeText,
    skills,
    keywords,
    profile: parsedData.profile || "",
    experiences: parsedData.experiences || [],
    targetRoles,
    summary: buildResumeSummary(skills, keywords),
    resumeSignature: createResumeSignature({
      resumeText: cleanResumeText,
      skills,
      targetRoles,
    }),
    analyzedAt: new Date().toISOString(),
  };

  saveResumeAnalysis(analysis);

  return analysis;
}

export function createResumeSignature({ resumeText, skills, targetRoles = [] }) {
  const normalizedResumeText = normalizeText(resumeText);
  const skillSignature = [...new Set(skills || [])].sort().join("|");
  const targetRoleSignature = normalizeTargetRoles(targetRoles).sort().join("|");
  const textStart = normalizedResumeText.slice(0, 100);

  return `${skillSignature}::${targetRoleSignature}::${normalizedResumeText.length}::${textStart}`;
}

function buildResumeSummary(skills, keywords) {
  if (skills.length === 0) {
    return "No known skills were detected yet. Add more project, tool, and technology details.";
  }

  return `Detected ${skills.length} skills and ${keywords.length} keywords from the resume.`;
}

function normalizeTargetRoles(targetRoles) {
  if (Array.isArray(targetRoles)) {
    return targetRoles
      .map((role) => String(role || "").trim())
      .filter(Boolean);
  }

  return String(targetRoles || "")
    .split(",")
    .map((role) => role.trim())
    .filter(Boolean);
}
