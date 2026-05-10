import { matchResumeToJob } from "./jobMatcher.js";

export function generateResumeSuggestions({ resumeText, jobDescription }) {
  const match = matchResumeToJob({ resumeText, jobDescription });
  const suggestions = [
    "Add missing keywords only if they match your real experience.",
    "Add measurable achievements with numbers, scope, users, revenue, speed, or time saved.",
    "Mention relevant tools from the job description where truthful.",
    "Use action verbs such as built, improved, automated, designed, launched, or analyzed.",
    "Customize your summary for the target role.",
  ];

  if (match.missingSkills.length > 0) {
    suggestions.unshift(
      `Review these missing job skills: ${match.missingSkills.join(", ")}.`,
    );
  }

  return suggestions;
}
