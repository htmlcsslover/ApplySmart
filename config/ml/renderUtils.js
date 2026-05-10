/**
 * renderUtils.js — Global render utilities
 *
 * Reusable rendering helpers for consistent UI patterns.
 * Used across all resume analysis sections.
 */

// ─── Card Renderer ─────────────────────────────────────────────────────────────

/**
 * Renders a standardized card container.
 * @param {string} content - HTML content for the card body
 * @param {object} options - Card options
 * @param {string} options.border - Border color class
 * @param {string} options.bg - Background color class
 * @param {string} options.darkBorder - Dark mode border class
 * @param {string} options.darkBg - Dark mode background class
 * @param {string} options.padding - Padding class
 * @returns {string} HTML string
 */
export function renderCard(content, options = {}) {
  const {
    border = "border-slate-200",
    bg = "bg-white",
    darkBorder = "dark:border-slate-700",
    darkBg = "dark:bg-slate-900",
    padding = "p-4",
  } = options;

  return `
    <div class="rounded-xl border ${border} ${bg} ${padding} shadow-sm ${darkBorder} ${darkBg}">
      ${content}
    </div>
  `;
}

// ─── Badge Renderer ────────────────────────────────────────────────────────────

/**
 * Renders a standardized badge.
 * @param {string} text - Badge text
 * @param {object} options - Badge options
 * @param {string} options.color - Color variant (blue, green, amber, red, slate)
 * @param {string} options.size - Size variant (xs, sm, md)
 * @returns {string} HTML string
 */
export function renderBadge(text, options = {}) {
  const { color = "slate", size = "xs" } = options;

  const colorMap = {
    blue: "bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-200",
    green: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200",
    amber: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200",
    red: "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-200",
    slate: "bg-slate-100 text-slate-800 dark:bg-slate-900 dark:text-slate-200",
  };

  const sizeMap = {
    xs: "px-2 py-0.5 text-xs",
    sm: "px-2.5 py-0.5 text-xs",
    md: "px-3 py-1 text-sm",
  };

  const colorClass = colorMap[color] || colorMap.slate;
  const sizeClass = sizeMap[size] || sizeMap.xs;

  return `<span class="rounded-full ${colorClass} ${sizeClass} font-semibold">${esc(text)}</span>`;
}

// ─── Section Header Renderer ─────────────────────────────────────────────────────

/**
 * Renders a standardized section header.
 * @param {string} title - Section title
 * @param {object} options - Header options
 * @param {string} options.color - Text color class
 * @param {string} options.size - Size variant (lg, xl, 2xl)
 * @param {string} options.subtitle - Optional subtitle text
 * @returns {string} HTML string
 */
export function renderSectionHeader(title, options = {}) {
  const { color = "text-slate-900 dark:text-white", size = "lg", subtitle } = options;

  const sizeMap = {
    lg: "text-lg",
    xl: "text-xl",
    "2xl": "text-2xl",
  };

  const sizeClass = sizeMap[size] || sizeMap.lg;

  return `
    <div class="mb-4">
      <h2 class="${sizeClass} font-bold ${color}">${esc(title)}</h2>
      ${subtitle ? `<p class="mt-1 text-sm text-slate-600 dark:text-slate-400">${esc(subtitle)}</p>` : ""}
    </div>
  `;
}

// ─── Empty State Renderer ───────────────────────────────────────────────────────

/**
 * Renders a standardized empty state.
 * @param {string} message - Empty state message
 * @param {object} options - Empty state options
 * @param {string} options.icon - Icon emoji or SVG
 * @param {string} options.actionText - Optional action button text
 * @param {string} options.actionHref - Optional action button href
 * @returns {string} HTML string
 */
export function renderEmptyState(message, options = {}) {
  const { icon = "📋", actionText, actionHref } = options;

  return `
    <div class="text-center py-12">
      <div class="text-4xl mb-3">${icon}</div>
      <p class="text-sm text-slate-600 dark:text-slate-400">${esc(message)}</p>
      ${actionText && actionHref ? `
        <a href="${esc(actionHref)}" class="inline-block mt-4 rounded-xl bg-blue-600 px-6 py-2 text-sm font-bold text-white shadow-sm transition hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-400">
          ${esc(actionText)}
        </a>
      ` : ""}
    </div>
  `;
}

// ─── Bullet List Renderer ───────────────────────────────────────────────────────

/**
 * Renders a standardized bullet list with safe text handling.
 * @param {Array|string} items - Items to render
 * @param {object} options - List options
 * @param {number} options.limit - Max items to show
 * @param {string} options.bulletColor - Bullet color class
 * @returns {string} HTML string
 */
export function renderBulletList(items, options = {}) {
  const { limit = Infinity, bulletColor = "bg-blue-500" } = options;

  const arr = Array.isArray(items) ? items : [items];
  const lines = arr
    .map((item) => safeText(item))
    .filter(Boolean)
    .slice(0, limit);

  if (lines.length === 0) return "";

  return `
    <ul class="mt-3 space-y-1">
      ${lines.map((line) => `
        <li class="flex items-start gap-2 text-sm text-slate-600 dark:text-slate-400">
          <span class="mt-1 h-1.5 w-1.5 shrink-0 rounded-full ${bulletColor}"></span>
          <span>${esc(line)}</span>
        </li>`).join("")}
    </ul>
  `;
}

// ─── Tech Pills Renderer ─────────────────────────────────────────────────────────

/**
 * Renders technology pills from an array.
 * @param {Array|string} items - Technologies to render
 * @param {object} options - Pills options
 * @param {number} options.limit - Max pills to show
 * @returns {string} HTML string
 */
export function renderTechPills(items, options = {}) {
  const { limit = 6 } = options;

  const arr = Array.isArray(items) ? items : [items];
  const tags = arr
    .map((item) => safeText(item))
    .filter(Boolean)
    .slice(0, limit);

  if (tags.length === 0) return "";

  return `
    <div class="mt-3 flex flex-wrap gap-1.5">
      ${tags.map((t) => `
        <span class="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-400">${esc(t)}</span>`).join("")}
    </div>
  `;
}

// ─── Safe Text Helper ─────────────────────────────────────────────────────────────

/**
 * Safely converts any value to a display string.
 * Never returns "[object Object]".
 * @param {any} value - Value to convert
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

// ─── Array Deduplication Helper ───────────────────────────────────────────────────

/**
 * Deduplicates an array of strings, case-insensitive.
 * @param {Array<string>} arr - Array to deduplicate
 * @returns {Array<string>} Deduplicated array
 */
export function dedupeArray(arr) {
  if (!Array.isArray(arr)) return [];
  const seen = new Set();
  return arr.filter((item) => {
    const key = String(item || "").toLowerCase().trim();
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

// ─── Sanitize Text Helper ─────────────────────────────────────────────────────────

/**
 * Sanitizes text by removing section labels and keyword spam.
 * @param {string} text - Text to sanitize
 * @returns {string} Sanitized text
 */
export function sanitizeText(text) {
  if (!text || typeof text !== "string") return "";
  
  const labels = [
    "WORK EXPERIENCE", "EXPERIENCE", "WORK HISTORY",
    "SKILLS", "TECHNICAL SKILLS", "CORE COMPETENCIES",
    "PROJECTS", "ACADEMIC PROJECTS",
    "EDUCATION", "ACADEMIC BACKGROUND",
    "CERTIFICATIONS", "CERTIFICATES",
    "SUMMARY", "PROFESSIONAL SUMMARY",
    "OBJECTIVE", "CAREER OBJECTIVE",
    "ACHIEVEMENTS", "KEY ACHIEVEMENTS",
    "RESPONSIBILITIES", "KEY RESPONSIBILITIES",
  ];
  
  let cleaned = text;
  labels.forEach(label => {
    const regex = new RegExp(`^\\s*${label}\\s*:?\\s*`, "gi");
    cleaned = cleaned.replace(regex, "");
  });
  
  // Remove keyword spam
  const words = cleaned.split(/[,\s]+/);
  const seen = new Set();
  const filtered = words.filter(word => {
    const lower = word.toLowerCase();
    if (seen.has(lower)) return false;
    seen.add(lower);
    return true;
  });
  
  return filtered.join(" ").trim();
}

// ─── HTML Escape Helper ──────────────────────────────────────────────────────────

/**
 * Paginates an array of items.
 * @param {Array} items - Items to paginate
 * @param {number} page - Current page (1-indexed)
 * @param {number} perPage - Items per page
 * @returns {object} { items: Array, totalPages: number, currentPage: number, hasNext: boolean, hasPrev: boolean }
 */
export function paginateItems(items, page = 1, perPage = 10) {
  if (!Array.isArray(items)) {
    return { items: [], totalPages: 0, currentPage: 1, hasNext: false, hasPrev: false };
  }

  const totalPages = Math.max(1, Math.ceil(items.length / perPage));
  const currentPage = Math.max(1, Math.min(page, totalPages));
  const startIndex = (currentPage - 1) * perPage;
  const endIndex = startIndex + perPage;
  const pageItems = items.slice(startIndex, endIndex);

  return {
    items: pageItems,
    totalPages,
    currentPage,
    hasNext: currentPage < totalPages,
    hasPrev: currentPage > 1,
  };
}

/**
 * Escapes HTML special characters.
 * @param {string} text - Text to escape
 * @returns {string} Escaped text
 */
export function esc(text) {
  const map = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" };
  return String(text || "").replace(/[&<>"']/g, (m) => map[m]);
}
