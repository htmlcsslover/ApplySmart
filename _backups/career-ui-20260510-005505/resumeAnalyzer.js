import { extractSkillsFromText, extractKeywordsFromText } from "../ml/skillExtractor.js";
import { normalizeText } from "../ml/textProcessor.js";
import { saveResumeAnalysis } from "./resumeStorage.js";

export function analyzeAndStoreResume(resumeText) {
  const cleanResumeText = String(resumeText || "").trim();
  const skills = extractSkillsFromText(cleanResumeText);
  const keywords = extractKeywordsFromText(cleanResumeText);
  const analysis = {
    resumeText: cleanResumeText,
    skills,
    keywords,
    summary: buildResumeSummary(skills, keywords),
    resumeSignature: createResumeSignature({
      resumeText: cleanResumeText,
      skills,
    }),
    analyzedAt: new Date().toISOString(),
  };

  saveResumeAnalysis(analysis);

  return analysis;
}

export function createResumeSignature({ resumeText, skills }) {
  const normalizedResumeText = normalizeText(resumeText);
  const skillSignature = [...new Set(skills || [])].sort().join("|");
  const textStart = normalizedResumeText.slice(0, 100);

  return `${skillSignature}::${normalizedResumeText.length}::${textStart}`;
}

function buildResumeSummary(skills, keywords) {
  if (skills.length === 0) {
    return "No known skills were detected yet. Add more project, tool, and technology details.";
  }

  return `Detected ${skills.length} skills and ${keywords.length} keywords from the resume.`;
}
