export function calculateSkillMatch(userSkills, roleSkills) {
  const normalizedUserSkills = normalizeSkillList(userSkills);
  const normalizedRoleSkills = normalizeSkillList(roleSkills);

  if (normalizedRoleSkills.length === 0) return 0;

  const matchedSkills = normalizedRoleSkills.filter((skill) =>
    normalizedUserSkills.includes(skill),
  );

  return Math.round((matchedSkills.length / normalizedRoleSkills.length) * 100);
}

export function calculateRoleScore(userSkills, role) {
  const requiredScore = calculateSkillMatch(userSkills, role.requiredSkills);
  const niceToHaveScore = calculateSkillMatch(userSkills, role.niceToHaveSkills);

  return Math.round(requiredScore * 0.75 + niceToHaveScore * 0.25);
}

export function getMissingSkills(userSkills, role) {
  const normalizedUserSkills = normalizeSkillList(userSkills);

  return [...role.requiredSkills, ...role.niceToHaveSkills].filter(
    (skill) => !normalizedUserSkills.includes(skill.toLowerCase()),
  );
}

function normalizeSkillList(skillList) {
  return [...new Set((skillList || []).map((skill) => String(skill).toLowerCase()))];
}
