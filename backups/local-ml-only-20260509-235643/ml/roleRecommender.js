import { roleRules } from "./roleRules.js";
import { calculateRoleScore, getMissingSkills } from "./textScorer.js";

export function recommendRolesFromResume(resumeData) {
  const userSkills = resumeData?.skills || [];

  return roleRules
    .map((role) => {
      const matchedSkills = [...role.requiredSkills, ...role.niceToHaveSkills]
        .filter((skill) => userSkills.map((item) => item.toLowerCase()).includes(skill));

      return {
        title: role.title,
        score: calculateRoleScore(userSkills, role),
        matchedSkills,
        missingSkills: getMissingSkills(userSkills, role),
        description: role.description,
      };
    })
    .sort((first, second) => second.score - first.score)
    .slice(0, 5);
}
