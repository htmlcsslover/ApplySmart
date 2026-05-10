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

  // Use Groq-provided suggestions as primary source (handle both shapes)
  const groqInsights =
    structuredResume.suggestions?.resumeImprovements ||
    structuredResume.suggestions?.resumeImprovementInsights ||
    [];

  if (Array.isArray(groqInsights)) {
    insights.push(...groqInsights.filter(Boolean));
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
  if (allSkillsCount < 5) {
    insights.push(
      "Add more skills to improve ATS keyword matching with job descriptions.",
    );
  }

  const achievementsCount = experience
    .filter(
      (exp) =>
        Array.isArray(exp.achievements || exp.achievementsMetrics) &&
        (exp.achievements || exp.achievementsMetrics).length > 0,
    ).length;
  if (achievementsCount < experience.length && experience.length > 0) {
    insights.push(
      "Include quantifiable achievements (percentages, revenue, time saved, users impacted) for each role.",
    );
  }

  if (!structuredResume.projects || (Array.isArray(structuredResume.projects) && structuredResume.projects.length === 0)) {
    insights.push(
      "Consider adding a projects section to showcase technical work and problem-solving abilities.",
    );
  }

  if (education.length === 0) {
    insights.push(
      "Add educational background including degree, institution, and graduation year for completeness.",
    );
  }

  return [...new Set(insights.filter(Boolean))].slice(0, 10);
}
