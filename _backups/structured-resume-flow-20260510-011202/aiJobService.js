import { buildGroqJobMatchPrompt } from "./groqJobPrompt.js";
import { generateJobsWithGroq } from "./groqProvider.js";
import { dedupeJobs } from "../jobs/jobDeduplicator.js";
import {
  clearGeneratedJobs,
  getGeneratedJobs,
  hasJobsForResume,
  saveGeneratedJobs,
} from "../jobs/jobStorage.js";
import { getResumeAnalysis } from "../resume/resumeStorage.js";

export async function generateAndCacheJobs() {
  const resumeAnalysis = getResumeAnalysis();

  if (!resumeAnalysis) {
    return {
      source: "MissingResume",
      jobs: [],
      message: "Upload or paste a resume before generating job matches.",
    };
  }

  if (hasJobsForResume(resumeAnalysis.resumeSignature)) {
    const cachedJobs = getGeneratedJobs();

    return {
      source: "Cache",
      jobs: cachedJobs.jobs,
      message: "Loaded cached generated jobs for this resume.",
    };
  }

  const prompt = buildGroqJobMatchPrompt(resumeAnalysis);
  const responseText = await generateJobsWithGroq(prompt);
  const parsedJobs = safeParseGroqJobs(responseText);
  const jobs = dedupeJobs(parsedJobs).slice(0, 5);

  saveGeneratedJobs({
    resumeSignature: resumeAnalysis.resumeSignature,
    jobs,
  });

  return {
    source: "Groq",
    jobs,
    message: "Generated new job matches with Groq and saved them locally.",
  };
}

export async function forceRegenerateJobs() {
  clearGeneratedJobs();
  return generateAndCacheJobs();
}

function safeParseGroqJobs(text) {
  const cleanedText = cleanJsonText(text);

  try {
    const parsedValue = JSON.parse(cleanedText);
    return normalizeJobs(parsedValue.jobs || []);
  } catch (error) {
    throw new Error("Groq returned invalid job JSON.");
  }
}

function cleanJsonText(text) {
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

function normalizeJobs(jobs) {
  return jobs
    .filter((job) => job && job.title)
    .map((job) => ({
      title: String(job.title || ""),
      companyType: String(job.companyType || "Any company"),
      level: String(job.level || "Entry-Level"),
      locationType: String(job.locationType || "Remote, hybrid, or onsite"),
      whyItMatches: String(job.whyItMatches || ""),
      requiredSkills: normalizeStringArray(job.requiredSkills),
      niceToHaveSkills: normalizeStringArray(job.niceToHaveSkills),
      keywords: normalizeStringArray(job.keywords),
    }));
}

function normalizeStringArray(value) {
  return Array.isArray(value)
    ? value.filter((item) => item !== null && item !== undefined).map(String)
    : [];
}
