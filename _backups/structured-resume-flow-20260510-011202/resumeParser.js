import { extractSkillsFromText } from "../ml/skillExtractor.js";

export function parseResumeText(rawText) {
  const cleanText = normalizeResumeText(rawText);

  return {
    rawText: String(rawText || ""),
    cleanText,
    skills: extractResumeSkills(cleanText),
    profile: extractResumeProfile(cleanText),
    experiences: extractResumeExperiences(cleanText),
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

export function extractResumeProfile(text) {
  const lines = getMeaningfulLines(text);
  const headingIndex = lines.findIndex((line) => isResumeSectionHeading(line));
  const profileLines = (headingIndex === -1 ? lines : lines.slice(0, headingIndex))
    .filter((line) => !looksLikeContactLine(line))
    .slice(0, 4);

  if (profileLines.length > 0) {
    return profileLines.join(" ");
  }

  return lines
    .filter((line) => !looksLikeContactLine(line))
    .slice(0, 3)
    .join(" ");
}

export function extractResumeExperiences(text) {
  const lines = getMeaningfulLines(text);
  const experienceSection = getSectionLines(lines, [
    "experience",
    "work experience",
    "professional experience",
    "employment",
    "projects",
  ]);
  const sourceLines = experienceSection.length ? experienceSection : lines;

  return sourceLines
    .filter((line) => line.length >= 18)
    .filter((line) => !isResumeSectionHeading(line))
    .filter((line) => looksLikeExperienceLine(line))
    .slice(0, 6);
}

function getMeaningfulLines(text) {
  return String(text || "")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}

function getSectionLines(lines, headings) {
  const startIndex = lines.findIndex((line) =>
    headings.some((heading) => normalizeHeading(line) === heading),
  );

  if (startIndex === -1) return [];

  const nextHeadingIndex = lines.findIndex(
    (line, index) => index > startIndex && isResumeSectionHeading(line),
  );

  return lines.slice(
    startIndex + 1,
    nextHeadingIndex === -1 ? lines.length : nextHeadingIndex,
  );
}

function normalizeHeading(line) {
  return String(line || "")
    .toLowerCase()
    .replace(/[^a-z ]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function isResumeSectionHeading(line) {
  const heading = normalizeHeading(line);
  const knownHeadings = [
    "summary",
    "profile",
    "skills",
    "technical skills",
    "experience",
    "work experience",
    "professional experience",
    "employment",
    "projects",
    "education",
    "certifications",
    "awards",
  ];

  return knownHeadings.includes(heading);
}

function looksLikeContactLine(line) {
  return /@|linkedin|github|portfolio|https?:|www\.|\b\d{3}[-.\s]?\d{3}[-.\s]?\d{4}\b/i.test(
    line,
  );
}

function looksLikeExperienceLine(line) {
  return (
    /\b(20\d{2}|19\d{2}|present|current|intern|developer|engineer|designer|analyst|manager|assistant|specialist|coordinator)\b/i.test(
      line,
    ) ||
    /\b(built|created|developed|designed|managed|led|improved|implemented|supported|analyzed|collaborated|maintained|optimized)\b/i.test(
      line,
    )
  );
}
