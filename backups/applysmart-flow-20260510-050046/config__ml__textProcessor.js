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
