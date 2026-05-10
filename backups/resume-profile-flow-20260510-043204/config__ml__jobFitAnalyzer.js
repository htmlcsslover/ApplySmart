import { normalizeText, dedupeArray } from "./textProcessor.js";
import { getDisplaySkills } from "./skillExtractor.js";
import { getCurrentStructuredResume } from "../resume/resumeStorage.js";
/**
 * Analyzes fit for a specific suggested job using local ML only.
 * Compares job requirements against structured resume, current employment, and applications.
 * @param {object} job - Suggested job object
 * @param {object} options - Optional context (currentJob, partTimeJobs)
 * @returns {object} Detailed job fit analysis
 */
export function analyzeJobFit(job, options = {}) {
  const structuredResume = getCurrentStructuredResume();
  if (!structuredResume) {
    return createEmptyAnalysis(job);
  }

  const currentJob = options.currentJob || getCurrentPrimaryJob();
  const partTimeJobs = options.partTimeJobs || getPartTimeJobs();

  const analysis = {
    job: {
      title: getJobTitle(job),
      company: job.company || job.companyType || job.jobFamily || "",
      description: job.description || job.whyItMatches || "",
      level: job.level || job.seniorityLevel || "",
      locationType: job.locationType || "",
      requiredSkills: getJobSkills(job),
      niceToHaveSkills: job.niceToHaveSkills || job.missingSkills || [],
    },
    whyTheyFit: analyzeWhyTheyFit(structuredResume, job, currentJob, partTimeJobs),
    resumeImprovements: analyzeResumeImprovements(structuredResume, job),
    currentWeaknesses: analyzeCurrentWeaknesses(structuredResume, job, currentJob),
    recommendedTraining: analyzeRecommendedTraining(structuredResume, job),
    relevantCertifications: getRelevantCertifications(structuredResume, job),
    fitScore: job.score || calculateFitScore(structuredResume, job),
    careerTransition: analyzeCareerTransition(currentJob, job, structuredResume),
  };

  return analysis;
}

export function analyzeSuggestedJobFit({
  structuredResume,
  suggestedJob,
  primaryJob = null,
  partTimeJobs = [],
}) {
  const job = suggestedJob || {};
  const resume = structuredResume || getCurrentStructuredResume();
  if (!resume) {
    return toExpectedShape(createEmptyAnalysis(job));
  }

  return toExpectedShape(
    analyzeJobFit(job, {
      currentJob: primaryJob,
      partTimeJobs,
    }),
  );
}

/**
 * Analyzes why the user fits the suggested job.
 */
function analyzeWhyTheyFit(structuredResume, job, currentJob, partTimeJobs) {
  const reasons = [];

  // Matching skills
  const resumeSkills = getDisplaySkills(structuredResume);
  const jobSkills = getJobSkills(job);
  const matchingSkills = resumeSkills.filter(skill =>
    jobSkills.some(js => normalizeText(skill).includes(normalizeText(js)) || normalizeText(js).includes(normalizeText(skill)))
  );

  if (matchingSkills.length > 0) {
    reasons.push({
      category: "Matching Skills",
      items: matchingSkills.slice(0, 8)
    });
  }

  // Relevant experience
  const relevantExperience = (structuredResume.experience || [])
    .filter(exp => {
      const expText = normalizeText(`${exp.jobTitle || ""} ${exp.briefDescription || ""}`);
      return jobSkills.some(js => expText.includes(normalizeText(js))) ||
             expText.includes(normalizeText(getJobTitle(job)));
    })
    .slice(0, 3);

  if (relevantExperience.length > 0) {
    reasons.push({
      category: "Relevant Experience",
      items: relevantExperience.map(exp => `${exp.jobTitle} at ${exp.companyName}`)
    });
  }

  // Matching technologies
  const allTechnologies = [
    ...(structuredResume.skills?.toolsFrameworks || []),
    ...(structuredResume.skills?.programmingLanguages || []),
    ...(structuredResume.skills?.technicalSkills || []),
  ];

  const matchingTechs = allTechnologies.filter(tech =>
    jobSkills.some(js => normalizeText(tech).includes(normalizeText(js)) || normalizeText(js).includes(normalizeText(tech)))
  );

  if (matchingTechs.length > 0) {
    reasons.push({
      category: "Matching Technologies",
      items: matchingTechs.slice(0, 6)
    });
  }

  // Related domain expertise
  const domainExpertise = structuredResume.keywords?.domainExpertise || [];
  if (domainExpertise.length > 0) {
    const matchingDomain = domainExpertise.filter(domain =>
      normalizeText(getJobTitle(job)).includes(normalizeText(domain)) ||
      normalizeText(job.description || "").includes(normalizeText(domain))
    );
    if (matchingDomain.length > 0) {
      reasons.push({
        category: "Domain Expertise",
        items: matchingDomain.slice(0, 4)
      });
    }
  }

  // Current job progression
  if (currentJob) {
    const currentRole = currentJob.role || currentJob.jobTitle || "";
      const targetRole = getJobTitle(job);
    if (isCareerProgression(currentRole, targetRole)) {
      reasons.push({
        category: "Career Progression",
        items: [`Progression from ${currentRole} to ${targetRole}`]
      });
    }
  }

  return reasons;
}

/**
 * Analyzes resume improvements needed for the job.
 */
function analyzeResumeImprovements(structuredResume, job) {
  const improvements = [];

  const jobSkills = getJobSkills(job);
  const resumeSkills = getDisplaySkills(structuredResume);
  const missingSkills = jobSkills.filter(js =>
    !resumeSkills.some(rs => normalizeText(rs).includes(normalizeText(js)) || normalizeText(js).includes(normalizeText(rs)))
  );

  if (missingSkills.length > 0) {
    improvements.push({
      category: "Missing Resume Keywords",
      items: missingSkills.slice(0, 6)
    });
  }

  // Weak areas from career signals
  const careerSignals = structuredResume.careerSignals || {};
  if (careerSignals.resumeQualityReadability && careerSignals.resumeQualityReadability.toLowerCase().includes("weak")) {
    improvements.push({
      category: "Resume Readability",
      items: ["Improve clarity and structure of resume sections"]
    });
  }

  // Missing ATS keywords
  const atsKeywords = structuredResume.keywords?.atsKeywords || [];
  const jobAtsKeywords = jobSkills.filter(js => atsKeywords.some(ak => normalizeText(js).includes(normalizeText(ak))));
  const missingAts = jobSkills.filter(js => !atsKeywords.some(ak => normalizeText(js).includes(normalizeText(ak))));
  
  if (missingAts.length > 0) {
    improvements.push({
      category: "Missing ATS Keywords",
      items: missingAts.slice(0, 5)
    });
  }

  // Unclear experience
  const experience = structuredResume.experience || [];
  const unclearExp = experience.filter(exp => !exp.briefDescription || exp.briefDescription.length < 20);
  if (unclearExp.length > 0) {
    improvements.push({
      category: "Unclear Experience Descriptions",
      items: ["Add more detail to experience descriptions, focusing on achievements and impact"]
    });
  }

  // Summary improvements
  const summary = structuredResume.profile?.professionalSummary || "";
  if (!summary || summary.length < 50) {
    improvements.push({
      category: "Summary Enhancement",
      items: ["Strengthen professional summary with key achievements and career goals"]
    });
  }

  return improvements;
}

/**
 * Analyzes current weaknesses for the job.
 */
function analyzeCurrentWeaknesses(structuredResume, job, currentJob) {
  const weaknesses = [];

  // Leadership experience
  const leadership = structuredResume.careerSignals?.leadershipExperience || "";
  if (!leadership || leadership.toLowerCase().includes("limited") || leadership.toLowerCase().includes("none")) {
    const title = getJobTitle(job).toLowerCase();
    if (title.includes("lead") || title.includes("manager") || title.includes("senior")) {
      weaknesses.push({
        category: "Leadership Experience",
        items: ["Limited leadership experience for this role level"]
      });
    }
  }

  // Years of experience
  const yearsOfExp = structuredResume.profile?.yearsOfExperience || "0";
  const expNum = parseInt(yearsOfExp) || 0;
  if (job.level && (job.level.toLowerCase().includes("senior") || job.level.toLowerCase().includes("lead"))) {
    if (expNum < 5) {
      weaknesses.push({
        category: "Experience Level",
        items: [`Only ${expNum} years of experience, may need more for ${job.level} role`]
      });
    }
  }

  // Missing framework/tool
  const jobSkills = getJobSkills(job);
  const resumeSkills = getDisplaySkills(structuredResume);
  const frameworks = structuredResume.skills?.toolsFrameworks || [];
  const missingFrameworks = jobSkills.filter(js =>
    js.toLowerCase().includes("framework") || js.toLowerCase().includes("library")
  ).filter(js => !resumeSkills.some(rs => normalizeText(rs).includes(normalizeText(js))));

  if (missingFrameworks.length > 0) {
    weaknesses.push({
      category: "Missing Frameworks/Tools",
      items: missingFrameworks.slice(0, 4)
    });
  }

  // Portfolio
  const portfolio = structuredResume.profile?.contactInformation?.portfolioWebsite || "";
  const jobTitle = getJobTitle(job).toLowerCase();
  if (!portfolio && (jobTitle.includes("developer") || jobTitle.includes("designer") || jobTitle.includes("engineer"))) {
    weaknesses.push({
      category: "Portfolio",
      items: ["No portfolio link detected - important for technical/creative roles"]
    });
  }

  // Project evidence
  const experience = structuredResume.experience || [];
  const hasProjects = experience.some(exp => exp.achievementsMetrics && exp.achievementsMetrics.length > 0);
  if (!hasProjects) {
    weaknesses.push({
      category: "Project Evidence",
      items: ["Limited project achievements and metrics in experience"]
    });
  }

  // Timeline consistency
  const timeline = structuredResume.careerSignals?.employmentTimelineConsistency || "";
  if (timeline && timeline.toLowerCase().includes("inconsistent")) {
    weaknesses.push({
      category: "Timeline",
      items: ["Employment timeline shows gaps or inconsistencies"]
    });
  }

  return weaknesses;
}

/**
 * Analyzes recommended training/certifications for the job.
 */
function analyzeRecommendedTraining(structuredResume, job) {
  const recommendations = [];

  const jobSkills = getJobSkills(job);
  const resumeSkills = getDisplaySkills(structuredResume);
  const missingSkills = jobSkills.filter(js =>
    !resumeSkills.some(rs => normalizeText(rs).includes(normalizeText(js)) || normalizeText(js).includes(normalizeText(rs)))
  );

  // Map missing skills to training/certs
  const skillToTraining = {
    "react": ["React Official Documentation", "React - The Complete Guide (Udemy)", "Meta Front-End Developer Certificate"],
    "typescript": ["TypeScript Deep Dive", "Understanding TypeScript (Udemy)", "TypeScript Certification"],
    "aws": ["AWS Cloud Practitioner", "AWS Solutions Architect Associate", "AWS Certified Developer"],
    "python": ["Python for Everybody (Coursera)", "Complete Python Bootcamp (Udemy)", "Python Institute Certification"],
    "machine learning": ["Machine Learning Specialization (Coursera)", "Google ML Certification", "AWS ML Specialty"],
    "data science": ["Data Science Specialization (Coursera)", "IBM Data Science Professional Certificate"],
    "ux": ["Google UX Design Certificate", "Interaction Design Foundation", "Nielsen Norman Group Courses"],
    "agile": ["Scrum Master Certification", "PMI-ACP", "SAFe Agilist"],
    "devops": ["AWS DevOps Engineer", "Docker Certification", "Kubernetes Administrator"],
    "cloud": ["AWS Cloud Practitioner", "Azure Fundamentals", "Google Cloud Digital Leader"],
    "security": ["CompTIA Security+", "CISSP", "AWS Security Specialty"],
    "leadership": ["Leadership and Management (Coursera)", "Project Management Professional (PMP)", "Scrum Master"],
  };

  missingSkills.forEach(skill => {
    const normalizedSkill = normalizeText(skill).toLowerCase();
    for (const [key, trainings] of Object.entries(skillToTraining)) {
      if (normalizedSkill.includes(key) || key.includes(normalizedSkill)) {
        recommendations.push({
          category: skill,
          items: trainings.slice(0, 3)
        });
        break;
      }
    }
  });

  // Generic recommendations if no specific matches
  if (recommendations.length === 0 && missingSkills.length > 0) {
    recommendations.push({
      category: "General Skill Development",
      items: ["Online courses (Coursera, Udemy, edX)", "Industry workshops and conferences", "Hands-on projects and portfolio building"]
    });
  }

  return recommendations;
}

/**
 * Gets relevant certifications the user already has.
 */
function getRelevantCertifications(structuredResume, job) {
  const certifications = structuredResume.certifications || structuredResume.education?.certifications || [];
  if (!certifications || certifications.length === 0) {
    return [];
  }

  const jobSkills = getJobSkills(job);
  const relevantCerts = certifications.filter(cert => {
    const certText = normalizeText(cert);
    return jobSkills.some(js => certText.includes(normalizeText(js)) || normalizeText(js).includes(certText));
  });

  if (relevantCerts.length > 0) {
    return {
      title: "Relevant Certifications You Already Have",
      items: relevantCerts.slice(0, 5)
    };
  }

  return [];
}

/**
 * Calculates fit score for the job.
 */
function calculateFitScore(structuredResume, job) {
  const resumeSkills = getDisplaySkills(structuredResume);
  const jobSkills = getJobSkills(job);

  if (jobSkills.length === 0) return 50;

  const matchingSkills = resumeSkills.filter(skill =>
    jobSkills.some(js => normalizeText(skill).includes(normalizeText(js)) || normalizeText(js).includes(normalizeText(skill)))
  );

  const skillScore = (matchingSkills.length / jobSkills.length) * 100;

  // Experience bonus
  const yearsOfExp = parseInt(structuredResume.profile?.yearsOfExperience || "0") || 0;
  const expBonus = Math.min(yearsOfExp * 5, 20);

  const finalScore = Math.min(Math.round(skillScore + expBonus), 100);
  return finalScore;
}

/**
 * Analyzes career transition potential.
 */
function analyzeCareerTransition(currentJob, job, structuredResume) {
  if (!currentJob) {
    return {
      isTransition: false,
      analysis: "No current job data available"
    };
  }

  const currentRole = currentJob.role || currentJob.jobTitle || "";
  const targetRole = getJobTitle(job);

  if (isCareerProgression(currentRole, targetRole)) {
    return {
      isTransition: true,
      type: "progression",
      analysis: `Natural career progression from ${currentRole} to ${targetRole}`
    };
  }

  if (isPivot(currentRole, targetRole, structuredResume)) {
    return {
      isTransition: true,
      type: "pivot",
      analysis: `Career pivot from ${currentRole} to ${targetRole} - supported by relevant skills`
    };
  }

  return {
    isTransition: false,
    analysis: `${currentRole} and ${targetRole} are in different career tracks`
  };
}

/**
 * Checks if target role is a progression from current role.
 */
function isCareerProgression(currentRole, targetRole) {
  const progressionMap = {
    "junior": ["mid", "senior", "lead"],
    "mid": ["senior", "lead", "principal"],
    "senior": ["lead", "principal", "staff"],
    "developer": ["senior developer", "lead developer", "tech lead"],
    "engineer": ["senior engineer", "lead engineer", "principal engineer"],
    "analyst": ["senior analyst", "lead analyst", "manager"],
  };

  const current = normalizeText(currentRole).toLowerCase();
  const target = normalizeText(targetRole).toLowerCase();

  for (const [key, values] of Object.entries(progressionMap)) {
    if (current.includes(key) && values.some(v => target.includes(v))) {
      return true;
    }
  }

  return false;
}

/**
 * Checks if target role is a career pivot.
 */
function isPivot(currentRole, targetRole, structuredResume) {
  const current = normalizeText(currentRole).toLowerCase();
  const target = normalizeText(targetRole).toLowerCase();

  // Check if different domains
  const domains = ["engineer", "developer", "designer", "analyst", "manager", "marketing", "sales"];
  const currentDomain = domains.find(d => current.includes(d));
  const targetDomain = domains.find(d => target.includes(d));

  if (currentDomain && targetDomain && currentDomain !== targetDomain) {
    // Check if user has relevant skills for pivot
    const resumeSkills = getDisplaySkills(structuredResume);
    const hasRelevantSkills = resumeSkills.some(skill => target.includes(normalizeText(skill)));
    return hasRelevantSkills;
  }

  return false;
}

/**
 * Gets current primary job from applications.
 */
function getCurrentPrimaryJob() {
  const applications = getApplications();
  const primaryJob = applications.find(app =>
    app.employmentType === "Primary Job" &&
    app.status === "Hired"
  );

  if (primaryJob) {
    return {
      role: primaryJob.role,
      company: primaryJob.company,
      description: primaryJob.description,
      hiredDate: primaryJob.appliedDate,
      employmentType: primaryJob.employmentType
    };
  }

  return null;
}

/**
 * Gets part-time jobs from applications.
 */
function getPartTimeJobs() {
  const applications = getApplications();
  return applications
    .filter(app => app.employmentType === "Part Time" && app.status === "Hired")
    .map(app => ({
      role: app.role,
      company: app.company,
      description: app.description,
      hiredDate: app.appliedDate,
      employmentType: app.employmentType
    }));
}

function getApplications() {
  try {
    return JSON.parse(localStorage.getItem("applications")) || [];
  } catch (_) {
    return [];
  }
}

/**
 * Creates empty analysis when no resume data is available.
 */
function createEmptyAnalysis(job) {
  return {
    job: {
      title: getJobTitle(job),
      company: job.company || job.companyType || job.jobFamily || "",
      description: job.description || job.whyItMatches || "",
      level: job.level || job.seniorityLevel || "",
      locationType: job.locationType || "",
      requiredSkills: getJobSkills(job),
      niceToHaveSkills: job.niceToHaveSkills || job.missingSkills || [],
    },
    whyTheyFit: [],
    resumeImprovements: [],
    currentWeaknesses: [],
    recommendedTraining: [],
    relevantCertifications: [],
    fitScore: job.score || 0,
    careerTransition: {
      isTransition: false,
      analysis: "No resume data available for analysis"
    }
  };
}

function getJobTitle(job) {
  return String(job?.jobTitle || job?.title || job?.role || "Suggested Job").trim();
}

function getJobSkills(job) {
  return [
    ...(Array.isArray(job?.requiredSkills) ? job.requiredSkills : []),
    ...(Array.isArray(job?.skillsUsed) ? job.skillsUsed : []),
    ...(Array.isArray(job?.matchedSkills) ? job.matchedSkills : []),
  ].filter(Boolean);
}

function toExpectedShape(analysis) {
  return {
    jobTitle: analysis.job?.title || "Suggested Job",
    fitScore: analysis.fitScore || 0,
    fitLevel: getFitLevel(analysis.fitScore || 0),
    whyTheyFit: flattenCategorizedItems(analysis.whyTheyFit),
    resumeRevisions: flattenCategorizedItems(analysis.resumeImprovements),
    weaknesses: flattenCategorizedItems(analysis.currentWeaknesses),
    recommendedTraining: flattenTraining(analysis.recommendedTraining),
    matchingCertifications: flattenCertifications(analysis.relevantCertifications),
    matchingSkills: getJobSkills(analysis.job),
    job: analysis.job,
  };
}

function flattenCategorizedItems(groups) {
  return (groups || []).flatMap((group) =>
    Array.isArray(group.items) ? group.items : [],
  ).map(String).filter(Boolean);
}

function flattenTraining(groups) {
  return (groups || []).flatMap((group) =>
    Array.isArray(group.items)
      ? group.items.map((item) => typeof item === "string" ? item : item.name)
      : [],
  ).map(String).filter(Boolean);
}

function flattenCertifications(certifications) {
  if (Array.isArray(certifications)) return certifications.map(String).filter(Boolean);
  return (certifications?.items || []).map(String).filter(Boolean);
}

function getFitLevel(score) {
  if (score >= 75) return "Strong fit";
  if (score >= 50) return "Moderate fit";
  return "Low fit";
}
