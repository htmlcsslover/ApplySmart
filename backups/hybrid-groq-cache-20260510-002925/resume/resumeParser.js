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
    .replace(/[\uFB01\uFB02]/g, (match) => (match === "\uFB01" ? "fi" : "fl"))
    .replace(/\r/g, "\n")
    .replace(/[\u2022\u25CF\u25AA\u25AB\u25E6]/g, "\n")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function extractResumeSkills(text) {
  return extractSkillsFromText(text);
}
