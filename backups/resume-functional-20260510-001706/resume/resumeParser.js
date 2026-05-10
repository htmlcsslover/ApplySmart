import { extractSkillsFromText } from "../ml/skillExtractor.js";

export function parseResumeText(rawText) {
  const cleanText = normalizeResumeText(rawText);

  return {
    rawText: String(rawText || ""),
    cleanText,
    skills: extractResumeSkills(cleanText),
    uploadedAt: new Date().toISOString(),
  };
}

export function normalizeResumeText(text) {
  return String(text || "")
    .replace(/\r/g, "\n")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function extractResumeSkills(text) {
  return extractSkillsFromText(text);
}
