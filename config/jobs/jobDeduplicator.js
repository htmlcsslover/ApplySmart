export function createJobSignature(job) {
  const title = normalizeValue(job.title);
  const companyType = normalizeValue(job.companyType);
  const requiredSkills = normalizeSkillList(job.requiredSkills).join("|");

  return `${title}::${companyType}::${requiredSkills}`;
}

export function dedupeJobs(jobs) {
  const uniqueJobs = [];

  (jobs || []).forEach((job) => {
    if (!uniqueJobs.some((existingJob) => isSameJob(existingJob, job))) {
      uniqueJobs.push(job);
    }
  });

  return uniqueJobs;
}

export function isSameJob(jobA, jobB) {
  const sameTitle = normalizeValue(jobA.title) === normalizeValue(jobB.title);
  const sameCompanyType =
    normalizeValue(jobA.companyType) === normalizeValue(jobB.companyType);
  const sameRequiredSkills =
    normalizeSkillList(jobA.requiredSkills).join("|") ===
    normalizeSkillList(jobB.requiredSkills).join("|");

  return sameTitle && (sameRequiredSkills || sameCompanyType);
}

function normalizeValue(value) {
  return String(value || "").trim().toLowerCase();
}

function normalizeSkillList(skills) {
  return [...new Set((skills || []).map(normalizeValue))].sort();
}
