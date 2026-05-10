import { generateAndCacheJobs } from "../ai/aiJobService.js";
import { recommendRolesLocal } from "../ml/mlService.js";
import { getResumeAnalysis } from "../resume/resumeStorage.js";
import { getGeneratedJobs, saveGeneratedJobs } from "./jobStorage.js";

export async function getOrCreateGeneratedJobs() {
  const resumeAnalysis = getResumeAnalysis();

  if (!resumeAnalysis) {
    return {
      source: "MissingResume",
      jobs: [],
      message: "Upload or paste a resume before generating job matches.",
    };
  }

  const cachedJobs = getGeneratedJobs();

  if (
    cachedJobs?.resumeSignature === resumeAnalysis.resumeSignature &&
    cachedJobs.jobs?.length
  ) {
    return {
      source: "Cache",
      jobs: cachedJobs.jobs,
      message: "Loaded cached job matches from this resume.",
    };
  }

  try {
    return await generateAndCacheJobs();
  } catch (error) {
    const jobs = createLocalGeneratedJobs(resumeAnalysis);

    saveGeneratedJobs({
      resumeSignature: resumeAnalysis.resumeSignature,
      jobs,
      suggestions: buildLocalSuggestions(resumeAnalysis, jobs),
    });

    return {
      source: "LocalFallback",
      jobs,
      message: `Groq unavailable. Generated local job matches instead. ${error.message}`,
    };
  }
}

export function createLocalGeneratedJobs(resumeAnalysis) {
  const targetRoles = resumeAnalysis.targetRoles || [];

  return prioritizeRolesByTargets(
    recommendRolesLocal(resumeAnalysis.resumeText),
    targetRoles,
  ).map((role) => ({
    title: role.title,
    companyType: "Any company",
    level: role.score >= 70 ? "Junior to Mid-Level" : "Entry-Level",
    locationType: "Remote, hybrid, or onsite",
    whyItMatches: role.description,
    requiredSkills: role.matchedSkills,
    niceToHaveSkills: role.missingSkills.slice(0, 5),
    keywords: [...role.matchedSkills, ...role.missingSkills].slice(0, 8),
    score: role.score,
    matchedSkills: role.matchedSkills,
    missingSkills: role.missingSkills,
    description: role.description,
  }));
}

function buildLocalSuggestions(resumeAnalysis, jobs) {
  const missingKeywords = [
    ...new Set((jobs || []).flatMap((job) => job.missingSkills || [])),
  ].slice(0, 10);
  const metricSuggestions = resumeAnalysis.metrics?.length
    ? []
    : [
        "Add measurable KPIs to your strongest experience bullets, such as percentage improvement, users supported, tickets closed, projects delivered, or time saved.",
      ];

  return {
    targetRoleJobs: (jobs || []).filter((job) =>
      (resumeAnalysis.targetRoles || []).some((targetRole) =>
        job.title.toLowerCase().includes(targetRole.toLowerCase()),
      ),
    ),
    skillBasedJobs: jobs || [],
    resumeImprovements: missingKeywords.length
      ? [`Review missing keywords from matched jobs: ${missingKeywords.join(", ")}.`]
      : [],
    missingKeywords,
    metricSuggestions,
  };
}

function prioritizeRolesByTargets(roles, targetRoles) {
  if (!targetRoles.length) return roles;

  const normalizedTargets = targetRoles.map((role) => role.toLowerCase());

  return [...roles].sort((first, second) => {
    const firstMatchesTarget = normalizedTargets.some((target) =>
      first.title.toLowerCase().includes(target),
    );
    const secondMatchesTarget = normalizedTargets.some((target) =>
      second.title.toLowerCase().includes(target),
    );

    if (firstMatchesTarget === secondMatchesTarget) {
      return (second.score || 0) - (first.score || 0);
    }

    return firstMatchesTarget ? -1 : 1;
  });
}
