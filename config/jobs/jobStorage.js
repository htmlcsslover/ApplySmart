// LocalStorage keys for job suggestions
// APPLYSMART_RESUME_HASH      — current resume hash
// APPLYSMART_STRUCTURED_RESUME — latest structured resume (alias)
// APPLYSMART_SUGGESTED_JOBS   — Groq-generated job title suggestions

const SUGGESTED_JOBS_KEY = "APPLYSMART_SUGGESTED_JOBS";
const RESUME_HASH_KEY = "APPLYSMART_RESUME_HASH";

// ─── Legacy key kept for backward compatibility ───────────────────────────────
const LEGACY_GENERATED_JOBS_KEY = "APPLYSMART_GENERATED_JOBS";

/**
 * Saves Groq-generated job title suggestions to localStorage.
 * @param {string} resumeHash - Hash of the resume that produced these suggestions
 * @param {Array}  jobs       - Array of job suggestion objects
 */
export function saveSuggestedJobs(resumeHash, jobs) {
  const payload = {
    resumeHash,
    jobs: Array.isArray(jobs) ? jobs : [],
    savedAt: new Date().toISOString(),
  };
  try {
    localStorage.setItem(SUGGESTED_JOBS_KEY, JSON.stringify(payload));
    localStorage.setItem(RESUME_HASH_KEY, String(resumeHash || ""));
  } catch (_) {
    // localStorage unavailable (private mode, etc.)
  }
}

/**
 * Retrieves saved job suggestions.
 * @returns {{ resumeHash: string, jobs: Array, savedAt: string } | null}
 */
export function getSuggestedJobs() {
  try {
    const raw = localStorage.getItem(SUGGESTED_JOBS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    // Normalise legacy shape (array at root)
    if (Array.isArray(parsed)) {
      return { resumeHash: "", jobs: parsed, savedAt: "" };
    }
    return parsed;
  } catch (_) {
    return null;
  }
}

/**
 * Returns true when cached suggestions exist for the given resume hash.
 * @param {string} resumeHash
 * @returns {boolean}
 */
export function hasSuggestedJobsForHash(resumeHash) {
  const saved = getSuggestedJobs();
  return Boolean(
    saved && saved.resumeHash === resumeHash && saved.jobs?.length > 0,
  );
}

/**
 * Clears only the job suggestions (not the resume data).
 */
export function clearSuggestedJobs() {
  try {
    localStorage.removeItem(SUGGESTED_JOBS_KEY);
  } catch (_) {}
}

// ─── Legacy helpers (kept so existing imports don't break) ───────────────────

export function saveGeneratedJobs({ resumeSignature, jobs, suggestions = null }) {
  const payload = {
    resumeSignature,
    jobs,
    suggestions,
    savedAt: new Date().toISOString(),
  };
  try {
    localStorage.setItem(LEGACY_GENERATED_JOBS_KEY, JSON.stringify(payload));
  } catch (_) {}
  return payload;
}

export function getGeneratedJobs() {
  try {
    const raw = localStorage.getItem(LEGACY_GENERATED_JOBS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return { resumeSignature: "", jobs: parsed, savedAt: "" };
    }
    return parsed;
  } catch (_) {
    return null;
  }
}

export function clearGeneratedJobs() {
  try {
    localStorage.removeItem(LEGACY_GENERATED_JOBS_KEY);
  } catch (_) {}
}

export function hasJobsForResume(resumeSignature) {
  const saved = getGeneratedJobs();
  return Boolean(
    saved?.resumeSignature === resumeSignature && saved.jobs?.length,
  );
}
