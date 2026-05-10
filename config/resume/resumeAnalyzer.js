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
    education: parsedData.education || [],
    certifications: parsedData.certifications || [],
    projects: parsedData.projects || [],
    metrics: parsedData.metrics || [],
    softSkills: parsedData.softSkills || [],
    targetRoles,
    summary: buildResumeSummary(skills, keywords),
    resumeSignature: createResumeSignature({
      resumeText: cleanResumeText,
      skills,
      targetRoles,
      experiences: parsedData.experiences || [],
      education: parsedData.education || [],
      certifications: parsedData.certifications || [],
      projects: parsedData.projects || [],
      metrics: parsedData.metrics || [],
    }),
    analyzedAt: new Date().toISOString(),
  };

  saveResumeAnalysis(analysis);

  return analysis;
}

export function createResumeSignature({
  resumeText,
  skills,
  targetRoles = [],
  experiences = [],
  education = [],
  certifications = [],
  projects = [],
  metrics = [],
}) {
  const normalizedResumeText = normalizeText(resumeText);
  const skillSignature = [...new Set(skills || [])].sort().join("|");
  const targetRoleSignature = normalizeTargetRoles(targetRoles).sort().join("|");
  const structuredSignature = [
    ...normalizeStructuredValues(experiences),
    ...normalizeStructuredValues(education),
    ...normalizeStructuredValues(certifications),
    ...normalizeStructuredValues(projects),
    ...normalizeStructuredValues(metrics),
  ]
    .sort()
    .join("|");
  const textStart = normalizedResumeText.slice(0, 100);

  return `${skillSignature}::${targetRoleSignature}::${structuredSignature}::${normalizedResumeText.length}::${textStart}`;
}

function buildResumeSummary(skills, keywords) {
  if (skills.length === 0) {
    return "No known skills were detected yet. Add more project, tool, and technology details.";
  }

  return `Detected ${skills.length} skills and ${keywords.length} keywords from the resume.`;
}

function normalizeStructuredValues(values) {
  return (values || []).map((value) => {
    if (typeof value === "string") return normalizeText(value);
    if (value && typeof value === "object" && typeof value.name === "string") {
      return normalizeText(value.name);
    }

    return normalizeText(
      [
        value.company,
        value.jobTitle,
        value.title,
        value.description,
        value.dates,
      ]
        .filter(Boolean)
        .join(" "),
    );
  });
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
