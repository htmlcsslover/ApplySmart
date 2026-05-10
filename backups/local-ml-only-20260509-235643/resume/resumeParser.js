import { skills } from "../ml/skillDictionary.js";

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
  const normalizedText = String(text || "").toLowerCase();

  return skills.filter((skill) => {
    const escapedSkill = skill.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`(^|\\W)${escapedSkill}(\\W|$)`, "i").test(normalizedText);
  });
}
