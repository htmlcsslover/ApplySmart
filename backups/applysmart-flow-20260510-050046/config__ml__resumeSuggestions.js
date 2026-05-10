import { matchResumeToJob } from "./jobMatcher.js";
import {
  extractKeywordsFromText,
  extractSkillsFromText,
} from "./skillExtractor.js";

export function generateResumeSuggestions({
  resumeText,
  jobDescription,
  resumeAnalysis = null,
  generatedSuggestions = null,
}) {
  const match = matchResumeToJob({ resumeText, jobDescription });
  const resumeSkills =
    resumeAnalysis?.skills || extractSkillsFromText(resumeText);
  const keywords = jobDescription
    ? extractKeywordsFromText(jobDescription)
    : resumeAnalysis?.keywords || extractKeywordsFromText(resumeText);
  const suggestions = [];

  if (match.missingSkills.length > 0) {
    suggestions.push(
      `Add truthful examples for missing role keywords: ${match.missingSkills.slice(0, 8).join(", ")}.`,
    );
  }

  if (!resumeAnalysis?.metrics?.length) {
    suggestions.push(
      "Add measurable outcomes to experience bullets, such as percentages, time saved, volume handled, users supported, or project count.",
    );
  }

  if ((resumeAnalysis?.experiences || []).length > 0) {
    suggestions.push(
      "Turn experience descriptions into impact bullets by pairing each responsibility with a result or metric.",
    );
  }

  if (resumeSkills.length > 0 && keywords.length > 0) {
    const missingKeywords = keywords
      .filter(
        (keyword) => !resumeText.toLowerCase().includes(keyword.toLowerCase()),
      )
      .slice(0, 8);

    if (missingKeywords.length > 0) {
      suggestions.push(
        `Review missing resume keywords for the target role: ${missingKeywords.join(", ")}.`,
      );
    }
  }

  if (generatedSuggestions?.resumeImprovements?.length) {
    suggestions.push(...generatedSuggestions.resumeImprovements);
  }

  if (generatedSuggestions?.metricSuggestions?.length) {
    suggestions.push(...generatedSuggestions.metricSuggestions);
  }

  return [...new Set(suggestions)].slice(0, 8);
}

/**
 * Generates resume improvement insights from structured resume data.
 * Uses suggestions from Groq analysis as primary source.
 * Only uses structured data, never hardcodes generic suggestions.
 * @param {object} structuredResume - Structured resume data from Groq
 * @returns {array} Array of improvement insight strings
 */
export function getResumeImprovementInsights(structuredResume) {
  if (!structuredResume) return [];

  const insights = [];
  const sections = getResumeSectionState(structuredResume);

  // Use Groq-provided suggestions as primary source (handle both shapes)
  const groqInsights =
    structuredResume.suggestions?.resumeImprovements ||
    structuredResume.suggestions?.resumeImprovementInsights ||
    [];

  if (Array.isArray(groqInsights)) {
    insights.push(...groqInsights.filter((insight) => shouldKeepInsight(insight, sections)));
  }

  // Context-aware insights based on structured data
  const experience = structuredResume.experience || [];
  const skills = structuredResume.skills || {};
  const education = structuredResume.education || [];

  const shortDescriptions = experience.filter(
    (exp) => !exp.description && !exp.briefDescription,
  );
  if (shortDescriptions.length > 0) {
    insights.push(
      `Add descriptions for ${shortDescriptions.length} role${shortDescriptions.length > 1 ? "s" : ""} to improve clarity.`,
    );
  }

  const allSkillsCount = Object.values(skills)
    .filter(Array.isArray)
    .reduce((sum, arr) => sum + arr.length, 0);
  if (!sections.hasTechnicalSkills) {
    insights.push(
      "Add technical skills that match your target roles.",
    );
  } else if (!hasCategorizedSkills(skills)) {
    insights.push(
      "Organize existing skills by category so recruiters can scan them faster.",
    );
  }

  const achievementsCount = experience
    .filter(
      (exp) =>
        Array.isArray(exp.achievements || exp.achievementsMetrics) &&
        (exp.achievements || exp.achievementsMetrics).length > 0,
    ).length;
  if (!sections.hasAchievements && experience.length > 0) {
    insights.push(
      "Include quantifiable achievements (percentages, revenue, time saved, users impacted) for each role.",
    );
  } else if (!sections.hasMetrics && sections.hasAchievements) {
    insights.push(
      "Strengthen existing achievements with measurable numbers where truthful.",
    );
  }

  if (!sections.hasProjects) {
    insights.push(
      "Consider adding a projects section to showcase technical work and problem-solving abilities.",
    );
  } else if (!sections.projectsHaveTechnologies) {
    insights.push("Add technologies used to existing projects.");
  }

  if (!sections.hasEducation) {
    insights.push(
      "Add educational background including degree, institution, and graduation year for completeness.",
    );
  }

  if (!sections.hasCertifications) {
    insights.push("Add certifications only if they are relevant to your target role.");
  }

  return [...new Set(insights.filter(Boolean))].slice(0, 10);
}

export function hasSectionData(structuredResume, section) {
  return Boolean(getResumeSectionState(structuredResume)[section]);
}

function getResumeSectionState(structuredResume) {
  const skills = structuredResume.skills || {};
  const experience = structuredResume.experience || [];
  const projects = structuredResume.projects || [];
  const certifications = structuredResume.certifications || structuredResume.education?.certifications || [];
  const education = structuredResume.education || [];
  const technicalSkills = skills.technicalSkills || skills.coreCompetencies || [];
  const achievements = experience.flatMap((exp) => exp.achievements || exp.achievementsMetrics || []);
  const metrics = [
    ...achievements,
    ...(structuredResume.keywords?.metrics || []),
  ].filter((item) => /\d|%|\$/.test(String(item || "")));

  return {
    hasTechnicalSkills: technicalSkills.length > 0,
    hasCertifications: certifications.length > 0,
    hasAchievements: achievements.length > 0,
    hasMetrics: metrics.length > 0,
    hasProjects: projects.length > 0,
    hasEducation: education.length > 0,
    projectsHaveTechnologies: projects.some((project) => project.technologies?.length > 0),
  };
}

function shouldKeepInsight(insight, sections) {
  const text = String(insight || "").toLowerCase();
  if (!text) return false;

  if (/add .*technical skills|add .*skills/.test(text) && sections.hasTechnicalSkills) return false;
  if (/add .*certification|add .*certifications/.test(text) && sections.hasCertifications) return false;
  if (/add .*achievement|add .*achievements/.test(text) && sections.hasAchievements) return false;
  if (/add .*project|add .*projects/.test(text) && sections.hasProjects) return false;
  if (/add .*education|educational background/.test(text) && sections.hasEducation) return false;

  return true;
}

function hasCategorizedSkills(skills) {
  return ["technicalSkills", "softSkills", "tools", "frameworks", "languages"]
    .some((key) => Array.isArray(skills[key]) && skills[key].length > 0);
}
