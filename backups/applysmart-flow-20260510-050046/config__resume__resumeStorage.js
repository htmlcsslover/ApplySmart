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
 */

const RESUME_DATA_KEY = "APPLYSMART_RESUME_DATA";
const RESUME_ANALYSIS_KEY = "APPLYSMART_RESUME_ANALYSIS";
const RESUME_TEXT_KEY = "APPLYSMART_RESUME_TEXT";
const RESUME_HASH_KEY = "APPLYSMART_RESUME_HASH";
const ACTIVE_RESUME_HASH_KEY = "APPLYSMART_ACTIVE_RESUME_HASH";
const STRUCTURED_RESUME_KEY = "APPLYSMART_STRUCTURED_RESUME";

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
    localStorage.setItem(`${STRUCTURED_RESUME_KEY}_LATEST_HASH`, hash);
    saveActiveResumeHash(hash);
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

/**
 * Retrieves the most recently analyzed structured resume.
 * @returns {object|null}
 */
export function getCurrentStructuredResume() {
  const activeHash = getActiveResumeHash();
  if (activeHash) return getStructuredResumeByHash(activeHash);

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
