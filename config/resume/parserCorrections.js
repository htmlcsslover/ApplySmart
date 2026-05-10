/**
 * Parser learning memory — user corrections & rejections (localStorage).
 * Future parses consult this store to lower confidence or skip entities.
 *
 * Storage: APPLYSMART_PARSER_CORRECTIONS
 */

const STORAGE_KEY = "APPLYSMART_PARSER_CORRECTIONS";

const defaultState = () => ({
  version: 1,
  rejections: {
    certification: [],
    project: [],
    skill: [],
    experienceTitle: [],
  },
  skillCategoryOverrides: {},
  entityPatches: [],
  /** Optional review queue for future UI (Confirm / Remove / Reclassify) */
  reviewQueue: [],
});

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultState();
    const parsed = JSON.parse(raw);
    return { ...defaultState(), ...parsed, rejections: { ...defaultState().rejections, ...(parsed.rejections || {}) } };
  } catch {
    return defaultState();
  }
}

function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* ignore quota */
  }
}

export function getParserCorrections() {
  return loadState();
}

/** Short signature so normalization cache invalidates when corrections change. */
export function getCorrectionCacheSignature() {
  const s = loadState();
  const n =
    (s.rejections?.certification?.length || 0) +
    (s.rejections?.project?.length || 0) +
    Object.keys(s.skillCategoryOverrides || {}).length;
  return `c${n}`;
}

function normKey(text) {
  return String(text || "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 200);
}

/**
 * Record that an entity was NOT a certification/project/etc.
 * @param {{ entityType: string, value: string, reason?: string }} param0
 */
export function recordEntityRejection({ entityType, value, reason = "" }) {
  const state = loadState();
  const bucket = state.rejections[entityType] || (state.rejections[entityType] = []);
  const key = normKey(value);
  if (!key || bucket.some((x) => normKey(x.value) === key)) return;
  bucket.push({ value: key, reason, at: new Date().toISOString() });
  if (bucket.length > 80) bucket.splice(0, bucket.length - 80);
  saveState(state);
  try {
    window.dispatchEvent(new CustomEvent("applysmartParserCorrectionsChanged"));
  } catch {
    /* non-browser */
  }
}

export function isEntityRejected(entityType, value) {
  const bucket = loadState().rejections?.[entityType];
  if (!Array.isArray(bucket)) return false;
  const key = normKey(value);
  return bucket.some((x) => normKey(x.value) === key);
}

const VALID_SKILL_BUCKETS = new Set([
  "technical",
  "soft",
  "businessOps",
  "customerSupport",
  "projectManagement",
  "designUx",
]);

export function recordSkillCategoryOverride(skillLabel, category) {
  const cat = String(category || "").trim();
  if (!VALID_SKILL_BUCKETS.has(cat)) return;
  const state = loadState();
  state.skillCategoryOverrides[normKey(skillLabel)] = cat;
  if (Object.keys(state.skillCategoryOverrides).length > 120) {
    const keys = Object.keys(state.skillCategoryOverrides);
    keys.slice(0, keys.length - 120).forEach((k) => delete state.skillCategoryOverrides[k]);
  }
  saveState(state);
  try {
    window.dispatchEvent(new CustomEvent("applysmartParserCorrectionsChanged"));
  } catch {
    /* non-browser */
  }
}

export function getSkillCategoryOverride(skillLabel) {
  return loadState().skillCategoryOverrides[normKey(skillLabel)] || null;
}

/**
 * Architecture hook for optional “review mode” UI.
 * @param {{ entityType: string, value: string, confidence: number, suggested?: string }} item
 */
export function enqueueParserReviewItem(item) {
  const state = loadState();
  state.reviewQueue = state.reviewQueue || [];
  state.reviewQueue.push({ ...item, id: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}` });
  if (state.reviewQueue.length > 40) state.reviewQueue.splice(0, state.reviewQueue.length - 40);
  saveState(state);
}

export function getParserReviewQueue() {
  return loadState().reviewQueue || [];
}

export function clearParserReviewQueue() {
  const state = loadState();
  state.reviewQueue = [];
  saveState(state);
}

/**
 * Exposes correction helpers on `window` for optional review UI / debugging.
 * Does not auto-run; call from app init if desired.
 */
export function exposeParserCorrectionsApi() {
  if (typeof window === "undefined") return;
  window.APPLYSMART_PARSER = {
    rejectCertification: (value) => recordEntityRejection({ entityType: "certification", value }),
    rejectProject: (value) => recordEntityRejection({ entityType: "project", value }),
    overrideSkillCategory: (skill, category) => recordSkillCategoryOverride(skill, category),
    getReviewQueue: getParserReviewQueue,
    clearReviewQueue: clearParserReviewQueue,
  };
}
