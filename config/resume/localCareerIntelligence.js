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
    gapPatterns: ["crm platform depth", "ticketing tools", "reporting metrics", "leadership examples"],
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
      signal: titleCase(signal),
      evidence: `Detected in resume content`,
      category: archetype.id,
    }));
}

function detectGaps(blob, archetype, parsedData) {
  const gaps = archetype.gapPatterns
    .filter((p) => !hasGapSignal(blob, p))
    .map((signal) => ({
      signal: titleCase(signal),
      impact: gapImpact(signal, archetype),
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
  const blob = buildSearchableBlob(parsedData);
  return dedupe([
    ...(parsedData.skills || []),
    ...(parsedData.softSkills || []),
    ...inferArchetypeSkills(blob),
  ].filter((s) => s && typeof s === "string" && s.length > 1));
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
    whyItMatches: roleReason(archetype, r.title),
    requiredSkills: roleSkills(archetype, r.title),
    missingSkills: roleMissingSkills(archetype, r.title),
    matchLevel: r.match,
  }));
}

function buildSuggestedJobs(archetype) {
  return archetype.jobs.map((j, index) => ({
    jobTitle: j.title,
    jobFamily: j.family,
    seniorityLevel: j.level,
    whyItMatches: jobReason(archetype, j.title),
    skillsUsed: jobSkills(archetype, j.title),
    missingSkills: jobMissingSkills(archetype, j.title),
    matchLevel: index === 0 ? "Strong" : index === 1 ? "Good" : "Potential",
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
    if (hasWorkSignals(blob, archetype)) {
      feedback.push({ category: "Structure", feedback: "Work history section could be structured more clearly. Add role titles, companies, dates, and 2-4 outcome bullets for each role.", priority: "High" });
    } else {
      feedback.push({ category: "Content", feedback: "Add relevant internships, projects, volunteer work, or work history if applicable.", priority: "High" });
    }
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
  const currentLevel = determineCareerLevel(archetype, parsedData);

  const levelProgression = {
    "Entry": { next: "Mid", target: "Specialist / Lead" },
    "Entry/Mid": { next: "Specialist / Lead", target: "Manager" },
    "Mid": { next: "Senior Specialist", target: "Manager" },
    "Senior": { next: "Lead / Manager", target: archetype.id === "executive" ? "Executive" : "Senior Manager" },
    "Management": { next: "Senior Management", target: archetype.id === "executive" ? "Executive" : "Director" },
    "Executive": { next: "C-Suite", target: "Board Advisory" },
  };

  const prog = levelProgression[currentLevel] || { next: "Mid", target: "Manager" };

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
    timelineEstimate: currentLevel === "Entry" || currentLevel === "Entry/Mid" ? "1-3 years" : "1-2 years",
    keySkillsToDevelop: archetype.upskill.slice(0, 4),
  };
}

export function determineCareerLevel(archetype, parsedData) {
  const expCount = (parsedData?.experiences || []).length;
  const blob = (parsedData?.cleanText || "").toLowerCase();
  if (archetype?.id === "executive" || /\b(chief|c-suite|vp|vice president|executive)\b/.test(blob)) return "Executive";
  if (/\b(director|head of|manager)\b/.test(blob)) return "Management";
  if (/\b(senior|sr\.|principal)\b/.test(blob)) return "Senior";
  if (/\b(lead|supervisor|team lead)\b/.test(blob)) return "Mid";
  if (archetype?.id === "student_business") return "Entry";
  if (archetype?.id === "customer_support") return expCount >= 2 ? "Entry/Mid" : "Entry";
  if (expCount >= 3) return "Mid";
  if (expCount >= 1) return "Entry/Mid";
  return "Entry";
}

function titleCase(value) {
  return String(value || "").replace(/\w\S*/g, (word) => {
    const upper = word.toUpperCase();
    if (["CRM", "KPI", "SLA", "SQL", "QA", "AWS", "UI", "UX"].includes(upper)) return upper;
    return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
  });
}

function hasGapSignal(blob, signal) {
  const checks = {
    "crm platform depth": /\b(salesforce|zendesk|freshdesk|hubspot|crm admin|crm)\b/,
    "ticketing tools": /\b(ticket|zendesk|freshdesk|servicenow|service now|jira service)\b/,
    "reporting metrics": /\b(kpi|metrics|reporting|dashboard|csat|sla)\b/,
    "leadership examples": /\b(lead|mentor|coach|supervisor|trained|managed)\b/,
  };
  return (checks[signal] || new RegExp(`\\b${signal}\\b`, "i")).test(blob);
}

function gapImpact(signal, archetype) {
  if (archetype.id !== "customer_support") {
    return "Add evidence only if it is relevant to your target role.";
  }
  return {
    "crm platform depth": "Naming specific CRM platforms improves support-role matching.",
    "ticketing tools": "Ticketing tools help recruiters see day-one support readiness.",
    "reporting metrics": "Support resumes are stronger when CSAT, SLA, QA, and volume metrics are visible.",
    "leadership examples": "Lead or mentoring examples support progression into specialist or team lead roles.",
  }[signal] || "Add role-specific evidence if it applies.";
}

function inferArchetypeSkills(blob) {
  const rules = [
    ["Customer Support", /\bcustomer (support|service|care)\b/],
    ["Conflict Resolution", /\bconflict|complaint|de-?escalat/],
    ["Verbal De-escalation", /\bverbal de[\s-]?escalat|\bde-?escalat/],
    ["Dual-channel Support", /\bdual[\s-]?channel support|\bmulti[\s-]?channel support/],
    ["Email Support", /\bemail/],
    ["Account Management", /\baccount/],
    ["KPI Management", /\bkpi|metrics/],
    ["QA Compliance", /\bqa|quality|compliance/],
    ["SLA Management", /\bsla|service level/],
    ["Customer Satisfaction", /\bcsat|customer satisfaction/],
    ["Research", /\bresearch|investigat/],
    ["Root Cause Analysis", /\broot cause|troubleshoot/],
    ["Knowledge Base Management", /\bknowledge base|documentation/],
  ];
  return rules.filter(([, pattern]) => pattern.test(blob)).map(([skill]) => skill);
}

function roleReason(archetype, title) {
  if (archetype.id === "customer_support") {
    if (/success/i.test(title)) return "Builds on customer support, account ownership, and satisfaction signals.";
    if (/lead/i.test(title)) return "Fits when escalation handling, QA awareness, and mentoring potential are visible.";
    if (/technical/i.test(title)) return "Uses support process, troubleshooting, and ticket resolution strengths.";
    return "Uses client communication and service recovery experience.";
  }
  return `Aligns with detected ${archetype.title.toLowerCase()} signals.`;
}

function jobReason(archetype, title) {
  if (archetype.id === "customer_support") {
    if (/representative/i.test(title)) return "Direct match for customer communication, issue resolution, and satisfaction work.";
    if (/help desk/i.test(title)) return "Adjacent path for structured ticket handling and troubleshooting.";
    if (/success/i.test(title)) return "Bridge from support into retention, onboarding, and account health.";
  }
  return `Matches detected ${archetype.title.toLowerCase()} experience and skills.`;
}

function roleSkills(archetype, title) {
  if (archetype.id === "customer_support") return ["Customer Support", "Conflict Resolution", "SLA Management", /success/i.test(title) ? "Account Management" : "Ticket Resolution"].filter(Boolean);
  return archetype.keywords.slice(0, 4).map(titleCase);
}

function jobSkills(archetype, title) {
  if (archetype.id === "customer_support") {
    if (/help desk/i.test(title)) return ["Ticket Resolution", "Root Cause Analysis", "SLA Management", "Knowledge Base Management"];
    if (/success/i.test(title)) return ["Account Management", "Customer Satisfaction", "KPI Management", "Email Support"];
    return ["Customer Support", "Conflict Resolution", "Email Support", "Customer Satisfaction"];
  }
  return archetype.keywords.slice(0, 4).map(titleCase);
}

function roleMissingSkills(archetype, title) {
  if (archetype.id === "customer_support") return /lead/i.test(title) ? ["Leadership Examples", "QA Coaching"] : ["CRM Platform Depth", "Reporting Metrics"];
  return archetype.gapPatterns.slice(0, 2).map(titleCase);
}

function jobMissingSkills(archetype, title) {
  if (archetype.id === "customer_support") {
    if (/help desk/i.test(title)) return ["Ticketing Tools", "Troubleshooting Evidence"];
    if (/success/i.test(title)) return ["CRM Platform Depth", "Retention Metrics"];
    return ["SLA Metrics", "QA Compliance"];
  }
  return archetype.gapPatterns.slice(0, 2).map(titleCase);
}

function hasWorkSignals(blob, archetype) {
  return /\b(experience|employment|work history|handled|managed|supported|resolved|processed|coordinated|served)\b/.test(blob) ||
    archetype.strengthPatterns.some((pattern) => blob.includes(pattern));
}

function dedupe(items) {
  const seen = new Set();
  return items.filter((item) => {
    const key = String(item || "").trim().toLowerCase();
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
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
