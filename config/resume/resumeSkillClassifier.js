/**
 * Smart skill classification for ApplySmart — semantic buckets without an LLM.
 * Each skill is assigned to exactly one best-matching category after deduplication.
 */

import { normalizeText } from "../ml/textProcessor.js";
import { getSkillCategoryOverride } from "./parserCorrections.js";

/** @typedef {"technical"|"soft"|"businessOps"|"customerSupport"|"projectManagement"|"designUx"} SkillCategory */

const VALID_OVERRIDE = new Set(["technical", "soft", "businessOps", "customerSupport", "projectManagement", "designUx"]);

const TECH = [
  "excel", "sql", "python", "tableau", "power bi", "javascript", "typescript", "react", "angular", "vue",
  "node", "java", "c#", "ruby", "php", "go", "rust", "swift", "kotlin", "scala", "r studio", "r ",
  "data analysis", "data analytics", "analytics", "visualization", "aws", "azure", "gcp", "google cloud",
  "git", "github", "docker", "kubernetes", "jenkins", "terraform", "ansible", "linux", "unix",
  "html", "css", "sass", "webpack", "mongodb", "postgresql", "mysql", "redis", "elasticsearch",
  "spark", "hadoop", "snowflake", "databricks", "etl", "api", "rest", "graphql", "machine learning",
  "deep learning", "nlp", "tensorflow", "pytorch", "pandas", "numpy", "matlab", "sap", "salesforce",
  "jira", "confluence", "slack", "notion", "vba", "macros", "looker", "qlik", "powerpoint", "word",
  "sharepoint", "office 365", "microsoft office", "c++", "shell", "bash", "powershell",
  "networking", "cybersecurity", "penetration testing", "siem", "splunk", "tableau prep", "csharp",
];

const SOFT = [
  "leadership", "communication", "conflict resolution", "team collaboration", "collaboration",
  "time management", "problem solving", "negotiation", "emotional intelligence", "empathy",
  "adaptability", "creativity", "critical thinking", "presentation", "public speaking",
  "mentoring", "coaching", "influence", "interpersonal", "active listening", "delegation",
  "decision making", "strategic thinking", "cultural awareness", "resilience", "patience",
];

const BUSINESS = [
  "kpi", "kpi management", "account management", "operational strategy", "business development",
  "process improvement", "financial planning", "budget", "forecasting", "p&l", "revenue",
  "go to market", "vendor management", "supply chain", "procurement", "operations management",
  "business analysis", "strategy", "strategic planning", "growth", "sales operations",
  "gaap", "general ledger", "bookkeeping", "payroll", "audit", "tax", "reconciliation", "finance",
  "financial reporting", "treasury", "accounting", "quickbooks", "netsuite", "erp",
];

const SUPPORT = [
  "email support", "call handling", "ticket resolution", "customer retention", "crm",
  "customer service", "help desk", "technical support", "chat support", "zendesk",
  "freshdesk", "service desk", "sla", "escalation", "customer satisfaction", "csat",
];

const PM = [
  "agile", "scrum", "kanban", "stakeholder", "risk management", "documentation", "scheduling",
  "project planning", "waterfall", "sprint", "backlog", "roadmap", "program management",
  "portfolio management", "pmbok", "ms project", "smartsheet", "work breakdown",
];

const DESIGN = [
  "figma", "sketch", "adobe xd", "ui design", "ux", "user experience", "user interface",
  "wireframing", "prototyping", "user research", "usability", "photoshop", "illustrator",
  "invision", "framer", "design systems",
];

/** @param {string} s */
function collapseSkillKey(s) {
  let t = normalizeText(String(s || ""));
  t = t.replace(/\b(analytics|analytic)\b/g, "analysis");
  t = t.replace(/\btechnologies\b/g, "technology");
  t = t.replace(/\bprograms\b/g, "program");
  t = t.replace(/\bmicrosoft\b/g, "ms");
  t = t.replace(/[^a-z0-9+#\s]/g, " ");
  t = t.replace(/\s+/g, " ").trim();
  return t;
}

/**
 * Returns a canonical display form for near-duplicate skills (e.g. Data Analysis / data analytics).
 * @param {string} skill
 */
function canonicalSkillLabel(skill) {
  const raw = String(skill || "").trim();
  if (!raw) return "";
  const key = collapseSkillKey(raw);
  if (key.includes("data") && key.includes("analysis")) return "Data Analysis";
  if (key === "ms excel" || key === "excel") return "Excel";
  if (key.includes("power bi")) return "Power BI";
  if (key.includes("machine learning")) return "Machine Learning";
  return raw.replace(/\s+/g, " ").trim();
}

/**
 * @param {string} skill
 * @returns {SkillCategory}
 */
export function detectSkillCategory(skill) {
  const { category } = classifySkill(skill);
  return category;
}

/**
 * @param {string} skill
 * @returns {{ category: SkillCategory, confidence: number }}
 */
export function classifySkill(skill) {
  const label = String(skill || "").trim();
  if (!label) return { category: "technical", confidence: 0 };

  const key = collapseSkillKey(label);
  const words = new Set(key.split(" ").filter(Boolean));

  const score = (list, weight = 1) =>
    list.reduce((acc, term) => (key.includes(term) || words.has(term) ? acc + weight : acc), 0);

  // Hard rule: spreadsheet / data tools never soft
  if (/\bexcel\b|sql|python|tableau|power\s*bi|javascript|react|aws|git\b/i.test(label)) {
    return { category: "technical", confidence: 0.95 };
  }

  const sSoft = score(SOFT, 1.2);
  const sTech = score(TECH, 1) + (/\b(api|sdk|ci\/cd|devops)\b/i.test(label) ? 2 : 0);
  const sBus = score(BUSINESS, 1.1);
  const sSup = score(SUPPORT, 1.2);
  const sPm = score(PM, 1.15);
  const sDes = score(DESIGN, 1.2);

  const entries = [
    ["technical", sTech],
    ["soft", sSoft],
    ["businessOps", sBus],
    ["customerSupport", sSup],
    ["projectManagement", sPm],
    ["designUx", sDes],
  ];

  const max = Math.max(...entries.map(([, v]) => v), 0);
  if (max === 0) {
    if (key.length <= 22 && /^[a-z][a-z0-9+#.\s-]+$/i.test(label) && !key.includes(" ")) {
      return { category: "technical", confidence: 0.45 };
    }
    if (/\b(manager|director|leadership|stakeholder)\b/i.test(label)) {
      return { category: "soft", confidence: 0.4 };
    }
    return { category: "technical", confidence: 0.35 };
  }

  const best = entries.filter(([, v]) => v === max).map(([c]) => c);
  const category = /** @type {SkillCategory} */ (best[0]);
  const confidence = Math.min(0.99, 0.5 + max * 0.08);
  return { category, confidence };
}

/**
 * Merges case/semantic duplicates (e.g. "Data Analysis" vs "data analytics").
 * @param {string[]} skills
 * @returns {string[]}
 */
export function dedupeSkillsBySemanticMeaning(skills) {
  const map = new Map();
  for (const s of skills || []) {
    const label = String(s || "").trim();
    if (!label || label === "0") continue;
    const canon = canonicalSkillLabel(label);
    const k = collapseSkillKey(canon);
    if (!k) continue;
    const prev = map.get(k);
    if (!prev || canon.length < prev.length) map.set(k, canon);
    else if (canon.length === prev.length && /^[A-Z]/.test(canon) && !/^[A-Z]/.test(prev)) {
      map.set(k, canon);
    }
  }
  return [...map.values()];
}

/**
 * @param {string[]} allSkills
 * @returns {{ flat: string[], byCategory: Record<string, string[]>, skillMeta: { skill: string, category: string, confidence: number }[] }}
 */
export function buildCategorizedSkillBuckets(allSkills) {
  const deduped = dedupeSkillsBySemanticMeaning(allSkills);
  /** @type {Record<string, string[]>} */
  const byCategory = {
    technical: [],
    soft: [],
    businessOps: [],
    customerSupport: [],
    projectManagement: [],
    designUx: [],
  };

  /** @type {{ skill: string, category: string, confidence: number }[]} */
  const skillMeta = [];

  for (const skill of deduped) {
    const override = getSkillCategoryOverride(skill);
    const { category: inferredCat, confidence } = classifySkill(skill);
    const category = override && VALID_OVERRIDE.has(override) ? override : inferredCat;
    if (!byCategory[category]) byCategory[category] = [];
    byCategory[category].push(skill);
    skillMeta.push({
      skill,
      category,
      confidence: override ? 0.99 : confidence,
    });
  }

  for (const k of Object.keys(byCategory)) {
    byCategory[k].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base" }));
  }

  const flat = deduped.sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base" }));
  return { flat, byCategory, skillMeta };
}
