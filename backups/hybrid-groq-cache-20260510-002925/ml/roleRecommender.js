import { roleRules } from "./roleRules.js";
import { extractSkillsFromText } from "./skillExtractor.js";

export function recommendRolesFromResume(resumeText) {
  const resumeSkills = (Array.isArray(resumeText?.skills)
    ? resumeText.skills
    : extractSkillsFromText(resumeText)
  ).map((skill) => String(skill).toLowerCase());

  return roleRules
    .map((role) => {
      const requiredMatches = role.requiredSkills.filter((skill) =>
        resumeSkills.includes(skill),
      );
      const niceToHaveMatches = role.niceToHaveSkills.filter((skill) =>
        resumeSkills.includes(skill),
      );
      const matchedSkills = [...requiredMatches, ...niceToHaveMatches];
      const missingSkills = [...role.requiredSkills, ...role.niceToHaveSkills].filter(
        (skill) => !resumeSkills.includes(skill),
      );
      const requiredScore = role.requiredSkills.length === 0
        ? 0
        : (requiredMatches.length / role.requiredSkills.length) * 75;
      const niceToHaveScore = role.niceToHaveSkills.length === 0
        ? 0
        : (niceToHaveMatches.length / role.niceToHaveSkills.length) * 25;

      return {
        title: role.title,
        score: Math.round(requiredScore + niceToHaveScore),
        matchedSkills,
        missingSkills,
        description: role.description,
      };
    })
    .sort((first, second) => second.score - first.score)
    .slice(0, 5);
}
