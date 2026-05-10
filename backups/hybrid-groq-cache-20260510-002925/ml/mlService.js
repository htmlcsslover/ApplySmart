import { matchResumeToJob } from "./jobMatcher.js";
import { recommendRolesFromResume } from "./roleRecommender.js";
import { generateResumeSuggestions } from "./resumeSuggestions.js";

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

function saveMlResult(result) {
  try {
    localStorage.setItem("APPLYSMART_ML_RESULTS", JSON.stringify(result));
  } catch (error) {
    // LocalStorage can be unavailable in some private browser modes.
  }
}
