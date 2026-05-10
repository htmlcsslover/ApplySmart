import { skills } from "./skillDictionary.js";
import { normalizeText, tokenizeText, removeDuplicateWords } from "./textProcessor.js";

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
