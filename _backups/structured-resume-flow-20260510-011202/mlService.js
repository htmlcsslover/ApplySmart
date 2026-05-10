import { matchResumeToGeneratedJobs, matchResumeToJob } from "./jobMatcher.js";
import { recommendRolesFromResume } from "./roleRecommender.js";
import { generateResumeSuggestions } from "./resumeSuggestions.js";
import { getGeneratedJobs } from "../jobs/jobStorage.js";
import { getResumeAnalysis } from "../resume/resumeStorage.js";

// LocalStorage helper keys used by the GitHub Pages MVP:
// APPLYSMART_RESUME_DATA
// APPLYSMART_APPLICATIONS
// APPLYSMART_ML_RESULTS
export function analyzeResumeLocal({ resumeText, jobDescription }) {
  const cleanResumeText = String(resumeText || "").trim();
  const cleanJobDescription = String(jobDescription || "").trim();
  const match = matchResumeToJob({
    resumeText: cleanResumeText,
    jobDescription: cleanJobDescription,
  });
  const roleSuggestions = recommendRolesLocal(cleanResumeText);
  const result = {
    provider: "Local ML",
    fallbackUsed: false,
    score: match.score,
    matchedSkills: match.matchedSkills,
    missingSkills: match.missingSkills,
    resumeSuggestions: generateResumeSuggestions({
      resumeText: cleanResumeText,
      jobDescription: cleanJobDescription,
    }),
    roleSuggestions,
    summary: match.summary,
  };

  saveMlResult(result);

  return result;
}

export function recommendRolesLocal(resumeText) {
  return recommendRolesFromResume(resumeText);
}

export function generateUserInsights() {
  const resumeAnalysis = getResumeAnalysis();
  const generatedJobs = getGeneratedJobs();
  const jobs = generatedJobs?.jobs || [];

  if (!resumeAnalysis) {
    return {
      source: "Local ML",
      jobsUsed: 0,
      recommendedRoles: [],
      matchScores: [],
      missingSkills: [],
      resumeSuggestions: ["Upload or paste a resume before generating insights."],
      summary: "No resume analysis is saved yet.",
    };
  }

  const matchScores = matchResumeToGeneratedJobs(resumeAnalysis, jobs);
  const missingSkills = [
    ...new Set(matchScores.flatMap((match) => match.missingSkills || [])),
  ];
  const result = {
    source: "Local ML",
    jobsUsed: jobs.length,
    recommendedRoles: recommendRolesLocal(resumeAnalysis.resumeText),
    matchScores,
    missingSkills,
    resumeSuggestions: buildInsightSuggestions(missingSkills),
    summary: buildInsightSummary(jobs.length, matchScores),
  };

  saveMlResult(result);

  return result;
}

function buildInsightSuggestions(missingSkills) {
  const suggestions = [
    "Use local match scores to choose which generated jobs to prioritize.",
    "Tailor your summary and project bullets to the strongest matching roles.",
    "Add missing skills only when they match your real experience.",
  ];

  if (missingSkills.length > 0) {
    suggestions.unshift(`Review repeated missing skills: ${missingSkills.slice(0, 8).join(", ")}.`);
  }

  return suggestions;
}

function buildInsightSummary(jobsUsed, matchScores) {
  if (jobsUsed === 0) {
    return "No generated jobs are saved yet. Generate job matches to get local insights.";
  }

  const bestMatch = matchScores[0];

  return `Analyzed ${jobsUsed} saved job match${jobsUsed === 1 ? "" : "es"}. Best local match: ${bestMatch?.title || "N/A"} at ${bestMatch?.score || 0}%.`;
}

function saveMlResult(result) {
  try {
    localStorage.setItem("APPLYSMART_ML_RESULTS", JSON.stringify(result));
  } catch (error) {
    // LocalStorage can be unavailable in some private browser modes.
  }
}
