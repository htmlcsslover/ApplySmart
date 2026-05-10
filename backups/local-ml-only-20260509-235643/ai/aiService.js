import { buildGroqResumePrompt } from "./promptBuilder.js";
import { analyzeWithGroq } from "./groqProvider.js";
import { parseResumeText, extractResumeSkills } from "../resume/resumeParser.js";
import { recommendRolesFromResume } from "../ml/roleRecommender.js";

const defaultResult = {
  provider: "LocalFallback",
  fallbackUsed: true,
  score: 0,
  matchedSkills: [],
  missingSkills: [],
  resumeSuggestions: [],
  roleSuggestions: [],
  summary: "",
};

/*
Local testing:

localStorage.setItem("GROQ_API_KEY", "your_groq_key_here");

import { analyzeResumeAgainstJob } from "./config/ai/aiService.js";

const result = await analyzeResumeAgainstJob({
  resumeText,
  jobDescription,
});
*/
export async function analyzeResumeAgainstJob({ resumeText, jobDescription }) {
  const cleanResumeText = String(resumeText || "").trim();
  const cleanJobDescription = String(jobDescription || "").trim();

  if (!cleanResumeText || !cleanJobDescription) {
    return {
      ...defaultResult,
      summary: "Resume text and job description are required for analysis.",
    };
  }

  try {
    const prompt = buildGroqResumePrompt({
      resumeText: cleanResumeText,
      jobDescription: cleanJobDescription,
    });
    const rawText = await analyzeWithGroq(prompt);
    const parsed = safeParseAIResponse(rawText);
    const resumeData = parseResumeText(cleanResumeText);

    return normalizeAIResult({
      ...parsed,
      provider: "Groq",
      fallbackUsed: false,
      roleSuggestions: recommendRolesFromResume(resumeData),
    });
  } catch (error) {
    console.warn("[AI] Groq failed. Using local fallback.", {
      reason: getFallbackReason(error),
      error,
    });

    return buildLocalFallbackResult({
      resumeText: cleanResumeText,
      jobDescription: cleanJobDescription,
    });
  }
}

export async function analyzeJobMatch({ resumeText, jobDescription }) {
  return analyzeResumeAgainstJob({ resumeText, jobDescription });
}

export function safeParseAIResponse(text) {
  const cleanedText = cleanAIJsonText(text);

  try {
    return JSON.parse(cleanedText);
  } catch (error) {
    return {
      ...defaultResult,
      summary: "Groq returned a response, but it could not be parsed as JSON.",
    };
  }
}

function buildLocalFallbackResult({ resumeText, jobDescription }) {
  const resumeData = parseResumeText(resumeText);
  const resumeSkills = resumeData.skills;
  const jobSkills = extractResumeSkills(jobDescription);
  const matchedSkills = jobSkills.filter((skill) => resumeSkills.includes(skill));
  const missingSkills = jobSkills.filter((skill) => !resumeSkills.includes(skill));
  const score = jobSkills.length === 0
    ? 50
    : Math.round((matchedSkills.length / jobSkills.length) * 100);

  return normalizeAIResult({
    provider: "LocalFallback",
    fallbackUsed: true,
    score,
    matchedSkills,
    missingSkills,
    resumeSuggestions: buildLocalResumeSuggestions(missingSkills),
    roleSuggestions: recommendRolesFromResume(resumeData),
    summary: buildLocalSummary(score, matchedSkills, missingSkills),
  });
}

function buildLocalResumeSuggestions(missingSkills) {
  const suggestions = [
    "Add missing keywords only when they truthfully match your experience.",
    "Quantify achievements with numbers, scope, users, time saved, or business impact.",
    "Match your resume summary to the job role and its most important requirements.",
    "Add relevant tools and technologies from the job description where accurate.",
  ];

  if (missingSkills.length > 0) {
    suggestions.unshift(`Review these job keywords: ${missingSkills.join(", ")}.`);
  }

  return suggestions;
}

function buildLocalSummary(score, matchedSkills, missingSkills) {
  if (score >= 75) {
    return `Strong local match. Found ${matchedSkills.length} matching skills and ${missingSkills.length} missing skills.`;
  }

  if (score >= 50) {
    return `Moderate local match. Improve the resume by adding truthful evidence for missing job keywords.`;
  }

  return "Low local match. The resume does not show many of the skills detected in the job description.";
}

function cleanAIJsonText(text) {
  const value = String(text || "").trim();
  const withoutFence = value
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  const firstBrace = withoutFence.indexOf("{");
  const lastBrace = withoutFence.lastIndexOf("}");

  if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
    return withoutFence.slice(firstBrace, lastBrace + 1);
  }

  return withoutFence;
}

function normalizeAIResult(result) {
  return {
    provider: result.provider || defaultResult.provider,
    fallbackUsed: Boolean(result.fallbackUsed),
    score: clampScore(result.score),
    matchedSkills: normalizeArray(result.matchedSkills),
    missingSkills: normalizeArray(result.missingSkills),
    resumeSuggestions: normalizeArray(result.resumeSuggestions),
    roleSuggestions: Array.isArray(result.roleSuggestions)
      ? result.roleSuggestions
      : [],
    summary: String(result.summary || ""),
  };
}

function normalizeArray(value) {
  return Array.isArray(value)
    ? value.filter((item) => item !== null && item !== undefined).map(String)
    : [];
}

function clampScore(value) {
  const score = Number(value);
  if (Number.isNaN(score)) return 0;

  return Math.max(0, Math.min(100, Math.round(score)));
}

function getFallbackReason(error) {
  const message = String(error?.message || error || "").toLowerCase();

  if (message.includes("429")) return "rate limit";
  if (message.includes("quota")) return "quota or usage limit";
  if (message.includes("rate limit")) return "rate limit";
  if (message.includes("missing api key")) return "missing API key";
  if (message.includes("failed to fetch") || message.includes("network")) {
    return "network failure";
  }

  return "Groq API error";
}
