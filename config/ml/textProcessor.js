export function normalizeText(text) {
  return String(text || "")
    .toLowerCase()
    .replace(/[\uFB01\uFB02]/g, (match) => (match === "\uFB01" ? "fi" : "fl"))
    .replace(/node\.js/g, "node")
    .replace(/react\.js/g, "react")
    .replace(/vue\.js/g, "vue")
    .replace(/restful/g, "rest")
    .replace(/[^\w+#\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function tokenizeText(text) {
  const normalizedText = normalizeText(text);

  if (!normalizedText) return [];

  return normalizedText.split(" ");
}

export function removeDuplicateWords(words) {
  return [...new Set((words || []).filter(Boolean))];
}

export function dedupeStrings(values) {
  const seen = new Set();

  return (values || [])
    .map((value) => String(value || "").trim())
    .filter(Boolean)
    .filter((value) => {
      const key = normalizeText(value);

      if (seen.has(key)) return false;

      seen.add(key);
      return true;
    });
}

export function dedupeObjects(values, getKey) {
  const seen = new Set();

  return (values || []).filter(Boolean).filter((value) => {
    const key = normalizeText(getKey(value));

    if (!key || seen.has(key)) return false;

    seen.add(key);
    return true;
  });
}

/**
 * Removes duplicates from an array of values.
 * Uses normalized text comparison for case-insensitive deduplication.
 * @param {array} items - Array of items to dedupe
 * @returns {array} Deduplicated array
 */
export function dedupeArray(items) {
  return dedupeStrings(items);
}

/**
 * Removes duplicates from an array of objects by key field.
 * @param {array} items - Array of objects
 * @param {string} key - Object key to use for deduplication
 * @returns {array} Deduplicated array of objects
 */
export function dedupeObjectsByKey(items, key) {
  return dedupeObjects(items, (obj) => obj[key]);
}

/**
 * Recursively removes empty strings and arrays from an object.
 * @param {object} data - Object to compact
 * @returns {object} Compacted object
 */
export function compactObjectValues(data) {
  if (!data || typeof data !== "object") return data;

  if (Array.isArray(data)) {
    return data
      .filter((item) => {
        if (typeof item === "string") {
          return String(item).trim().length > 0;
        }
        if (Array.isArray(item)) {
          return item.length > 0;
        }
        return item != null;
      })
      .map((item) => compactObjectValues(item));
  }

  const result = {};
  for (const [k, v] of Object.entries(data)) {
    if (typeof v === "string") {
      if (String(v).trim().length > 0) {
        result[k] = v;
      }
    } else if (Array.isArray(v)) {
      const compacted = compactObjectValues(v);
      if (compacted.length > 0) {
        result[k] = compacted;
      }
    } else if (v != null && typeof v === "object") {
      const compacted = compactObjectValues(v);
      if (Object.keys(compacted).length > 0) {
        result[k] = compacted;
      }
    } else if (v != null) {
      result[k] = v;
    }
  }
  return result;
}

/**
 * Normalizes a structured resume object.
 * Removes empty values and dedupes skill arrays.
 * @param {object} resumeData - Structured resume object
 * @returns {object} Normalized resume object
 */
export function normalizeStructuredResume(resumeData) {
  if (!resumeData) return resumeData;

  const compacted = compactObjectValues(resumeData);

  // Dedupe skill arrays if present
  if (compacted.skills && typeof compacted.skills === "object") {
    for (const [skillType, skillArray] of Object.entries(compacted.skills)) {
      if (Array.isArray(skillArray)) {
        compacted.skills[skillType] = dedupeArray(
          skillArray.map((s) => String(s).trim()).filter(Boolean),
        );
      }
    }
  }

  // Dedupe experience array if present
  if (Array.isArray(compacted.experience)) {
    compacted.experience = dedupeObjectsByKey(compacted.experience, "jobTitle");
  }

  // Dedupe projects array if present
  if (Array.isArray(compacted.projects)) {
    compacted.projects = dedupeObjectsByKey(compacted.projects, "name");
  }

  // Dedupe suggestions arrays if present
  if (compacted.suggestions && typeof compacted.suggestions === "object") {
    if (Array.isArray(compacted.suggestions.suggestedRolesBasedOnResume)) {
      compacted.suggestions.suggestedRolesBasedOnResume = dedupeArray(
        compacted.suggestions.suggestedRolesBasedOnResume,
      );
    }
    if (Array.isArray(compacted.suggestions.resumeImprovementInsights)) {
      compacted.suggestions.resumeImprovementInsights = dedupeArray(
        compacted.suggestions.resumeImprovementInsights,
      );
    }
  }

  return compacted;
}

/**
 * Safely converts any value to a plain display string.
 * Prevents [object Object] from ever reaching the UI.
 *
 * - string  → trimmed string
 * - number  → String(value)
 * - array   → joins valid string items with ", "
 * - object  → tries common text fields, falls back to JSON string
 * - null/undefined → ""
 *
 * @param {*} value - Any value
 * @returns {string} Safe display string
 */
export function safeText(value) {
  if (value === null || value === undefined) return "";
  if (typeof value === "string") return value.trim();
  if (typeof value === "number") return String(value);
  if (Array.isArray(value)) {
    return value
      .map((item) => safeText(item))
      .filter(Boolean)
      .join(", ");
  }
  if (typeof value === "object") {
    const textFields = [
      "description", "text", "content", "value", "name",
      "title", "label", "summary", "detail",
    ];
    for (const field of textFields) {
      if (typeof value[field] === "string" && value[field].trim()) {
        return value[field].trim();
      }
    }
    try {
      const json = JSON.stringify(value);
      return json === "{}" ? "" : json;
    } catch (_) {
      return "";
    }
  }
  return "";
}

// ─── Resume evidence validators ───────────────────────────────────────────────
//
// These functions inspect the actual resume content BEFORE generating suggestions.
// They prevent the app from giving advice that contradicts what already exists.
//
// NOTE: These validators work on raw text and structured Groq output.
// They do NOT use resume hashes for understanding — hashes are only used
// for cache lookup (see resumeStorage.js). Understanding comes from reading
// the actual text content.

/** Summary section label patterns */
const SUMMARY_PATTERNS = [
  /\b(executive\s+summary|professional\s+summary|career\s+summary|executive\s+profile)\b/i,
  /\b(profile\s+summary|personal\s+summary|career\s+objective|career\s+overview)\b/i,
  /^(summary|profile|about|overview)\s*[:\-]?\s*$/im,
];

/** Education section label patterns */
const EDUCATION_PATTERNS = [
  /\b(education|academic\s+background|academic\s+history|educational\s+background)\b/i,
  /\b(university|college|institute|academy|school|polytechnic)\b/i,
  /\b(bachelor|master|doctorate|phd|mba|b\.s\.|b\.a\.|m\.s\.|m\.a\.|bsit|bscs|bsba)\b/i,
  /\b(degree|diploma|graduated|graduation|class\s+of)\b/i,
  /\b(bootcamp|boot\s+camp|coding\s+school|training\s+program)\b/i,
];

/** Projects section label patterns */
const PROJECTS_PATTERNS = [
  /\b(projects|portfolio|selected\s+projects|technical\s+projects|key\s+projects)\b/i,
  /\b(case\s+studies|notable\s+work|major\s+initiatives|key\s+initiatives)\b/i,
];

/** Certifications / awards section label patterns */
const CERTIFICATIONS_PATTERNS = [
  /\b(certifications?|certificates?|licenses?|credentials?)\b/i,
  /\b(awards?|recognition|honors?|achievements?|accolades?)\b/i,
  /\b(professional\s+development|training|accreditations?)\b/i,
];

/** Metric patterns — numeric evidence of impact */
const METRIC_PATTERNS = [
  /\d+(\.\d+)?%/,                                    // percentages: 63%, 22.5%
  /\$\s*\d[\d,]*(\.\d+)?\s*(b|m|k|billion|million|thousand)?/i, // money: $12B, $540M
  /\d[\d,]+\s*\+?\s*(employees?|staff|people|team\s+members?)/i, // headcount
  /\d[\d,]+\s*\+?\s*(countries|markets|regions|locations)/i,     // geographic scale
  /\d+\s*(consecutive\s+)?(quarters?|years?|months?)/i,          // time periods
  /\b(doubled|tripled|quadrupled|10x|5x|2x)\b/i,                 // multipliers
  /\d[\d,]*\s*\+?\s*(users?|customers?|clients?|accounts?)/i,    // user scale
  /\b(revenue|cost|savings?|budget|profit|loss)\s+of\s+\$?\d/i,  // financial context
  /reduced\s+.{0,30}\s+by\s+\d/i,                               // reduction metrics
  /increased\s+.{0,30}\s+by\s+\d/i,                             // growth metrics
  /grew\s+.{0,30}\s+(by\s+)?\d/i,                               // growth
];

/** Strong action verb patterns — bullets starting with these */
const ACTION_VERB_PATTERNS = [
  /\b(led|directed|managed|oversaw|supervised|commanded)\b/i,
  /\b(built|implemented|developed|created|designed|architected|engineered)\b/i,
  /\b(launched|delivered|shipped|deployed|released|rolled\s+out)\b/i,
  /\b(negotiated|secured|closed|won|acquired|partnered)\b/i,
  /\b(expanded|scaled|grew|increased|improved|optimized|streamlined)\b/i,
  /\b(reduced|cut|eliminated|saved|lowered|decreased)\b/i,
  /\b(transformed|restructured|revamped|modernized|digitized)\b/i,
  /\b(spearheaded|championed|pioneered|initiated|established|founded)\b/i,
  /\b(orchestrated|coordinated|facilitated|aligned|unified)\b/i,
  /\b(achieved|exceeded|surpassed|outperformed|delivered)\b/i,
];

/** Executive seniority title patterns */
const EXECUTIVE_PATTERNS = [
  /\b(ceo|coo|cfo|cto|ciso|cmo|cpo|chief\s+\w+\s+officer)\b/i,
  /\b(president|co-founder|founder|managing\s+director|executive\s+director)\b/i,
  /\b(partner|principal\s+partner|senior\s+partner)\b/i,
];

/** Senior leadership title patterns */
const SENIOR_LEADERSHIP_PATTERNS = [
  /\b(vice\s+president|vp\s+of|svp|evp|senior\s+vice\s+president)\b/i,
  /\b(director\s+of|head\s+of|general\s+manager)\b/i,
];

/** Mid-level title patterns */
const MID_LEVEL_PATTERNS = [
  /\b(senior\s+\w+|lead\s+\w+|\w+\s+manager|\w+\s+lead)\b/i,
  /\b(staff\s+engineer|principal\s+engineer|senior\s+engineer)\b/i,
];

/**
 * Checks whether the resume has a summary/profile section.
 * Inspects both structured Groq output and raw text.
 *
 * @param {object|null} structuredResume - Groq structured output
 * @param {string} rawText - Raw resume text
 * @returns {boolean}
 */
export function hasSummarySection(structuredResume, rawText = "") {
  // Check Groq quality flags first
  if (structuredResume?.resumeQuality?.hasSummary === true) return true;

  // Check Groq profile summary
  const summary = String(
    structuredResume?.profile?.summary ||
    structuredResume?.profile?.professionalSummary ||
    "",
  ).trim();
  if (summary.length > 20) return true;

  // Check raw text for summary section labels
  const text = String(rawText || "");
  return SUMMARY_PATTERNS.some((pattern) => pattern.test(text));
}

/**
 * Checks whether the resume has an education section.
 *
 * @param {object|null} structuredResume - Groq structured output
 * @param {string} rawText - Raw resume text
 * @returns {boolean}
 */
export function hasEducationSection(structuredResume, rawText = "") {
  if (structuredResume?.resumeQuality?.hasEducation === true) return true;

  const education = structuredResume?.education;
  if (Array.isArray(education) && education.length > 0) return true;

  const text = String(rawText || "");
  return EDUCATION_PATTERNS.some((pattern) => pattern.test(text));
}

/**
 * Checks whether the resume has a projects section.
 *
 * @param {object|null} structuredResume - Groq structured output
 * @param {string} rawText - Raw resume text
 * @returns {boolean}
 */
export function hasProjectsSection(structuredResume, rawText = "") {
  if (structuredResume?.resumeQuality?.hasProjects === true) return true;

  const projects = structuredResume?.projects;
  if (Array.isArray(projects) && projects.length > 0) return true;

  const text = String(rawText || "");
  return PROJECTS_PATTERNS.some((pattern) => pattern.test(text));
}

/**
 * Checks whether the resume has certifications, awards, or recognition.
 *
 * @param {object|null} structuredResume - Groq structured output
 * @param {string} rawText - Raw resume text
 * @returns {boolean}
 */
export function hasCertificationsSection(structuredResume, rawText = "") {
  if (structuredResume?.resumeQuality?.hasCertifications === true) return true;

  const certs = structuredResume?.certifications;
  if (Array.isArray(certs) && certs.length > 0) return true;

  const text = String(rawText || "");
  return CERTIFICATIONS_PATTERNS.some((pattern) => pattern.test(text));
}

/**
 * Checks whether the resume contains any numeric metrics.
 *
 * @param {string} rawText - Raw resume text
 * @returns {boolean}
 */
export function hasMetrics(rawText = "") {
  const text = String(rawText || "");
  return METRIC_PATTERNS.some((pattern) => pattern.test(text));
}

/**
 * Checks whether the resume has STRONG metric density (many metrics).
 * Returns true when 3+ distinct metric patterns are found.
 *
 * @param {string} rawText - Raw resume text
 * @returns {boolean}
 */
export function hasStrongMetrics(rawText = "") {
  const text = String(rawText || "");
  const matchCount = METRIC_PATTERNS.filter((pattern) => pattern.test(text)).length;
  return matchCount >= 3;
}

/**
 * Checks whether the resume uses strong action verbs.
 *
 * @param {string} rawText - Raw resume text
 * @returns {boolean}
 */
export function hasActionVerbs(rawText = "") {
  const text = String(rawText || "");
  const matchCount = ACTION_VERB_PATTERNS.filter((pattern) => pattern.test(text)).length;
  return matchCount >= 2;
}

/**
 * Detects the seniority level from structured resume and raw text.
 * Returns one of: "executive", "senior", "mid", "junior", "unknown"
 *
 * @param {object|null} structuredResume - Groq structured output
 * @param {string} rawText - Raw resume text
 * @returns {string}
 */
export function detectSeniorityLevel(structuredResume, rawText = "") {
  // Use Groq's detected seniority first
  const groqSeniority = String(
    structuredResume?.resumeQuality?.seniorityLevel ||
    structuredResume?.profile?.seniorityLevel ||
    "",
  ).toLowerCase();

  if (groqSeniority === "executive") return "executive";
  if (groqSeniority === "principal" || groqSeniority === "lead") return "senior";
  if (groqSeniority === "senior") return "senior";
  if (groqSeniority === "mid-level") return "mid";
  if (groqSeniority === "junior" || groqSeniority === "entry-level") return "junior";

  // Fall back to scanning job titles in experience
  const text = String(rawText || "");
  const experienceTitles = (structuredResume?.experience || [])
    .map((e) => String(e.jobTitle || ""))
    .join(" ");
  const combinedText = `${text} ${experienceTitles}`;

  if (EXECUTIVE_PATTERNS.some((p) => p.test(combinedText))) return "executive";
  if (SENIOR_LEADERSHIP_PATTERNS.some((p) => p.test(combinedText))) return "senior";
  if (MID_LEVEL_PATTERNS.some((p) => p.test(combinedText))) return "mid";

  return "unknown";
}

/**
 * Extracts up to 5 example metrics from the raw resume text.
 *
 * @param {string} rawText - Raw resume text
 * @returns {string[]} Array of metric example strings
 */
export function getMetricExamples(rawText = "") {
  const text = String(rawText || "");
  const examples = [];

  // Extract percentage examples
  const pctMatches = text.match(/\d+(\.\d+)?%/g) || [];
  examples.push(...pctMatches.slice(0, 2));

  // Extract money examples
  const moneyMatches = text.match(/\$\s*\d[\d,.]*\s*(b|m|k|billion|million|thousand)?/gi) || [];
  examples.push(...moneyMatches.slice(0, 2));

  // Extract scale examples (employees, countries)
  const scaleMatches = text.match(/\d[\d,]+\s*\+?\s*(employees?|countries|users?|clients?)/gi) || [];
  examples.push(...scaleMatches.slice(0, 2));

  // Dedupe and limit
  return [...new Set(examples.map((e) => e.trim()))].slice(0, 5);
}

/**
 * Extracts up to 5 example action verbs found in the resume.
 *
 * @param {string} rawText - Raw resume text
 * @returns {string[]} Array of action verb strings
 */
export function getActionVerbExamples(rawText = "") {
  const text = String(rawText || "");
  const verbList = [
    "Led", "Directed", "Managed", "Oversaw", "Built", "Implemented",
    "Negotiated", "Developed", "Achieved", "Expanded", "Reduced",
    "Increased", "Created", "Launched", "Delivered", "Transformed",
    "Established", "Drove", "Spearheaded", "Orchestrated", "Designed",
    "Architected", "Scaled", "Optimized", "Streamlined", "Championed",
  ];

  return verbList
    .filter((verb) => new RegExp(`\\b${verb}\\b`, "i").test(text))
    .slice(0, 5);
}
