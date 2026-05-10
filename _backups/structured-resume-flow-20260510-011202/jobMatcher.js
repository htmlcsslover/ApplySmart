import { extractSkillsFromText, extractKeywordsFromText } from "./skillExtractor.js";

export function matchResumeToJob({ resumeText, jobDescription }) {
  const resumeSkills = extractSkillsFromText(resumeText);
  const jobSkills = extractSkillsFromText(jobDescription);
  const matchedSkills = jobSkills.filter((skill) => resumeSkills.includes(skill));
  const missingSkills = jobSkills.filter((skill) => !resumeSkills.includes(skill));
  const score = jobSkills.length === 0
    ? 50
    : clampScore((matchedSkills.length / jobSkills.length) * 100);

  return {
    provider: "Local ML",
    score,
    matchedSkills,
    missingSkills,
    jobSkills,
    resumeSkills,
    keywords: extractKeywordsFromText(jobDescription),
    summary: buildSummary(score, matchedSkills, missingSkills, jobSkills),
  };
}

export function matchResumeToGeneratedJobs(resumeAnalysis, jobs) {
  const resumeSkills = resumeAnalysis?.skills || [];

  return (jobs || [])
    .map((job) => {
      const jobSkills = [...(job.requiredSkills || []), ...(job.niceToHaveSkills || [])]
        .map((skill) => String(skill).toLowerCase());
      const requiredSkills = (job.requiredSkills || []).map((skill) =>
        String(skill).toLowerCase(),
      );
      const matchedSkills = jobSkills.filter((skill) => resumeSkills.includes(skill));
      const missingSkills = requiredSkills.filter(
        (skill) => !resumeSkills.includes(skill),
      );
      const score = requiredSkills.length === 0
        ? 50
        : clampScore((matchedSkills.length / requiredSkills.length) * 100);

      return {
        ...job,
        score,
        matchedSkills,
        missingSkills,
      };
    })
    .sort((first, second) => second.score - first.score);
}

function buildSummary(score, matchedSkills, missingSkills, jobSkills) {
  if (jobSkills.length === 0) {
    return "No known job skills were detected, so the local matcher returned a neutral score.";
  }

  if (score >= 75) {
    return `Strong match. Your resume includes ${matchedSkills.length} of ${jobSkills.length} detected job skills.`;
  }

  if (score >= 50) {
    return `Moderate match. Add truthful examples for missing skills: ${missingSkills.join(", ")}.`;
  }

  return "Low match. The resume is missing many of the skills detected in the job description.";
}

function clampScore(score) {
  return Math.max(0, Math.min(100, Math.round(score)));
}
