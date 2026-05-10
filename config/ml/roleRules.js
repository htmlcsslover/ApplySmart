/**
 * Role rules for contextual target-role fit analysis.
 *
 * Each entry defines:
 *   title            — canonical display name
 *   category         — grouping label
 *   relatedKeywords  — phrases used to recognise this role in free-text input
 *   requiredSkills   — contextual skills expected for the role (used for gap analysis)
 *   niceToHaveSkills — bonus skills that strengthen the fit
 *   description      — one-line summary shown in suggested-roles cards
 *
 * IMPORTANT: requiredSkills must be CONTEXTUAL PHRASES, not individual words
 * from the role title.  "Project Manager" → gaps come from requiredSkills,
 * never from splitting "project" and "manager" as separate tokens.
 */
export const roleRules = [
  // ── Web / Frontend ──────────────────────────────────────────────────────────
  {
    title: "Frontend Developer",
    category: "frontend",
    relatedKeywords: [
      "frontend developer",
      "front end developer",
      "frontend engineer",
      "front-end developer",
      "ui developer",
      "web developer",
    ],
    requiredSkills: [
      "html",
      "css",
      "javascript",
      "responsive design",
    ],
    niceToHaveSkills: [
      "tailwind",
      "react",
      "accessibility",
      "git",
      "typescript",
    ],
    description:
      "Builds user-facing web interfaces and responsive browser experiences.",
  },
  {
    title: "Backend Developer",
    category: "backend",
    relatedKeywords: [
      "backend developer",
      "back end developer",
      "backend engineer",
      "server-side developer",
      "api developer",
    ],
    requiredSkills: ["node", "express", "api design", "sql", "rest"],
    niceToHaveSkills: [
      "postgres",
      "mysql",
      "mongodb",
      "docker",
      "authentication",
    ],
    description:
      "Builds server-side application logic, APIs, and data workflows.",
  },
  {
    title: "Full Stack Developer",
    category: "fullstack",
    relatedKeywords: [
      "full stack developer",
      "fullstack developer",
      "full-stack developer",
      "full stack engineer",
    ],
    requiredSkills: ["html", "css", "javascript", "node", "api design"],
    niceToHaveSkills: ["react", "express", "sql", "mongodb", "git"],
    description:
      "Works across frontend interfaces and backend application features.",
  },
  {
    title: "Web Developer",
    category: "frontend",
    relatedKeywords: ["web developer", "website developer", "web engineer"],
    requiredSkills: ["html", "css", "javascript"],
    niceToHaveSkills: ["bootstrap", "tailwind", "git", "accessibility"],
    description:
      "Creates and maintains websites with browser-based technologies.",
  },
  {
    title: "React Developer",
    category: "frontend",
    relatedKeywords: [
      "react developer",
      "react engineer",
      "reactjs developer",
      "react.js developer",
    ],
    requiredSkills: ["javascript", "react", "html", "css"],
    niceToHaveSkills: ["tailwind", "api", "git", "vite", "typescript"],
    description:
      "Builds component-based frontend applications with React.",
  },
  {
    title: "UI Developer",
    category: "design",
    relatedKeywords: [
      "ui developer",
      "ui engineer",
      "interface developer",
      "front-end ui developer",
    ],
    requiredSkills: ["html", "css", "javascript", "ui design"],
    niceToHaveSkills: [
      "figma",
      "tailwind",
      "responsive design",
      "accessibility",
    ],
    description:
      "Turns visual designs into polished, accessible interfaces.",
  },
  // ── Design ──────────────────────────────────────────────────────────────────
  {
    title: "UX Designer",
    category: "design",
    relatedKeywords: [
      "ux designer",
      "user experience designer",
      "ux researcher",
      "product designer",
    ],
    requiredSkills: [
      "user research",
      "wireframing",
      "prototyping",
      "figma",
      "usability testing",
    ],
    niceToHaveSkills: ["ui design", "accessibility", "design systems"],
    description:
      "Designs user flows, wireframes, prototypes, and product experiences.",
  },
  // ── Data ────────────────────────────────────────────────────────────────────
  {
    title: "Data Analyst",
    category: "data",
    relatedKeywords: [
      "data analyst",
      "business analyst",
      "analytics engineer",
      "data specialist",
    ],
    requiredSkills: [
      "data analysis",
      "sql",
      "excel",
      "data visualisation",
      "reporting",
    ],
    niceToHaveSkills: [
      "python",
      "pandas",
      "tableau",
      "power bi",
      "machine learning",
    ],
    description:
      "Analyses data, finds insights, and communicates recommendations.",
  },
  {
    title: "Data Scientist",
    category: "data",
    relatedKeywords: [
      "data scientist",
      "ml engineer",
      "machine learning engineer",
      "ai engineer",
    ],
    requiredSkills: [
      "python",
      "machine learning",
      "statistics",
      "data analysis",
      "model training",
    ],
    niceToHaveSkills: [
      "tensorflow",
      "pytorch",
      "sql",
      "data visualisation",
      "deep learning",
    ],
    description:
      "Builds predictive models and extracts insights from large datasets.",
  },
  // ── Software Engineering ─────────────────────────────────────────────────────
  {
    title: "Junior Software Developer",
    category: "software",
    relatedKeywords: [
      "junior developer",
      "junior software developer",
      "junior engineer",
      "entry level developer",
      "graduate developer",
    ],
    requiredSkills: ["javascript", "git", "github", "problem solving"],
    niceToHaveSkills: ["html", "css", "python", "unit testing"],
    description:
      "Contributes to software projects while building engineering fundamentals.",
  },
  {
    title: "Software Engineer",
    category: "software",
    relatedKeywords: [
      "software engineer",
      "software developer",
      "application developer",
      "application engineer",
    ],
    requiredSkills: [
      "programming",
      "data structures",
      "algorithms",
      "version control",
      "testing",
    ],
    niceToHaveSkills: [
      "system design",
      "ci/cd",
      "docker",
      "cloud services",
      "agile",
    ],
    description:
      "Designs, builds, and maintains software systems and applications.",
  },
  {
    title: "API Developer",
    category: "backend",
    relatedKeywords: [
      "api developer",
      "api engineer",
      "integration developer",
      "rest api developer",
    ],
    requiredSkills: ["api design", "rest", "node", "authentication", "json"],
    niceToHaveSkills: ["express", "graphql", "sql", "docker", "swagger"],
    description:
      "Designs, builds, and maintains API endpoints and integrations.",
  },
  // ── Product / Project Management ─────────────────────────────────────────────
  {
    title: "Product Manager",
    category: "product",
    relatedKeywords: [
      "product manager",
      "product owner",
      "pm",
      "product lead",
      "digital product manager",
    ],
    requiredSkills: [
      "product strategy",
      "roadmap planning",
      "stakeholder management",
      "user research",
      "agile",
      "prioritisation",
    ],
    niceToHaveSkills: [
      "data analysis",
      "a/b testing",
      "jira",
      "okrs",
      "go-to-market",
    ],
    description:
      "Defines product vision, prioritises features, and aligns teams around user needs.",
  },
  {
    title: "Project Manager",
    category: "management",
    relatedKeywords: [
      "project manager",
      "project management",
      "programme manager",
      "delivery manager",
      "scrum master",
    ],
    requiredSkills: [
      "project planning",
      "stakeholder communication",
      "roadmap management",
      "risk management",
      "agile delivery",
      "team coordination",
      "documentation",
    ],
    niceToHaveSkills: [
      "jira",
      "confluence",
      "budget management",
      "resource planning",
      "pmp certification",
    ],
    description:
      "Plans, coordinates, and delivers projects on time and within scope.",
  },
  // ── DevOps / Cloud ───────────────────────────────────────────────────────────
  {
    title: "DevOps Engineer",
    category: "devops",
    relatedKeywords: [
      "devops engineer",
      "site reliability engineer",
      "sre",
      "platform engineer",
      "infrastructure engineer",
    ],
    requiredSkills: [
      "ci/cd",
      "docker",
      "kubernetes",
      "linux",
      "infrastructure as code",
    ],
    niceToHaveSkills: [
      "aws",
      "azure",
      "terraform",
      "monitoring",
      "bash scripting",
    ],
    description:
      "Automates deployments, manages infrastructure, and improves system reliability.",
  },
  // ── QA ───────────────────────────────────────────────────────────────────────
  {
    title: "QA Engineer",
    category: "qa",
    relatedKeywords: [
      "qa engineer",
      "quality assurance engineer",
      "test engineer",
      "software tester",
      "automation engineer",
    ],
    requiredSkills: [
      "test planning",
      "manual testing",
      "bug reporting",
      "test cases",
      "regression testing",
    ],
    niceToHaveSkills: [
      "selenium",
      "cypress",
      "api testing",
      "performance testing",
      "ci/cd",
    ],
    description:
      "Ensures software quality through systematic testing and defect tracking.",
  },
];

/**
 * Finds the best matching role rule for a given target role string.
 * Matches against relatedKeywords first, then falls back to title comparison.
 * @param {string} targetRole - Free-text role input from the user
 * @returns {object|null} Matching role rule or null
 */
export function findRoleRule(targetRole) {
  if (!targetRole) return null;

  const normalised = String(targetRole).toLowerCase().trim();

  // 1. Exact keyword match
  const exactMatch = roleRules.find((rule) =>
    rule.relatedKeywords.some((kw) => kw === normalised),
  );
  if (exactMatch) return exactMatch;

  // 2. Keyword contains match (e.g. "senior project manager" → "project manager")
  const containsMatch = roleRules.find((rule) =>
    rule.relatedKeywords.some(
      (kw) => normalised.includes(kw) || kw.includes(normalised),
    ),
  );
  if (containsMatch) return containsMatch;

  // 3. Title similarity
  const titleMatch = roleRules.find(
    (rule) =>
      rule.title.toLowerCase() === normalised ||
      normalised.includes(rule.title.toLowerCase()),
  );
  return titleMatch || null;
}
