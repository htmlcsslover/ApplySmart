/**
 * localCareerIntelligence.js — Deterministic career intelligence generator.
 *
 * When Groq is unavailable, this module generates career intelligence from
 * structured resume data using keyword/pattern matching against known
 * resume archetypes.
 *
 * RULES:
 * - Must NEVER hallucinate data not present in the resume.
 * - Evidence must be directly traceable to resume text.
 * - All suggestions must be plausible given detected skills.
 */

// ─── Archetype definitions ────────────────────────────────────────────────────

const ARCHETYPES = [
  {
    id: "customer_support",
    keywords: ["customer service", "support", "help desk", "zendesk", "freshdesk", "ticket", "sla", "csat", "retention", "call center", "service desk", "crm", "escalation"],
    title: "Customer Support / Service Professional",
    roles: [
      { title: "Customer Success Manager", match: "Good" },
      { title: "Support Team Lead", match: "Good" },
      { title: "Technical Support Specialist", match: "Strong" },
      { title: "Client Relations Manager", match: "Potential" },
    ],
    jobs: [
      { title: "Customer Support Representative", family: "Customer Service", level: "Mid" },
      { title: "Help Desk Analyst", family: "IT Support", level: "Mid" },
      { title: "Customer Success Associate", family: "Client Success", level: "Mid" },
    ],
    upskill: ["CRM Administration", "Data Analysis for Support Metrics", "ITIL Foundation", "Technical Writing"],
    strengthPatterns: ["ticket resolution", "customer satisfaction", "retention", "sla", "first response"],
    gapPatterns: ["sql", "data analysis", "automation", "project management"],
  },
  {
    id: "accounting",
    keywords: ["gaap", "general ledger", "accounts payable", "accounts receivable", "bookkeeping", "audit", "tax", "quickbooks", "netsuite", "reconciliation", "financial reporting", "payroll", "erp"],
    title: "Finance & Accounting Professional",
    roles: [
      { title: "Staff Accountant", match: "Strong" },
      { title: "Financial Analyst", match: "Good" },
      { title: "Accounting Manager", match: "Good" },
      { title: "Controller", match: "Potential" },
    ],
    jobs: [
      { title: "Staff Accountant", family: "Accounting", level: "Mid" },
      { title: "Accounts Payable Specialist", family: "Accounting", level: "Entry-Mid" },
      { title: "Financial Analyst", family: "Finance", level: "Mid" },
    ],
    upskill: ["Advanced Excel / VBA", "SQL for Financial Data", "CPA Exam Preparation", "ERP Administration"],
    strengthPatterns: ["gaap", "reconciliation", "financial statements", "audit", "month-end"],
    gapPatterns: ["data visualization", "automation", "python", "sql"],
  },
  {
    id: "executive",
    keywords: ["director", "vp", "vice president", "chief", "executive", "c-suite", "p&l", "revenue", "strategic planning", "board", "market expansion"],
    title: "Executive / Senior Leadership",
    roles: [
      { title: "Vice President of Operations", match: "Strong" },
      { title: "Chief Operating Officer", match: "Potential" },
      { title: "Director of Strategy", match: "Good" },
      { title: "General Manager", match: "Good" },
    ],
    jobs: [
      { title: "Director of Operations", family: "Executive", level: "Senior" },
      { title: "VP of Business Development", family: "Executive", level: "Senior" },
      { title: "Program Director", family: "Management", level: "Senior" },
    ],
    upskill: ["Executive Communication", "Digital Transformation Leadership", "Data-Driven Decision Making", "ESG Strategy"],
    strengthPatterns: ["revenue", "growth", "team", "strategy", "stakeholder", "p&l"],
    gapPatterns: ["technical skills", "data analytics", "agile", "digital marketing"],
  },
  {
    id: "cloud_security",
    keywords: ["aws", "azure", "gcp", "cloud", "cybersecurity", "security", "penetration testing", "siem", "splunk", "terraform", "kubernetes", "docker", "devops", "ci/cd"],
    title: "Cloud & Security Engineer",
    roles: [
      { title: "Cloud Security Engineer", match: "Strong" },
      { title: "DevOps Engineer", match: "Good" },
      { title: "Site Reliability Engineer", match: "Good" },
      { title: "Security Analyst", match: "Strong" },
    ],
    jobs: [
      { title: "Cloud Engineer", family: "Cloud Infrastructure", level: "Mid-Senior" },
      { title: "DevSecOps Engineer", family: "Security Engineering", level: "Mid-Senior" },
      { title: "Infrastructure Engineer", family: "Platform Engineering", level: "Mid" },
    ],
    upskill: ["Kubernetes CKA", "AWS Solutions Architect", "CompTIA Security+", "HashiCorp Terraform"],
    strengthPatterns: ["aws", "azure", "docker", "kubernetes", "security", "infrastructure"],
    gapPatterns: ["compliance frameworks", "incident response", "threat modeling", "soft skills"],
  },
  {
    id: "uiux",
    keywords: ["figma", "sketch", "adobe xd", "ui design", "ux", "user experience", "user interface", "wireframing", "prototyping", "user research", "design system"],
    title: "UI/UX Designer",
    roles: [
      { title: "Senior UX Designer", match: "Strong" },
      { title: "Product Designer", match: "Good" },
      { title: "UX Researcher", match: "Good" },
      { title: "Design Lead", match: "Potential" },
    ],
    jobs: [
      { title: "UX Designer", family: "Design", level: "Mid" },
      { title: "Product Designer", family: "Design", level: "Mid-Senior" },
      { title: "UI/UX Developer", family: "Design Engineering", level: "Mid" },
    ],
    upskill: ["Design Systems at Scale", "Motion Design", "Accessibility (WCAG)", "Data-Informed Design"],
    strengthPatterns: ["figma", "prototyping", "user research", "wireframe", "usability"],
    gapPatterns: ["front-end development", "data analysis", "business metrics", "a/b testing"],
  },
  {
    id: "software_engineer",
    keywords: ["javascript", "typescript", "react", "angular", "vue", "node", "python", "java", "c#", "software engineer", "developer", "full stack", "backend", "frontend", "api"],
    title: "Software Engineer / Developer",
    roles: [
      { title: "Senior Software Engineer", match: "Strong" },
      { title: "Full Stack Developer", match: "Good" },
      { title: "Tech Lead", match: "Potential" },
      { title: "Solutions Architect", match: "Potential" },
    ],
    jobs: [
      { title: "Software Engineer", family: "Engineering", level: "Mid-Senior" },
      { title: "Full Stack Developer", family: "Engineering", level: "Mid" },
      { title: "Backend Engineer", family: "Engineering", level: "Mid-Senior" },
    ],
    upskill: ["System Design", "Cloud Architecture (AWS/GCP)", "Machine Learning Fundamentals", "Technical Leadership"],
    strengthPatterns: ["api", "database", "code", "architecture", "testing", "deployment"],
    gapPatterns: ["cloud certification", "system design", "leadership", "open source contributions"],
  },
  {
    id: "student_business",
    keywords: ["bachelor", "master", "university", "college", "intern", "internship", "coursework", "gpa", "project management", "business administration"],
    title: "Recent Graduate / Business Professional",
    roles: [
      { title: "Business Analyst", match: "Good" },
      { title: "Junior Project Coordinator", match: "Strong" },
      { title: "Operations Associate", match: "Good" },
      { title: "Management Trainee", match: "Strong" },
    ],
    jobs: [
      { title: "Business Analyst", family: "Business", level: "Entry" },
      { title: "Project Coordinator", family: "Operations", level: "Entry" },
      { title: "Administrative Coordinator", family: "Operations", level: "Entry" },
    ],
    upskill: ["Excel & Data Analysis", "SQL Fundamentals", "Agile/Scrum Basics", "Business Communication"],
    strengthPatterns: ["project", "team", "leadership", "communication", "organization"],
    gapPatterns: ["professional experience", "technical skills", "industry certifications", "domain expertise"],
  },
];

// ─── Main generator ───────────────────────────────────────────────────────────

/**
 * Generates career intelligence from parsed resume data.
 * Uses keyword matching against archetypes to produce structured output.
 *
 * @param {object} parsedData - Output from resumeParser.parseResumeText()
 * @returns {object} Career intelligence object
 */
export function generateLocalCareerIntelligence(parsedData) {
  if (!parsedData) return buildEmptyIntel();

  const blob = buildSearchableBlob(parsedData);
  const archetype = detectArchetype(blob);

  const strengths = detectStrengths(blob, archetype);
  const gaps = detectGaps(blob, archetype, parsedData);
  const skills = collectSkills(parsedData);

  return {
    inferredTitle: archetype.title,
    skills,
    strengths,
    gaps,
    upskillRecommendations: buildUpskillRecommendations(archetype, gaps),
    suggestedRoles: buildSuggestedRoles(archetype),
    suggestedJobs: buildSuggestedJobs(archetype),
    resumeFeedback: buildResumeFeedback(parsedData, blob, archetype),
    careerRoadmap: buildCareerRoadmap(archetype, parsedData),
  };
}

// ─── Internal helpers ─────────────────────────────────────────────────────────

function buildSearchableBlob(parsedData) {
  const parts = [
    parsedData.cleanText || "",
    parsedData.profile || "",
    ...(parsedData.skills || []),
    ...(parsedData.softSkills || []),
    ...(parsedData.education || []).map((e) => typeof e === "string" ? e : e.institution || ""),
    ...(parsedData.certifications || []).map((c) => typeof c === "string" ? c : c.name || ""),
    ...(parsedData.experiences || []).map((e) => [e.jobTitle, e.title, e.company, e.description, ...(e.achievements || []), ...(e.technologies || [])].filter(Boolean).join(" ")),
  ];
  return parts.join(" ").toLowerCase();
}

function detectArchetype(blob) {
  let bestMatch = ARCHETYPES[ARCHETYPES.length - 1]; // default: student/business
  let bestScore = 0;

  for (const arch of ARCHETYPES) {
    let score = 0;
    for (const kw of arch.keywords) {
      if (blob.includes(kw)) score++;
    }
    if (score > bestScore) {
      bestScore = score;
      bestMatch = arch;
    }
  }

  return bestMatch;
}

function detectStrengths(blob, archetype) {
  return archetype.strengthPatterns
    .filter((p) => blob.includes(p))
    .map((signal) => ({
      signal: signal.charAt(0).toUpperCase() + signal.slice(1),
      evidence: `Detected in resume content`,
      category: archetype.id,
    }));
}

function detectGaps(blob, archetype, parsedData) {
  const gaps = archetype.gapPatterns
    .filter((p) => !blob.includes(p))
    .map((signal) => ({
      signal: signal.charAt(0).toUpperCase() + signal.slice(1),
      impact: `Not detected in resume — may limit candidacy for advanced roles`,
      category: archetype.id,
    }));

  // Add structural gaps
  if (!parsedData.profile || parsedData.profile.length < 30) {
    gaps.push({ signal: "Professional summary is missing or too short", impact: "Recruiters expect a clear summary section", category: "structure" });
  }

  if ((parsedData.certifications || []).length === 0) {
    gaps.push({ signal: "No certifications listed", impact: "Certifications strengthen credibility for many roles", category: "structure" });
  }

  return gaps;
}

function collectSkills(parsedData) {
  return [
    ...(parsedData.skills || []),
    ...(parsedData.softSkills || []),
  ].filter((s) => s && typeof s === "string" && s.length > 1);
}

function buildUpskillRecommendations(archetype, gaps) {
  const gapLabels = new Set(gaps.map((g) => g.signal.toLowerCase()));
  return archetype.upskill.map((skill) => ({
    skill,
    reason: gapLabels.has(skill.toLowerCase())
      ? "Addresses a detected gap in your resume"
      : "Strengthens competitiveness for target roles",
    priority: gapLabels.has(skill.toLowerCase()) ? "High" : "Medium",
    relatedTargetRoles: archetype.roles.slice(0, 2).map((r) => r.title),
    learningCategory: archetype.title,
  }));
}

function buildSuggestedRoles(archetype) {
  return archetype.roles.map((r) => ({
    title: r.title,
    whyItMatches: `Aligns with your ${archetype.title} profile`,
    requiredSkills: archetype.keywords.slice(0, 4),
    missingSkills: archetype.gapPatterns.slice(0, 2),
    matchLevel: r.match,
  }));
}

function buildSuggestedJobs(archetype) {
  return archetype.jobs.map((j) => ({
    jobTitle: j.title,
    jobFamily: j.family,
    seniorityLevel: j.level,
    whyItMatches: `Matches your ${archetype.title} background`,
    skillsUsed: archetype.keywords.slice(0, 4),
    missingSkills: archetype.gapPatterns.slice(0, 2),
    matchLevel: "Good",
  }));
}

function buildResumeFeedback(parsedData, blob, archetype) {
  const feedback = [];

  const expCount = (parsedData.experiences || []).length;
  const hasMetrics = /\d+%|\$\d|revenue|growth|reduced|increased/i.test(blob);
  const hasSummary = (parsedData.profile || "").length > 30;

  if (!hasSummary) {
    feedback.push({ category: "Structure", feedback: "Add a professional summary — 2-3 sentences highlighting your core strengths and career focus.", priority: "High" });
  }

  if (expCount > 0 && !hasMetrics) {
    feedback.push({ category: "Impact", feedback: "Quantify achievements with numbers, percentages, or dollar amounts to demonstrate measurable impact.", priority: "High" });
  }

  if (expCount === 0) {
    feedback.push({ category: "Content", feedback: "No work experience detected. Add relevant internships, projects, or volunteer work.", priority: "High" });
  }

  if ((parsedData.certifications || []).length === 0 && archetype.id !== "student_business") {
    feedback.push({ category: "Credentials", feedback: "Consider adding relevant certifications to strengthen your application.", priority: "Medium" });
  }

  if ((parsedData.skills || []).length < 5) {
    feedback.push({ category: "Skills", feedback: "Expand your skills section — list specific tools, technologies, and methodologies you use.", priority: "Medium" });
  }

  // Always add at least one positive note
  if (expCount > 2) {
    feedback.push({ category: "Strength", feedback: `Strong experience section with ${expCount} roles demonstrating career progression.`, priority: "Low" });
  }

  return feedback;
}

function buildCareerRoadmap(archetype, parsedData) {
  const expCount = (parsedData?.experiences || []).length;
  const blob = (parsedData?.cleanText || "").toLowerCase();

  let currentLevel = "Entry-Level";
  if (/senior|lead|principal/i.test(blob)) currentLevel = "Senior";
  else if (/manager|director/i.test(blob)) currentLevel = "Management";
  else if (expCount >= 3) currentLevel = "Mid-Level";

  const levelProgression = {
    "Entry-Level": { next: "Mid-Level", target: "Senior" },
    "Mid-Level": { next: "Senior", target: "Management" },
    "Senior": { next: "Management", target: "Executive" },
    "Management": { next: "Senior Management", target: "Executive" },
    "Executive": { next: "C-Suite", target: "Board Advisory" },
  };

  const prog = levelProgression[currentLevel] || { next: "Senior", target: "Management" };

  return {
    currentLevel,
    nextLevel: prog.next,
    targetLevel: prog.target,
    stepsToNextLevel: [
      `Build expertise in ${archetype.upskill[0] || "core domain skills"}`,
      "Demonstrate leadership in cross-functional projects",
      "Obtain relevant certifications",
    ],
    stepsToTargetLevel: [
      `Master ${archetype.upskill.slice(0, 2).join(" and ")}`,
      "Lead team or department initiatives",
      "Build executive presence and strategic communication skills",
      "Develop a professional network in your industry",
    ],
    timelineEstimate: currentLevel === "Entry-Level" ? "2-4 years" : "1-3 years",
    keySkillsToDevelop: archetype.upskill.slice(0, 4),
  };
}

function buildEmptyIntel() {
  return {
    inferredTitle: "",
    skills: [],
    strengths: [],
    gaps: [],
    upskillRecommendations: [],
    suggestedRoles: [],
    suggestedJobs: [],
    resumeFeedback: [],
    careerRoadmap: {},
  };
}
