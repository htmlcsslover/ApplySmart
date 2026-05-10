import { normalizeText, dedupeArray } from "./textProcessor.js";
import { getDisplaySkills } from "./skillExtractor.js";
import { getCurrentStructuredResume } from "../resume/resumeStorage.js";
/**
 * Generates a career roadmap based on current profile and target goals.
 * Uses local ML to suggest progression paths, skills, certifications, and milestones.
 * @param {object} options - Optional context (targetRole, timeframe)
 * @returns {object} Career roadmap with milestones, skills, certifications, and timeline
 */
export function generateCareerRoadmap(options = {}) {
  const structuredResume = getCurrentStructuredResume();
  if (!structuredResume) {
    return createEmptyRoadmap();
  }

  const targetRole = options.targetRole || inferTargetRole(structuredResume);
  const currentJob = getCurrentPrimaryJob();
  const partTimeJobs = getPartTimeJobs();

  const roadmap = {
    targetRole: targetRole,
    currentLevel: determineCurrentLevel(structuredResume, currentJob),
    roadmapTitle: generateRoadmapTitle(targetRole, structuredResume),
    milestones: generateMilestones(structuredResume, targetRole, currentJob),
    skillProgression: generateSkillProgression(structuredResume, targetRole),
    recommendedCertifications: generateRecommendedCertifications(structuredResume, targetRole),
    recommendedTechnologies: generateRecommendedTechnologies(structuredResume, targetRole),
    suggestedJobTitles: generateSuggestedJobTitles(structuredResume, targetRole, currentJob),
    learningSequence: generateLearningSequence(structuredResume, targetRole),
    estimatedTimeline: estimateTimeline(structuredResume, targetRole, currentJob),
    careerPath: determineCareerPath(structuredResume, currentJob, targetRole),
  };

  return roadmap;
}

/**
 * Determines the user's current career level.
 */
function determineCurrentLevel(structuredResume, currentJob) {
  const yearsOfExp = parseInt(structuredResume.profile?.yearsOfExperience || "0") || 0;
  const seniority = structuredResume.profile?.seniorityLevel || "";
  const currentRole = currentJob?.role || "";

  if (currentRole) {
    const role = normalizeText(currentRole).toLowerCase();
    if (role.includes("senior") || role.includes("lead") || role.includes("principal")) {
      return "Senior/Lead";
    }
    if (role.includes("manager") || role.includes("head")) {
      return "Management";
    }
    if (role.includes("junior") || role.includes("intern")) {
      return "Junior/Entry";
    }
  }

  if (seniority) {
    if (seniority.toLowerCase().includes("senior")) return "Senior";
    if (seniority.toLowerCase().includes("mid")) return "Mid-Level";
    if (seniority.toLowerCase().includes("junior")) return "Junior";
    if (seniority.toLowerCase().includes("lead")) return "Lead";
  }

  if (yearsOfExp >= 7) return "Senior";
  if (yearsOfExp >= 4) return "Mid-Level";
  if (yearsOfExp >= 2) return "Junior";
  return "Entry-Level";
}

/**
 * Infers target role from structured resume data.
 */
function inferTargetRole(structuredResume) {
  const suggestedRoles = structuredResume.suggestions?.suggestedRolesBasedOnResume || [];
  const candidateFit = structuredResume.careerSignals?.candidateFitForRoles || [];

  if (suggestedRoles.length > 0) {
    return suggestedRoles[0];
  }

  if (candidateFit.length > 0) {
    return candidateFit[0];
  }

  const experience = structuredResume.experience || [];
  if (experience.length > 0) {
    const latestRole = experience[0].jobTitle || "";
    if (latestRole) return latestRole;
  }

  return "Career Advancement";
}

/**
 * Generates roadmap title.
 */
function generateRoadmapTitle(targetRole, structuredResume) {
  const currentSkills = getDisplaySkills(structuredResume);
  return `Roadmap to ${targetRole}`;
}

/**
 * Generates career milestones.
 */
function generateMilestones(structuredResume, targetRole, currentJob) {
  const currentLevel = determineCurrentLevel(structuredResume, currentJob);
  const milestones = [];

  const target = normalizeText(targetRole).toLowerCase();
  const current = normalizeText(currentLevel).toLowerCase();

  // Define milestone sequences based on career paths
  const milestoneSequences = {
    "frontend developer": [
      { title: "Master HTML/CSS/JavaScript", timeframe: "0-3 months", priority: "high" },
      { title: "Learn React or Vue.js", timeframe: "3-6 months", priority: "high" },
      { title: "Build Portfolio Projects", timeframe: "6-9 months", priority: "high" },
      { title: "Learn TypeScript", timeframe: "9-12 months", priority: "medium" },
      { title: "Learn API Integration", timeframe: "12-15 months", priority: "medium" },
      { title: "Learn Testing (Jest, Cypress)", timeframe: "15-18 months", priority: "medium" },
      { title: "Apply for Mid-Level Frontend Roles", timeframe: "18-24 months", priority: "high" },
    ],
    "backend developer": [
      { title: "Master Server-Side Language (Node.js, Python, Java)", timeframe: "0-3 months", priority: "high" },
      { title: "Learn Database Design (SQL, NoSQL)", timeframe: "3-6 months", priority: "high" },
      { title: "Build RESTful APIs", timeframe: "6-9 months", priority: "high" },
      { title: "Learn Cloud Services (AWS, GCP)", timeframe: "9-12 months", priority: "medium" },
      { title: "Learn Docker and CI/CD", timeframe: "12-15 months", priority: "medium" },
      { title: "Learn Microservices Architecture", timeframe: "15-18 months", priority: "medium" },
      { title: "Apply for Mid-Level Backend Roles", timeframe: "18-24 months", priority: "high" },
    ],
    "full stack developer": [
      { title: "Master Frontend Fundamentals", timeframe: "0-3 months", priority: "high" },
      { title: "Learn Backend Development", timeframe: "3-6 months", priority: "high" },
      { title: "Build Full-Stack Projects", timeframe: "6-9 months", priority: "high" },
      { title: "Learn Database Integration", timeframe: "9-12 months", priority: "high" },
      { title: "Learn DevOps Basics", timeframe: "12-15 months", priority: "medium" },
      { title: "Master a Tech Stack (MERN, MEAN, etc.)", timeframe: "15-18 months", priority: "high" },
      { title: "Apply for Full-Stack Developer Roles", timeframe: "18-24 months", priority: "high" },
    ],
    "ux designer": [
      { title: "Learn Design Fundamentals", timeframe: "0-3 months", priority: "high" },
      { title: "Master Figma or Sketch", timeframe: "3-6 months", priority: "high" },
      { title: "Build Design Portfolio", timeframe: "6-9 months", priority: "high" },
      { title: "Learn User Research Methods", timeframe: "9-12 months", priority: "medium" },
      { title: "Learn Prototyping", timeframe: "12-15 months", priority: "medium" },
      { title: "Learn Design Systems", timeframe: "15-18 months", priority: "medium" },
      { title: "Apply for UX Designer Roles", timeframe: "18-24 months", priority: "high" },
    ],
    "product manager": [
      { title: "Learn Product Fundamentals", timeframe: "0-3 months", priority: "high" },
      { title: "Understand Agile/Scrum", timeframe: "3-6 months", priority: "high" },
      { title: "Learn Data Analysis", timeframe: "6-9 months", priority: "medium" },
      { title: "Build Product Case Studies", timeframe: "9-12 months", priority: "high" },
      { title: "Learn User Research", timeframe: "12-15 months", priority: "medium" },
      { title: "Learn Product Strategy", timeframe: "15-18 months", priority: "medium" },
      { title: "Apply for Product Manager Roles", timeframe: "18-24 months", priority: "high" },
    ],
    "data scientist": [
      { title: "Master Python/R", timeframe: "0-3 months", priority: "high" },
      { title: "Learn Statistics and Probability", timeframe: "3-6 months", priority: "high" },
      { title: "Learn Machine Learning Algorithms", timeframe: "6-9 months", priority: "high" },
      { title: "Build ML Projects", timeframe: "9-12 months", priority: "high" },
      { title: "Learn Data Visualization", timeframe: "12-15 months", priority: "medium" },
      { title: "Learn Big Data Technologies", timeframe: "15-18 months", priority: "medium" },
      { title: "Apply for Data Scientist Roles", timeframe: "18-24 months", priority: "high" },
    ],
    "devops engineer": [
      { title: "Learn Linux and Scripting", timeframe: "0-3 months", priority: "high" },
      { title: "Master Docker", timeframe: "3-6 months", priority: "high" },
      { title: "Learn CI/CD Pipelines", timeframe: "6-9 months", priority: "high" },
      { title: "Learn Cloud Platform (AWS/GCP/Azure)", timeframe: "9-12 months", priority: "high" },
      { title: "Learn Kubernetes", timeframe: "12-15 months", priority: "medium" },
      { title: "Learn Infrastructure as Code (Terraform)", timeframe: "15-18 months", priority: "medium" },
      { title: "Apply for DevOps Engineer Roles", timeframe: "18-24 months", priority: "high" },
    ],
  };

  // Find matching sequence
  let sequence = [];
  for (const [key, value] of Object.entries(milestoneSequences)) {
    if (target.includes(key)) {
      sequence = value;
      break;
    }
  }

  // If no specific sequence, generate generic one
  if (sequence.length === 0) {
    sequence = [
      { title: "Assess Current Skills and Gaps", timeframe: "0-1 month", priority: "high" },
      { title: "Learn Core Required Skills", timeframe: "1-6 months", priority: "high" },
      { title: "Build Relevant Projects", timeframe: "6-12 months", priority: "high" },
      { title: "Get Relevant Certifications", timeframe: "12-18 months", priority: "medium" },
      { title: "Network and Apply for Roles", timeframe: "18-24 months", priority: "high" },
    ];
  }

  // Filter milestones based on current level
  const filteredMilestones = sequence.filter(milestone => {
    if (current.includes("senior") && milestone.timeframe.includes("0-")) {
      return false;
    }
    return true;
  });

  return filteredMilestones.slice(0, 8);
}

/**
 * Generates skill progression recommendations.
 */
function generateSkillProgression(structuredResume, targetRole) {
  const currentSkills = getDisplaySkills(structuredResume);
  const skillProgressions = {
    "frontend developer": {
      current: ["HTML", "CSS", "JavaScript"],
      next: ["React/Vue", "TypeScript", "State Management"],
      advanced: ["Testing", "Performance Optimization", "Accessibility"]
    },
    "backend developer": {
      current: ["Node.js", "Python", "SQL"],
      next: ["API Design", "Cloud Services", "Docker"],
      advanced: ["Microservices", "CI/CD", "System Design"]
    },
    "full stack developer": {
      current: ["Frontend Basics", "Backend Basics"],
      next: ["Full Framework", "Database", "Authentication"],
      advanced: ["DevOps", "Architecture", "Scaling"]
    },
    "ux designer": {
      current: ["Design Tools", "Wireframing"],
      next: ["User Research", "Prototyping", "Design Systems"],
      advanced: ["Service Design", "Design Strategy", "Team Leadership"]
    },
    "product manager": {
      current: ["Product Basics", "Agile"],
      next: ["Data Analysis", "User Research", "Product Strategy"],
      advanced: ["Business Strategy", "Team Leadership", "Go-to-Market"]
    },
    "data scientist": {
      current: ["Python/R", "Statistics"],
      next: ["Machine Learning", "Data Visualization", "Big Data"],
      advanced: ["Deep Learning", "MLOps", "Research"]
    },
    "devops engineer": {
      current: ["Linux", "Scripting"],
      next: ["Docker", "CI/CD", "Cloud"],
      advanced: ["Kubernetes", "Infrastructure as Code", "Security"]
    },
  };

  const target = normalizeText(targetRole).toLowerCase();
  let progression = { current: [], next: [], advanced: [] };

  for (const [key, value] of Object.entries(skillProgressions)) {
    if (target.includes(key)) {
      progression = value;
      break;
    }
  }

  // Filter out skills the user already has
  progression.next = progression.next.filter(skill => 
    !currentSkills.some(cs => normalizeText(cs).includes(normalize(skill)))
  );
  progression.advanced = progression.advanced.filter(skill => 
    !currentSkills.some(cs => normalizeText(cs).includes(normalize(skill)))
  );

  return progression;
}

/**
 * Generates recommended certifications.
 */
function generateRecommendedCertifications(structuredResume, targetRole) {
  const certificationMap = {
    "frontend developer": [
      "Meta Front-End Developer Professional Certificate",
      "AWS Certified Developer - Associate",
      "Google UX Design Certificate",
    ],
    "backend developer": [
      "AWS Solutions Architect Associate",
      "Google Cloud Professional Developer",
      "MongoDB Certified Developer",
    ],
    "full stack developer": [
      "AWS Certified Developer - Associate",
      "Google Professional Cloud Developer",
      "Meta Full-Stack Developer Certificate",
    ],
    "ux designer": [
      "Google UX Design Professional Certificate",
      "Interaction Design Foundation Certification",
      "Nielsen Norman Group UX Certification",
    ],
    "product manager": [
      "Google Project Management Certificate",
      "Scrum Master Certification (CSM)",
      "Product School Product Manager Certificate",
    ],
    "data scientist": [
      "Google Data Analytics Professional Certificate",
      "IBM Data Science Professional Certificate",
      "AWS Machine Learning Specialty",
    ],
    "devops engineer": [
      "AWS DevOps Engineer Professional",
      "Google Cloud DevOps Engineer",
      "Kubernetes Administrator (CKA)",
    ],
  };

  const target = normalizeText(targetRole).toLowerCase();
  let certifications = [];

  for (const [key, value] of Object.entries(certificationMap)) {
    if (target.includes(key)) {
      certifications = value;
      break;
    }
  }

  // Filter out certifications the user already has
  const existingCerts = structuredResume.education?.certifications || [];
  const filteredCerts = certifications.filter(cert =>
    !existingCerts.some(ec => normalizeText(ec).includes(normalize(cert)))
  );

  return filteredCerts.slice(0, 5);
}

/**
 * Generates recommended technologies.
 */
function generateRecommendedTechnologies(structuredResume, targetRole) {
  const techMap = {
    "frontend developer": ["React", "Vue.js", "TypeScript", "Next.js", "Tailwind CSS", "GraphQL"],
    "backend developer": ["Node.js", "Python", "Java", "PostgreSQL", "MongoDB", "Redis", "AWS"],
    "full stack developer": ["React", "Node.js", "TypeScript", "PostgreSQL", "Docker", "AWS", "GraphQL"],
    "ux designer": ["Figma", "Sketch", "Adobe XD", "Principle", "InVision", "Miro"],
    "product manager": ["Jira", "Figma", "Google Analytics", "Mixpanel", "Amplitude", "Notion"],
    "data scientist": ["Python", "R", "TensorFlow", "PyTorch", "SQL", "Tableau", "AWS SageMaker"],
    "devops engineer": ["Docker", "Kubernetes", "Terraform", "AWS", "GitHub Actions", "Ansible", "Prometheus"],
  };

  const target = normalizeText(targetRole).toLowerCase();
  let technologies = [];

  for (const [key, value] of Object.entries(techMap)) {
    if (target.includes(key)) {
      technologies = value;
      break;
    }
  }

  // Filter out technologies the user already knows
  const currentSkills = getDisplaySkills(structuredResume);
  const filteredTechs = technologies.filter(tech =>
    !currentSkills.some(cs => normalizeText(cs).includes(normalize(tech)))
  );

  return filteredTechs.slice(0, 8);
}

/**
 * Generates suggested job titles based on progression.
 */
function generateSuggestedJobTitles(structuredResume, targetRole, currentJob) {
  const currentLevel = determineCurrentLevel(structuredResume, currentJob);
  const target = normalizeText(targetRole).toLowerCase();

  const titleProgressions = {
    "frontend developer": ["Junior Frontend Developer", "Frontend Developer", "Senior Frontend Developer", "Lead Frontend Developer", "Frontend Architect"],
    "backend developer": ["Junior Backend Developer", "Backend Developer", "Senior Backend Developer", "Lead Backend Developer", "Backend Architect"],
    "full stack developer": ["Junior Full Stack Developer", "Full Stack Developer", "Senior Full Stack Developer", "Lead Full Stack Developer", "Full Stack Architect"],
    "ux designer": ["Junior UX Designer", "UX Designer", "Senior UX Designer", "Lead UX Designer", "UX Director"],
    "product manager": ["Associate Product Manager", "Product Manager", "Senior Product Manager", "Group Product Manager", "Director of Product"],
    "data scientist": ["Junior Data Scientist", "Data Scientist", "Senior Data Scientist", "Lead Data Scientist", "Principal Data Scientist"],
    "devops engineer": ["Junior DevOps Engineer", "DevOps Engineer", "Senior DevOps Engineer", "Lead DevOps Engineer", "DevOps Architect"],
  };

  let progression = [];

  for (const [key, value] of Object.entries(titleProgressions)) {
    if (target.includes(key)) {
      progression = value;
      break;
    }
  }

  // Find current position in progression
  const current = normalizeText(currentLevel).toLowerCase();
  let startIndex = 0;

  if (current.includes("senior") || current.includes("lead")) {
    startIndex = 2;
  } else if (current.includes("mid")) {
    startIndex = 1;
  }

  // Return next 3 titles in progression
  return progression.slice(startIndex, startIndex + 3);
}

/**
 * Generates learning sequence based on dependencies.
 */
function generateLearningSequence(structuredResume, targetRole) {
  const sequences = {
    "frontend developer": [
      { step: 1, topic: "HTML/CSS Fundamentals", duration: "2-3 weeks", resources: ["MDN Web Docs", "freeCodeCamp"] },
      { step: 2, topic: "JavaScript ES6+", duration: "4-6 weeks", resources: ["JavaScript.info", "Eloquent JavaScript"] },
      { step: 3, topic: "React Framework", duration: "6-8 weeks", resources: ["React Docs", "React Tutorial"] },
      { step: 4, topic: "TypeScript", duration: "3-4 weeks", resources: ["TypeScript Docs", "Total TypeScript"] },
      { step: 5, topic: "State Management (Redux/Context)", duration: "2-3 weeks", resources: ["Redux Docs", "React Context"] },
      { step: 6, topic: "API Integration", duration: "3-4 weeks", resources: ["REST API Guide", "GraphQL"] },
      { step: 7, topic: "Testing (Jest, React Testing Library)", duration: "3-4 weeks", resources: ["Jest Docs", "Testing Library"] },
      { step: 8, topic: "Build Portfolio", duration: "4-6 weeks", resources: ["GitHub", "Personal Website"] },
    ],
    "backend developer": [
      { step: 1, topic: "Server-Side Language (Node.js/Python)", duration: "6-8 weeks", resources: ["Node.js Docs", "Python Docs"] },
      { step: 2, topic: "Database Design (SQL)", duration: "4-6 weeks", resources: ["PostgreSQL Tutorial", "SQLBolt"] },
      { step: 3, topic: "RESTful API Design", duration: "4-6 weeks", resources: ["REST API Guide", "API Design Best Practices"] },
      { step: 4, topic: "Authentication & Security", duration: "3-4 weeks", resources: ["OAuth 2.0", "JWT Guide"] },
      { step: 5, topic: "Cloud Services (AWS)", duration: "6-8 weeks", resources: ["AWS Training", "AWS Certified Cloud Practitioner"] },
      { step: 6, topic: "Docker & Containerization", duration: "3-4 weeks", resources: ["Docker Docs", "Docker Tutorial"] },
      { step: 7, topic: "CI/CD Pipelines", duration: "3-4 weeks", resources: ["GitHub Actions", "Jenkins"] },
      { step: 8, topic: "Build Backend Projects", duration: "6-8 weeks", resources: ["GitHub", "Portfolio"] },
    ],
    "full stack developer": [
      { step: 1, topic: "Frontend Fundamentals", duration: "6-8 weeks", resources: ["MDN", "freeCodeCamp"] },
      { step: 2, topic: "Backend Fundamentals", duration: "6-8 weeks", resources: ["Node.js", "Python"] },
      { step: 3, topic: "Database Integration", duration: "4-6 weeks", resources: ["PostgreSQL", "MongoDB"] },
      { step: 4, topic: "Full Stack Framework (MERN/MEAN)", duration: "8-10 weeks", resources: ["MERN Stack Tutorial", "MEAN Stack"] },
      { step: 5, topic: "Authentication & Authorization", duration: "3-4 weeks", resources: ["JWT", "Passport.js"] },
      { step: 6, topic: "API Development", duration: "4-6 weeks", resources: ["REST", "GraphQL"] },
      { step: 7, topic: "DevOps Basics", duration: "4-6 weeks", resources: ["Docker", "CI/CD"] },
      { step: 8, topic: "Build Full-Stack Projects", duration: "8-10 weeks", resources: ["GitHub", "Portfolio"] },
    ],
  };

  const targetNorm = normalizeText(targetRole).toLowerCase();
  for (const [key, value] of Object.entries(sequences)) {
    if (targetNorm.includes(key)) {
      return value;
    }
  }

  // Generic sequence if no match
  return [
    { step: 1, topic: "Assess Current Skills", duration: "1-2 weeks", resources: ["Self-assessment", "Skill gap analysis"] },
    { step: 2, topic: "Learn Core Fundamentals", duration: "8-12 weeks", resources: ["Online courses", "Documentation"] },
    { step: 3, topic: "Build Practice Projects", duration: "8-12 weeks", resources: ["GitHub", "Portfolio"] },
    { step: 4, topic: "Get Relevant Certifications", duration: "12-16 weeks", resources: ["Certification programs", "Study guides"] },
    { step: 5, topic: "Network and Apply", duration: "Ongoing", resources: ["LinkedIn", "Job boards", "Networking events"] },
  ];
}

/**
 * Estimates timeline to reach target role.
 */
function estimateTimeline(structuredResume, targetRole, currentJob) {
  const currentLevel = determineCurrentLevel(structuredResume, currentJob);
  const yearsOfExp = parseInt(structuredResume.profile?.yearsOfExperience || "0") || 0;

  const timelines = {
    "Entry-Level": "18-24 months",
    "Junior/Entry": "12-18 months",
    "Mid-Level": "12-18 months",
    "Senior/Lead": "6-12 months",
    "Management": "12-24 months",
  };

  let baseTimeline = timelines[currentLevel] || "18-24 months";

  // Adjust based on years of experience
  if (yearsOfExp >= 5) {
    baseTimeline = "6-12 months";
  } else if (yearsOfExp >= 3) {
    baseTimeline = "12-18 months";
  }

  return {
    estimatedDuration: baseTimeline,
    milestones: generateMilestones(structuredResume, targetRole, currentJob),
    keyFactors: [
      "Consistent learning and practice",
      "Building relevant projects",
      "Getting hands-on experience",
      "Networking in the industry",
      "Continuous skill development"
    ]
  };
}

/**
 * Determines career path type.
 */
function determineCareerPath(structuredResume, currentJob, targetRole) {
  const currentRole = currentJob?.role || "";
  const experience = structuredResume.experience || [];

  if (!currentRole) {
    return {
      type: "New Career",
      description: "Starting a new career path"
    };
  }

  const current = normalizeText(currentRole).toLowerCase();
  const target = normalizeText(targetRole).toLowerCase();

  // Check if same domain
  const domains = ["engineer", "developer", "designer", "analyst", "manager", "scientist"];
  const currentDomain = domains.find(d => current.includes(d));
  const targetDomain = domains.find(d => target.includes(d));

  if (currentDomain === targetDomain) {
    return {
      type: "Vertical Growth",
      description: "Advancing within the same career track"
    };
  }

  if (currentDomain && targetDomain && currentDomain !== targetDomain) {
    return {
      type: "Career Pivot",
      description: "Transitioning to a new career track"
    };
  }

  return {
    type: "Career Progression",
    description: "Moving to a more advanced role"
  };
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
 * Creates empty roadmap when no resume data is available.
 */
function createEmptyRoadmap() {
  return {
    targetRole: "Unknown",
    currentLevel: "Unknown",
    roadmapTitle: "Upload your resume to generate a career roadmap",
    milestones: [],
    skillProgression: { current: [], next: [], advanced: [] },
    recommendedCertifications: [],
    recommendedTechnologies: [],
    suggestedJobTitles: [],
    learningSequence: [],
    estimatedTimeline: { estimatedDuration: "Unknown", milestones: [], keyFactors: [] },
    careerPath: { type: "Unknown", description: "No resume data available" }
  };
}
