/**
 * resumeStorage.js — All resume-related localStorage read/write helpers.
 *
 * Keys used:
 *   APPLYSMART_RESUME_DATA              — raw parsed resume object
 *   APPLYSMART_RESUME_ANALYSIS          — skills/keywords/signature analysis
 *   APPLYSMART_RESUME_TEXT              — raw resume text string
 *   APPLYSMART_RESUME_HASH              — current resume hash (for job caching)
 *   APPLYSMART_STRUCTURED_RESUME_{hash} — Groq-structured resume per hash
 *   APPLYSMART_STRUCTURED_RESUME_LATEST_HASH — pointer to most recent hash
 *   APPLYSMART_FEATURE_VECTOR           — candidate feature vector
 *   APPLYSMART_ATS_ANALYSIS             — ATS analysis results
 *   APPLYSMART_RECRUITER_INSIGHTS       — recruiter intelligence signals
 *   APPLYSMART_CANDIDATE_RANKING        — candidate ranking
 *   APPLYSMART_RESUME_IMPROVEMENTS      — resume improvement insights
 *   APPLYSMART_RESUME_VERSIONS          — version history for delta updates
 *   APPLYSMART_PROMPT_VERSION           — current prompt version hash
 *   APPLYSMART_MODEL_VERSION            — current ML model version
 */

const RESUME_DATA_KEY = "APPLYSMART_RESUME_DATA";
const RESUME_ANALYSIS_KEY = "APPLYSMART_RESUME_ANALYSIS";
const RESUME_TEXT_KEY = "APPLYSMART_RESUME_TEXT";
const RESUME_HASH_KEY = "APPLYSMART_RESUME_HASH";
const ACTIVE_RESUME_HASH_KEY = "APPLYSMART_ACTIVE_RESUME_HASH";
const STRUCTURED_RESUME_KEY = "APPLYSMART_STRUCTURED_RESUME";
const RESUME_ANALYSIS_CACHE_KEY = "APPLYSMART_RESUME_ANALYSIS_CACHE";
const SUGGESTED_ROLES_KEY = "APPLYSMART_SUGGESTED_ROLES";
const SUGGESTED_JOBS_KEY = "APPLYSMART_SUGGESTED_JOBS";
const RESUME_IMPROVEMENTS_KEY = "APPLYSMART_RESUME_IMPROVEMENTS";
const RESUME_VERSIONS_KEY = "APPLYSMART_RESUME_VERSIONS";
const PROMPT_VERSION_KEY = "APPLYSMART_PROMPT_VERSION";
const MODEL_VERSION_KEY = "APPLYSMART_MODEL_VERSION";

// Current version identifiers
const CURRENT_PROMPT_VERSION = "v2.0";
const CURRENT_MODEL_VERSION = "v1.0";

// ─── Raw resume data ──────────────────────────────────────────────────────────

export function saveResumeData(resumeData) {
  try {
    localStorage.setItem(RESUME_DATA_KEY, JSON.stringify(resumeData));
  } catch (_) {}
}

export function getResumeData() {
  try {
    const raw = localStorage.getItem(RESUME_DATA_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (_) {
    return null;
  }
}

export function clearResumeData() {
  localStorage.removeItem(RESUME_DATA_KEY);
}

// ─── Resume analysis ──────────────────────────────────────────────────────────

export function saveResumeAnalysis(data) {
  try {
    localStorage.setItem(RESUME_ANALYSIS_KEY, JSON.stringify(data));
  } catch (_) {}
}

export function getResumeAnalysis() {
  try {
    const raw = localStorage.getItem(RESUME_ANALYSIS_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (_) {
    return null;
  }
}

export function clearResumeAnalysis() {
  localStorage.removeItem(RESUME_ANALYSIS_KEY);
}

// ─── Resume text ──────────────────────────────────────────────────────────────

export function saveResumeText(text) {
  try {
    localStorage.setItem(RESUME_TEXT_KEY, String(text || ""));
  } catch (_) {}
}

export function getResumeText() {
  return localStorage.getItem(RESUME_TEXT_KEY);
}

export function clearResumeText() {
  localStorage.removeItem(RESUME_TEXT_KEY);
}

// ─── Resume hash ──────────────────────────────────────────────────────────────

/**
 * Creates a simple hash from resume text.
 * Uses text length + first 200 chars charsum for unique identification.
 * @param {string} text - Resume text to hash
 * @returns {string} Hash identifier
 */
export function createResumeHash(text) {
  const normalised = String(text || "").trim().toLowerCase();
  if (!normalised) return "empty";

  const length = normalised.length;
  const firstChunk = normalised.substring(0, 200);
  let charSum = 0;
  for (let i = 0; i < firstChunk.length; i++) {
    charSum += firstChunk.charCodeAt(i);
  }

  return `hash_${length}_${charSum}`;
}

/**
 * Saves the current resume hash to localStorage.
 * @param {string} hash
 */
export function saveCurrentResumeHash(hash) {
  try {
    localStorage.setItem(RESUME_HASH_KEY, String(hash || ""));
  } catch (_) {}
}

export function saveActiveResumeHash(hash) {
  try {
    const value = String(hash || "");
    localStorage.setItem(ACTIVE_RESUME_HASH_KEY, value);
    localStorage.setItem(RESUME_HASH_KEY, value);
  } catch (_) {}
}

/**
 * Retrieves the current resume hash.
 * @returns {string|null}
 */
export function getCurrentResumeHash() {
  return localStorage.getItem(RESUME_HASH_KEY);
}

export function getActiveResumeHash() {
  return localStorage.getItem(ACTIVE_RESUME_HASH_KEY);
}

// ─── Structured resume (Groq output) ─────────────────────────────────────────

/**
 * Saves structured resume data keyed by hash.
 * @param {string} hash           - Resume hash identifier
 * @param {object} structuredData - Structured resume object from Groq
 */
export function saveStructuredResume(hash, structuredData) {
  try {
    const key = `${STRUCTURED_RESUME_KEY}_${hash}`;
    localStorage.setItem(key, JSON.stringify(structuredData));
    localStorage.setItem(STRUCTURED_RESUME_KEY, JSON.stringify(structuredData));
    localStorage.setItem(`${STRUCTURED_RESUME_KEY}_LATEST_HASH`, hash);
    saveActiveResumeHash(hash);
    saveResumeAnalysisCache(hash, structuredData);
    saveStructuredResumePieces(hash, structuredData);
  } catch (_) {}
}

/**
 * Retrieves structured resume by hash.
 * @param {string} hash
 * @returns {object|null}
 */
export function getStructuredResumeByHash(hash) {
  try {
    const key = `${STRUCTURED_RESUME_KEY}_${hash}`;
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch (_) {
    return null;
  }
}

export function saveResumeAnalysisCache(hash, structuredData) {
  try {
    const raw = localStorage.getItem(RESUME_ANALYSIS_CACHE_KEY);
    const cache = raw ? JSON.parse(raw) : {};
    cache[String(hash || "")] = {
      resumeHash: hash,
      structuredResume: structuredData,
      savedAt: new Date().toISOString(),
    };
    localStorage.setItem(RESUME_ANALYSIS_CACHE_KEY, JSON.stringify(cache));
  } catch (_) {}
}

export function getResumeAnalysisCache(hash) {
  try {
    const raw = localStorage.getItem(RESUME_ANALYSIS_CACHE_KEY);
    const cache = raw ? JSON.parse(raw) : {};
    return cache[String(hash || "")] || null;
  } catch (_) {
    return null;
  }
}

export function saveStructuredResumePieces(hash, structuredData) {
  const suggestions = structuredData?.suggestions || {};
  try {
    localStorage.setItem(
      SUGGESTED_ROLES_KEY,
      JSON.stringify({
        resumeHash: hash,
        roles: suggestions.suggestedRoles || suggestions.suggestedRolesBasedOnResume || [],
        savedAt: new Date().toISOString(),
      }),
    );
    localStorage.setItem(
      RESUME_IMPROVEMENTS_KEY,
      JSON.stringify({
        resumeHash: hash,
        improvements:
          suggestions.resumeImprovements ||
          suggestions.resumeImprovementInsights ||
          [],
        savedAt: new Date().toISOString(),
      }),
    );
    if (Array.isArray(suggestions.suggestedJobs) || Array.isArray(suggestions.suggestedJobsBasedOnSkills)) {
      localStorage.setItem(
        SUGGESTED_JOBS_KEY,
        JSON.stringify({
          resumeHash: hash,
          jobs: suggestions.suggestedJobs || suggestions.suggestedJobsBasedOnSkills || [],
          savedAt: new Date().toISOString(),
        }),
      );
    }
  } catch (_) {}
}

/**
 * Retrieves the most recently analyzed structured resume.
 * @returns {object|null}
 */
export function getCurrentStructuredResume() {
  const activeHash = getActiveResumeHash();
  if (activeHash) {
    const activeData = getStructuredResumeByHash(activeHash);
    if (activeData) return activeData;
  }

  try {
    const active = localStorage.getItem(STRUCTURED_RESUME_KEY);
    if (active) return JSON.parse(active);
  } catch (_) {}

  const latestHash = localStorage.getItem(`${STRUCTURED_RESUME_KEY}_LATEST_HASH`);
  return latestHash ? getStructuredResumeByHash(latestHash) : null;
}

// ─── Clear helpers ────────────────────────────────────────────────────────────

/**
 * Clears uploaded resume data (raw data + analysis).
 * Does NOT clear structured resume or job suggestions.
 */
export function clearUploadedResumeData() {
  clearResumeData();
  clearResumeAnalysis();
}

/**
 * Clears only the temporary UI-state keys for the current session.
 * Preserves ALL Groq-cached structured resume data, job suggestions,
 * and resume hash so the same resume can be re-uploaded without a new Groq call.
 *
 * Use this for the "Delete Uploaded Resume" button — it clears the visible
 * state but keeps the cache intact.
 */
export function clearVisibleResumeState() {
  clearResumeData();
  clearResumeAnalysis();
  // Intentionally NOT clearing:
  //   APPLYSMART_STRUCTURED_RESUME_* (Groq cache)
  //   APPLYSMART_RESUME_HASH         (needed to match cache on re-upload)
  //   APPLYSMART_SUGGESTED_JOBS      (job suggestions cache)
  //   APPLYSMART_RESUME_TEXT         (needed to re-hash on re-upload)
}

/**
 * Clears ALL resume-related data from localStorage.
 * Does NOT touch application tracker data.
 * Only use this when you truly want to wipe everything (e.g. account reset).
 */
export function clearAllResumeData() {
  clearResumeData();
  clearResumeAnalysis();
  clearResumeText();
  localStorage.removeItem(RESUME_HASH_KEY);
  localStorage.removeItem(ACTIVE_RESUME_HASH_KEY);
  localStorage.removeItem(RESUME_ANALYSIS_CACHE_KEY);
  localStorage.removeItem(SUGGESTED_ROLES_KEY);
  localStorage.removeItem(SUGGESTED_JOBS_KEY);
  localStorage.removeItem(RESUME_IMPROVEMENTS_KEY);

  // Clear all hash-based structured resumes
  const keysToRemove = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key && key.startsWith(STRUCTURED_RESUME_KEY)) {
      keysToRemove.push(key);
    }
  }
  keysToRemove.forEach((key) => localStorage.removeItem(key));
}

// ─── Version management for delta updates ────────────────────────────────────────

/**
 * Gets the current prompt version.
 * @returns {string}
 */
export function getPromptVersion() {
  return localStorage.getItem(PROMPT_VERSION_KEY) || CURRENT_PROMPT_VERSION;
}

/**
 * Sets the prompt version (used when prompts are updated).
 * @param {string} version
 */
export function setPromptVersion(version) {
  try {
    localStorage.setItem(PROMPT_VERSION_KEY, String(version));
  } catch (_) {}
}

/**
 * Gets the current ML model version.
 * @returns {string}
 */
export function getModelVersion() {
  return localStorage.getItem(MODEL_VERSION_KEY) || CURRENT_MODEL_VERSION;
}

/**
 * Sets the ML model version (used when models are retrained).
 * @param {string} version
 */
export function setModelVersion(version) {
  try {
    localStorage.setItem(MODEL_VERSION_KEY, String(version));
  } catch (_) {}
}

/**
 * Saves a resume version entry for delta tracking.
 * @param {string} hash - Resume hash
 * @param {object} structuredData - Structured resume data
 * @param {string} promptVersion - Prompt version used
 * @param {string} modelVersion - Model version used
 */
export function saveResumeVersion(hash, structuredData, promptVersion, modelVersion) {
  try {
    const versions = getResumeVersions();
    versions[hash] = {
      hash,
      promptVersion: promptVersion || getPromptVersion(),
      modelVersion: modelVersion || getModelVersion(),
      savedAt: new Date().toISOString(),
      structuredDataHash: createResumeHash(JSON.stringify(structuredData)),
    };
    localStorage.setItem(RESUME_VERSIONS_KEY, JSON.stringify(versions));
  } catch (_) {}
}

/**
 * Gets all resume version entries.
 * @returns {object}
 */
export function getResumeVersions() {
  try {
    const raw = localStorage.getItem(RESUME_VERSIONS_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch (_) {
    return {};
  }
}

/**
 * Gets a specific resume version entry.
 * @param {string} hash
 * @returns {object|null}
 */
export function getResumeVersion(hash) {
  const versions = getResumeVersions();
  return versions[hash] || null;
}

/**
 * Computes delta between old and new resume versions.
 * Returns which sections changed to enable targeted re-analysis.
 * @param {string} oldHash
 * @param {string} newHash
 * @param {object} oldStructuredData
 * @param {object} newStructuredData
 * @returns {object} Delta object with changed sections
 */
export function computeResumeDelta(oldHash, newHash, oldStructuredData, newStructuredData) {
  const old = oldStructuredData || {};
  const newVersion = newStructuredData || {};

  const changedSections = [];
  const unchangedSections = [];

  // Compare profile
  if (JSON.stringify(old.profile) !== JSON.stringify(newVersion.profile)) {
    changedSections.push("profile");
  } else {
    unchangedSections.push("profile");
  }

  // Compare experience
  if (JSON.stringify(old.experience) !== JSON.stringify(newVersion.experience)) {
    changedSections.push("experience");
  } else {
    unchangedSections.push("experience");
  }

  // Compare education
  if (JSON.stringify(old.education) !== JSON.stringify(newVersion.education)) {
    changedSections.push("education");
  } else {
    unchangedSections.push("education");
  }

  // Compare skills
  if (JSON.stringify(old.skills) !== JSON.stringify(newVersion.skills)) {
    changedSections.push("skills");
  } else {
    unchangedSections.push("skills");
  }

  // Compare projects
  if (JSON.stringify(old.projects) !== JSON.stringify(newVersion.projects)) {
    changedSections.push("projects");
  } else {
    unchangedSections.push("projects");
  }

  // Compare certifications
  if (JSON.stringify(old.certifications) !== JSON.stringify(newVersion.certifications)) {
    changedSections.push("certifications");
  } else {
    unchangedSections.push("certifications");
  }

  return {
    oldHash,
    newHash,
    changedSections,
    unchangedSections,
    reuseExistingAnalysis: unchangedSections.length > 0,
    requiresFullRegeneration: changedSections.includes("experience") || 
                                changedSections.includes("skills") ||
                                changedSections.length > 3,
  };
}

/**
 * Checks if cached analysis is still valid based on versions.
 * @param {string} resumeHash
 * @param {string} promptVersion
 * @param {string} modelVersion
 * @returns {boolean}
 */
export function isAnalysisValid(resumeHash, promptVersion, modelVersion) {
  const version = getResumeVersion(resumeHash);
  if (!version) return false;

  const currentPrompt = promptVersion || getPromptVersion();
  const currentModel = modelVersion || getModelVersion();

  return version.promptVersion === currentPrompt && 
         version.modelVersion === currentModel;
}

// ─── Canonical resume storage (per-user single source of truth) ───────────────

const CANONICAL_KEY_PREFIX = "APPLYSMART_CANONICAL_";

/**
 * Returns the current user ID from the global set by dashboardAuth.js.
 * Falls back to "default" if not available.
 */
function getCurrentUserId() {
  return window.APPLYSMART_CURRENT_USER_ID || "default";
}

/**
 * Saves the canonical resume analysis for the current user.
 * @param {object} canonical - Canonical resume analysis object
 */
export function saveCanonicalResume(canonical) {
  const userId = getCurrentUserId();
  const key = `${CANONICAL_KEY_PREFIX}${userId}`;
  try {
    localStorage.setItem(key, JSON.stringify(canonical));
    // Also clear the view-hidden flag so sections render
    localStorage.setItem("APPLYSMART_RESUME_VIEW_HIDDEN", "false");
  } catch (err) {
    if (window.DEBUG_RESUME_ANALYZER) {
      console.error("[ResumeStorage] Failed to save canonical:", err);
    }
  }
}

/**
 * Retrieves the canonical resume analysis for the current user.
 * @returns {object|null} Canonical resume analysis or null
 */
export function getCanonicalResume() {
  const userId = getCurrentUserId();
  const key = `${CANONICAL_KEY_PREFIX}${userId}`;
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch (_) {
    return null;
  }
}

/**
 * Clears the canonical resume analysis for the current user.
 * Does NOT clear Groq cache (hash-based structured resumes stay for re-upload optimization).
 */
export function clearCanonicalResume() {
  const userId = getCurrentUserId();
  const key = `${CANONICAL_KEY_PREFIX}${userId}`;
  try {
    localStorage.removeItem(key);
  } catch (_) {}
}

/**
 * Updates a specific section of the canonical resume.
 * Useful for target role analysis updates without full re-save.
 * @param {string} path - Dot-notation path (e.g., "careerIntelligence.targetRoleAnalysis")
 * @param {*} value - The value to set
 */
export function updateCanonicalField(path, value) {
  const canonical = getCanonicalResume();
  if (!canonical) return;

  const keys = path.split(".");
  let target = canonical;
  for (let i = 0; i < keys.length - 1; i++) {
    if (!target[keys[i]] || typeof target[keys[i]] !== "object") {
      target[keys[i]] = {};
    }
    target = target[keys[i]];
  }
  target[keys[keys.length - 1]] = value;
  saveCanonicalResume(canonical);
}
