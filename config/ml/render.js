/**
 * render.js — HTML renderers for all resume analysis UI sections.
 *
 * Rules:
 * - Each function accepts display data and returns an HTML string.
 * - No DOM manipulation here — callers insert the returned HTML.
 * - Never render "Unknown Title", "Unknown Company", or empty placeholder cards.
 * - Sections with no data are hidden by mlUi.js — renderers never need to show
 *   "Upload your resume to see…" messages. Return empty string if no data.
 * - Profile shows ONLY: name, headline, contact, summary, years, seniority.
 * - Experience shows ONLY: title, company, dates, description, achievements.
 * - safeText() and renderBulletList() prevent [object Object] from ever rendering.
 */

// ─── Safe render helpers ──────────────────────────────────────────────────────

/**
 * Safely converts any value to a display string.
 * - string  → returned as-is (trimmed)
 * - number  → String(value)
 * - array   → joins valid string items with ", "
 * - object  → tries common text fields, falls back to JSON-safe string
 * - null/undefined → ""
 *
 * Never returns "[object Object]".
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
    // Try common text-bearing fields in order of preference
    const textFields = [
      "description", "text", "content", "value", "name",
      "title", "label", "summary", "detail",
    ];
    for (const field of textFields) {
      if (typeof value[field] === "string" && value[field].trim()) {
        return value[field].trim();
      }
    }
    // Last resort: JSON without braces for simple objects
    try {
      const json = JSON.stringify(value);
      return json === "{}" ? "" : json;
    } catch (_) {
      return "";
    }
  }
  return "";
}

export function normalizeRoleSuggestion(role) {
  if (typeof role === "string") {
    const title = role.trim();
    return title ? { title } : null;
  }

  if (!role || typeof role !== "object") return null;

  const title = safeText(
    role.title || role.role || role.jobTitle || role.name || role.label,
  );

  return title ? { ...role, title } : null;
}

export function renderRoleLabel(role) {
  const normalized = normalizeRoleSuggestion(role);
  return normalized?.title || "";
}

/**
 * Renders an array (or string/object) as a bullet list of <li> items.
 * Never outputs [object Object].
 * Returns "" if no valid items.
 */
function renderBulletList(items, limit = Infinity) {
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
          <span class="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-blue-500"></span>
          <span>${esc(line)}</span>
        </li>`).join("")}
    </ul>
  `;
}

/**
 * Renders an array (or string/object) as technology pill tags.
 * Never outputs [object Object].
 */
function renderTechPills(items, limit = 6) {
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

// ─── Profile card ─────────────────────────────────────────────────────────────

/**
 * Renders a clean profile card with headline, summary, and key strengths badges.
 * Uses normalized data to prevent giant keyword blocks.
 */
export function renderProfileCard(displayData) {
  const profile = displayData?.profile;
  if (!profile) return "";

  const name = safeText(profile.name);
  const headline = safeText(profile.headline);
  const summary = safeText(profile.summary);
  const years = safeText(profile.years);
  const seniority = safeText(profile.seniority);
  const email = safeText(profile.email);
  const phone = safeText(profile.phone);
  const location = safeText(profile.location);
  const portfolio = safeText(profile.portfolio || profile.linkedin);
  const keyStrengths = Array.isArray(profile.keyStrengths) ? profile.keyStrengths : [];
  const adaptive = displayData?.adaptive || {};
  const conf = Number(profile._confidence ?? adaptive.profileConfidence ?? 1);
  const inferred = conf < 0.8 && conf >= 0.5;
  const minimal = adaptive.profileLayout === "minimal" || conf < 0.5;
  const fallback = safeText(adaptive.profileFallback);

  if (!name && !headline && !summary && !email && !phone && !fallback) return "";

  return `
    <div class="space-y-4">
      ${inferred ? `<p class="text-xs font-semibold uppercase tracking-wide text-amber-700 dark:text-amber-300/90">Inferred profile — please verify</p>` : ""}
      ${minimal && fallback ? `<div class="rounded-lg border border-amber-200/80 bg-amber-50/90 px-3 py-2 text-sm text-amber-950 dark:border-amber-900/60 dark:bg-amber-950/25 dark:text-amber-100">${esc(fallback)}</div>` : ""}
      <!-- Name and Headline -->
      <div>
        ${name ? `<h3 class="text-xl font-bold text-slate-900 dark:text-white">${esc(name)}</h3>` : ""}
        ${headline ? `<p class="text-sm font-semibold text-blue-600 dark:text-blue-400">${esc(headline)}</p>` : ""}
      </div>

      <!-- Contact Info -->
      <div class="flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-600 dark:text-slate-400">
        ${email ? `<span class="min-w-0 max-w-full break-words">📧 ${esc(email)}</span>` : ""}
        ${phone ? `<span class="min-w-0 shrink-0">📱 ${esc(phone)}</span>` : ""}
        ${location ? `<span class="min-w-0 max-w-full break-words">📍 ${esc(location)}</span>` : ""}
        ${portfolio ? `<span class="min-w-0 max-w-full break-all sm:break-words">🔗 ${esc(portfolio)}</span>` : ""}
      </div>

      <!-- Summary -->
      ${summary ? `<p class="text-sm leading-relaxed text-slate-700 dark:text-slate-300">${esc(summary)}</p>` : ""}

      <!-- Key Strengths Badges -->
      ${keyStrengths.length > 0 && !minimal ? `
        <div class="flex flex-wrap gap-2">
          ${keyStrengths.slice(0, 8).map(strength => `
            <span class="rounded-full bg-blue-100 px-3 py-1 text-xs font-semibold text-blue-800 dark:bg-blue-950 dark:text-blue-200">${esc(safeText(strength))}</span>
          `).join("")}
        </div>
      ` : ""}

      <!-- Years and Seniority -->
      <div class="flex flex-wrap gap-2">
        ${years ? `<span class="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">${esc(years)} Experience</span>` : ""}
        ${seniority ? `<span class="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">${esc(seniority)}</span>` : ""}
      </div>
    </div>
  `;
}

// ─── Experience section ───────────────────────────────────────────────────────

/**
 * Renders experience cards with pagination.
 * Each card shows: job title, company, dates, description, achievements.
 * Never renders "Unknown Title" or "Unknown Company" cards.
 * Max 3 items per page.
 */
export function renderExperienceSection(displayData, page = 1) {
  const experience = displayData?.experience || [];
  const fb = safeText(displayData?.adaptive?.experienceFallback);
  const ITEMS_PER_PAGE = 3;
  const totalPages = Math.max(1, Math.ceil(experience.length / ITEMS_PER_PAGE));
  const currentPage = Math.max(1, Math.min(page, totalPages));
  const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
  const pageItems = experience.slice(startIndex, startIndex + ITEMS_PER_PAGE);

  if (experience.length === 0) {
    if (!fb) return { html: "", currentPage: 1, totalPages: 1, pageText: "" };
    return {
      html: `<div class="rounded-lg border border-slate-200 bg-slate-50/90 px-4 py-3 text-sm text-slate-700 dark:border-slate-700 dark:bg-slate-900/50 dark:text-slate-300">${esc(fb)}</div>`,
      currentPage: 1,
      totalPages: 1,
      pageText: "",
    };
  }

  const weakNote =
    displayData?.adaptive?.experienceWeak && experience.length
      ? `<p class="mb-3 rounded-lg border border-amber-200/80 bg-amber-50/90 px-3 py-2 text-xs text-amber-950 dark:border-amber-900/50 dark:bg-amber-950/25 dark:text-amber-100">Some roles may be incomplete or inferred from formatting — verify dates and titles.</p>`
      : "";

  const html = `
    <div class="space-y-4">
      ${weakNote}
      ${pageItems.map((exp) => renderExperienceCard(exp)).join("")}
    </div>
  `;

  return {
    html,
    currentPage,
    totalPages,
    pageText: totalPages > 1 ? `Page ${currentPage} of ${totalPages}` : "",
  };
}

function renderExperienceCard(exp) {
  // Use normalized data structure from dataNormalizer
  const title = safeText(exp.title || exp.jobTitle);
  const company = safeText(exp.company);
  const dates = safeText(exp.dates || exp.employmentDates);
  const employmentType = safeText(exp.employmentType);
  const description = safeText(exp.description);
  const achievements = Array.isArray(exp.achievements) ? exp.achievements : [];
  const technologies = Array.isArray(exp.technologies) ? exp.technologies : [];
  const metricBadges = Array.isArray(exp.metricBadges) ? exp.metricBadges : [];

  // Skip cards with no meaningful content
  if (!title && !company) return "";

  const expInferred = Number(exp._confidence ?? 1) < 0.8;

  return `
    <article class="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-900 focus-within:ring-2 focus-within:ring-blue-500 focus-within:border-blue-500 transition">
      <!-- Header: Role, Company, employment type, Date -->
      <div class="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
        <div class="min-w-0">
          ${expInferred ? `<span class="mb-1 inline-block rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-900 dark:bg-amber-950/50 dark:text-amber-200">Inferred</span>` : ""}
          ${title ? `<h4 class="break-words font-bold text-slate-900 dark:text-white">${esc(title)}</h4>` : ""}
          ${company ? `<p class="break-words text-sm font-medium text-blue-600 dark:text-blue-400">${esc(company)}</p>` : ""}
          ${employmentType ? `<p class="text-xs font-medium text-slate-500 dark:text-slate-400">${esc(employmentType)}</p>` : ""}
        </div>
        ${dates ? `<span class="shrink-0 self-start rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-400">${esc(dates)}</span>` : ""}
      </div>
      ${metricBadges.length ? `
        <div class="mt-2 flex flex-wrap gap-1.5">
          ${metricBadges.map((m) => `
            <span class="rounded-md bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200">${esc(safeText(m))}</span>`).join("")}
        </div>` : ""}
      
      <!-- Body: concise summary and achievements -->
      ${description ? `<p class="mt-2 break-words text-sm leading-relaxed text-slate-700 dark:text-slate-300">${esc(description)}</p>` : ""}
      ${renderBulletList(achievements, 6)}
      
      <!-- Footer: Technologies -->
      ${renderTechPills(technologies, 6)}
    </article>
  `;
}

/**
 * Career highlights — quantified/orphan wins (not duplicate experience body).
 */
export function renderCareerHighlightsSection(displayData) {
  const items = displayData?.careerHighlights || [];
  if (!items.length) return "";

  return `
    <div class="space-y-3">
      <ul class="space-y-2">
        ${items.map((line) => `
          <li class="flex items-start gap-2 text-sm text-slate-700 dark:text-slate-300">
            <span class="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500"></span>
            <span>${esc(safeText(line))}</span>
          </li>`).join("")}
      </ul>
    </div>
  `;
}

// ─── Education section ────────────────────────────────────────────────────────

/**
 * Renders education cards.
 * Only renders entries with a real institution or degree.
 * Never renders empty cards.
 */
export function renderEducationSection(displayData) {
  const education = displayData?.education || [];
  if (education.length === 0) return "";

  return `
    <div class="space-y-3">
      ${education.map((edu) => renderEducationCard(edu)).filter(Boolean).join("")}
    </div>
  `;
}

function renderEducationCard(edu) {
  // Use normalized data structure from dataNormalizer
  const institution = safeText(edu.institution);
  const degree = safeText(edu.degree);
  const field = safeText(edu.field);
  const date = safeText(edu.date);

  if (!institution && !degree) return "";

  const degreeDisplay = [degree, field].filter(Boolean).join(" in ");

  return `
    <article class="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-900 focus-within:ring-2 focus-within:ring-blue-500 focus-within:border-blue-500 transition">
      <div class="flex flex-col gap-0.5 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
        <div class="min-w-0">
          ${institution ? `<h4 class="font-bold text-slate-900 dark:text-white leading-tight">${esc(institution)}</h4>` : ""}
          ${degreeDisplay ? `<p class="text-sm text-slate-600 dark:text-slate-400 mt-1">${esc(degreeDisplay)}</p>` : ""}
        </div>
        ${date ? `<span class="shrink-0 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-400">${esc(date)}</span>` : ""}
      </div>
    </article>
  `;
}

// ─── Certifications section ───────────────────────────────────────────────────

export function renderCertificationsSection(displayData) {
  const certs = displayData?.certifications || [];
  if (certs.length === 0) return "";

  return `
    <div class="space-y-3">
      ${certs.map((cert) => renderCertCard(cert)).filter(Boolean).join("")}
    </div>
  `;
}

function renderCertCard(cert) {
  const name = safeText(cert.name);
  const issuer = safeText(cert.issuer);
  const date = safeText(cert.date);
  const expDate = safeText(cert.expirationDate);
  const category = safeText(cert.category);
  const inferred = Boolean(cert._inferred) || Number(cert._confidence ?? 1) < 0.8;

  if (!name) return "";

  return `
    <article class="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-900 focus-within:ring-2 focus-within:ring-blue-500 focus-within:border-blue-500 transition">
      <div class="flex flex-col gap-0.5 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
        <div class="min-w-0">
          <div class="flex flex-wrap items-center gap-2">
            ${inferred ? `<span class="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold uppercase text-amber-900 dark:bg-amber-950/50 dark:text-amber-200">Inferred</span>` : ""}
            <h4 class="font-bold text-slate-900 dark:text-white leading-tight">${esc(name)}</h4>
            ${category ? `<span class="rounded-full bg-violet-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-violet-800 dark:bg-violet-950/60 dark:text-violet-200">${esc(category)}</span>` : ""}
          </div>
          ${issuer ? `<p class="text-sm text-slate-600 dark:text-slate-400 mt-1">${esc(issuer)}</p>` : ""}
          ${expDate ? `<p class="mt-1 text-xs font-medium text-slate-500 dark:text-slate-400">Expires: <span class="text-slate-700 dark:text-slate-300">${esc(expDate)}</span></p>` : ""}
        </div>
        <div class="flex shrink-0 flex-col items-end gap-1">
        ${date ? `<span class="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-400">${esc(date)}</span>` : ""}
        </div>
      </div>
    </article>
  `;
}

// ─── Projects section ─────────────────────────────────────────────────────────

export function renderProjectsSection(displayData) {
  const projects = displayData?.projects || [];
  if (projects.length === 0) return "";

  return `
    <div class="space-y-3">
      ${projects.map((proj) => renderProjectCard(proj)).filter(Boolean).join("")}
    </div>
  `;
}

function renderProjectCard(proj) {
  // Use normalized data structure from dataNormalizer
  const name = safeText(proj.name);
  const description = safeText(proj.description);
  const technologies = Array.isArray(proj.technologies) ? proj.technologies : [];
  const outcomes = Array.isArray(proj.outcomes) ? proj.outcomes : [];
  const awards = Array.isArray(proj.awards) ? proj.awards : [];
  const links = Array.isArray(proj.links) ? proj.links : [];

  if (!name) return "";

  const inferred = Boolean(proj._inferred) || Number(proj._confidence ?? 1) < 0.8;

  return `
    <article class="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-900 focus-within:ring-2 focus-within:ring-blue-500 focus-within:border-blue-500 transition">
      <!-- Project Title -->
      <div class="flex flex-wrap items-center gap-2">
        ${inferred ? `<span class="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold uppercase text-amber-900 dark:bg-amber-950/50 dark:text-amber-200">Inferred</span>` : ""}
        <h4 class="font-bold text-slate-900 dark:text-white">${esc(name)}</h4>
      </div>
      
      <!-- Description -->
      ${description ? `<p class="mt-1 text-sm leading-relaxed text-slate-700 dark:text-slate-300">${esc(description)}</p>` : ""}
      
      <!-- Outcomes -->
      ${outcomes.length ? `
        <div class="mt-3">
          <p class="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">Outcomes</p>
          ${renderBulletList(outcomes, 8)}
        </div>` : ""}
      
      <!-- Awards -->
      ${awards.length ? `
        <div class="mt-3">
          <p class="text-xs font-bold uppercase tracking-wide text-amber-600 dark:text-amber-400">Awards</p>
          ${renderBulletList(awards, 4)}
        </div>` : ""}
      
      <!-- Technologies -->
      ${renderTechPills(technologies, 12)}
      
      <!-- Links -->
      ${links.length ? `
        <div class="mt-3 flex flex-wrap gap-2">
          ${links.map((link) => {
            const value = safeText(link);
            if (!value) return "";
            const href = /^https?:\/\//i.test(value) ? value : "";
            return href
              ? `<a href="${esc(href)}" target="_blank" rel="noopener" class="text-xs font-semibold text-blue-600 hover:underline dark:text-blue-400">${esc(value)}</a>`
              : `<span class="text-xs font-semibold text-blue-600 dark:text-blue-400">${esc(value)}</span>`;
          }).join("")}
        </div>` : ""}
    </article>
  `;
}

// ─── Skills section ───────────────────────────────────────────────────────────

/**
 * Renders skills grouped by category.
 * Falls back to flat pill list if no category data.
 * Shows ALL available categories, not just Technical.
 */
export function renderSkillsSection(displayData) {
  const byCategory = displayData?.skillsByCategory || {};
  const flat = displayData?.skills || [];
  const sparse = Boolean(displayData?.adaptive?.skillsSparse);
  const meta = Array.isArray(displayData?.skillMeta)
    ? displayData.skillMeta
    : Array.isArray(displayData?.skillsMeta)
      ? displayData.skillsMeta
      : [];
  const confFor = (skill) => {
    const row = meta.find((m) => safeText(m.skill) === safeText(skill));
    return row ? Number(row.confidence) : 1;
  };

  const sparseBanner = sparse
    ? `<div class="mb-3 rounded-lg border border-amber-200/80 bg-amber-50/90 px-3 py-2 text-xs leading-relaxed text-amber-950 dark:border-amber-900/50 dark:bg-amber-950/25 dark:text-amber-100">Few structured skill labels were detected from the resume file. Additional capability themes were inferred from roles, bullets, and certifications where possible.</div>`
    : "";

  const categoryLabels = {
    technical: "Technical skills",
    tools: "Tools",
    frameworks: "Frameworks",
    languages: "Languages",
    soft: "Soft skills",
    design: "Design",
    designUx: "Design / UX",
    businessOps: "Business / operations",
    businessOperations: "Business / operations",
    customerSupport: "Customer support",
    projectManagement: "Project management",
    programmingLanguages: "Programming languages",
    databases: "Databases",
    cloudPlatforms: "Cloud platforms",
    devops: "DevOps",
    testing: "Testing",
    methodologies: "Methodologies",
    technicalSkills: "Technical skills",
    softSkills: "Soft skills",
    coreCompetencies: "Core competencies",
    other: "Other",
  };

  // Build sections for all categories that have data
  const sections = Object.entries(categoryLabels)
    .filter(([key]) => {
      const catData = byCategory[key];
      return Array.isArray(catData) && catData.length > 0;
    })
    .map(([key, label]) => `
      <div class="mb-4 last:mb-0">
        <p class="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">${esc(label)}</p>
        <div class="flex flex-wrap gap-1.5">
          ${byCategory[key].map((skill) => {
            const low = confFor(skill) < 0.8;
            const cls = low
              ? "inline-block rounded-full border border-amber-200/80 bg-amber-50/80 px-3 py-1 text-xs font-semibold text-amber-950 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-100"
              : "inline-block rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-800 dark:bg-blue-950/60 dark:text-blue-200";
            return `<span class="${cls}">${esc(safeText(skill))}${low ? " ·" : ""}</span>`;
          }).join("")}
        </div>
      </div>`).join("");

  // Also include any categories not in our label map
  const otherCategories = Object.keys(byCategory).filter(key => !categoryLabels[key]);
  const otherSections = otherCategories.map(key => {
    const catData = byCategory[key];
    if (!Array.isArray(catData) || catData.length === 0) return "";
    const label = key.charAt(0).toUpperCase() + key.slice(1).replace(/([A-Z])/g, ' $1');
    return `
      <div class="mb-4 last:mb-0">
        <p class="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">${esc(label)}</p>
        <div class="flex flex-wrap gap-1.5">
          ${catData.map((skill) => {
            const low = confFor(skill) < 0.8;
            const cls = low
              ? "inline-block rounded-full border border-amber-200/80 bg-amber-50/80 px-3 py-1 text-xs font-semibold text-amber-950 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-100"
              : "inline-block rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-800 dark:bg-blue-950/60 dark:text-blue-200";
            return `<span class="${cls}">${esc(safeText(skill))}${low ? " ·" : ""}</span>`;
          }).join("")}
        </div>
      </div>`;
  }).join("");

  const allSections = sections + otherSections;
  const body = allSections || renderFlatSkills(flat);
  if (!body && sparse) return sparseBanner;
  return sparseBanner + body;
}

function renderFlatSkills(skills) {
  if (!skills.length) return "";
  return `
    <div class="flex flex-wrap gap-1.5">
      ${skills.map((skill) => `
        <span class="inline-block rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-800 dark:bg-blue-950/60 dark:text-blue-200">${esc(skill)}</span>`).join("")}
    </div>
  `;
}

// ─── Suggested roles ──────────────────────────────────────────────────────────

export function renderSuggestedRoles(displayData) {
  const roles = (displayData?.suggestedRolesBasedOnResume || [])
    .map(normalizeRoleSuggestion)
    .filter(Boolean);
  
  if (roles.length === 0) return "";

  // Sort roles by fit score if available, otherwise keep original order
  const sortedRoles = roles.sort((a, b) => {
    const scoreA = a.fitScore || a.score || 0;
    const scoreB = b.fitScore || b.score || 0;
    return scoreB - scoreA;
  });

  return `
    <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      ${sortedRoles.slice(0, 8).map((role) => renderRoleCard(role)).join("")}
    </div>
  `;
}

function renderRoleCard(role) {
  const title = renderRoleLabel(role);
  const fitReason = safeText(role.fitReason || role.description || role.whyItMatches);
  const careerRelevance = safeText(role.careerPathRelevance || role.relevance);
  const matchingSkills = Array.isArray(role.matchingSkills || role.matchedSkills)
    ? (role.matchingSkills || role.matchedSkills)
    : Array.isArray(role.requiredSkills)
      ? role.requiredSkills
    : [];
  const fitScore = role.fitScore || role.score;
  const industry = safeText(role.industry || role.sector);
  const growthPotential = safeText(role.growthPotential || role.outlook);

  // Convert score to qualitative label
  const getFitLabel = (score) => {
    if (score >= 75) return "Strong Match";
    if (score >= 50) return "Good Match";
    return "Potential Match";
  };

  const fitLabel = fitScore ? getFitLabel(fitScore) : "";
  const fitBadgeColor = fitScore >= 75 ? "bg-emerald-200 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200" : fitScore >= 50 ? "bg-amber-200 text-amber-800 dark:bg-amber-900 dark:text-amber-200" : "bg-slate-200 text-slate-800 dark:bg-slate-900 dark:text-slate-200";

  return `
    <article class="group flex flex-col rounded-xl border border-amber-200 bg-amber-50 p-4 shadow-sm transition hover:shadow-md hover:border-amber-300 focus-within:ring-2 focus-within:ring-amber-500 dark:border-amber-800 dark:bg-amber-950/30 dark:hover:border-amber-700">
      <div class="flex items-start justify-between gap-2 mb-2">
        <h5 class="text-sm font-bold text-amber-950 dark:text-amber-100 group-hover:text-amber-800 dark:group-hover:text-amber-50 transition">${esc(title)}</h5>
        ${fitLabel ? `<span class="shrink-0 rounded-full ${fitBadgeColor} px-2 py-0.5 text-xs font-bold">${esc(fitLabel)}</span>` : ""}
      </div>
      ${industry ? `<p class="text-xs font-medium text-amber-700 dark:text-amber-300 mb-2">${esc(industry)}</p>` : ""}
      ${fitReason ? `<p class="mt-2 text-sm leading-relaxed text-amber-900 dark:text-amber-200">${esc(fitReason)}</p>` : ""}
      ${careerRelevance ? `<p class="mt-2 text-xs font-medium text-amber-800 dark:text-amber-300">${esc(careerRelevance)}</p>` : ""}
      ${growthPotential ? `<p class="mt-1 text-xs text-amber-700 dark:text-amber-400">Growth: ${esc(growthPotential)}</p>` : ""}
      ${matchingSkills.length > 0 ? `
        <div class="mt-3 flex flex-wrap gap-1.5">
          ${matchingSkills.slice(0, 6).map((skill) => `
            <span class="rounded-full bg-white/80 px-2.5 py-0.5 text-xs font-semibold text-amber-800 dark:bg-slate-900 dark:text-amber-200">${esc(safeText(skill))}</span>`).join("")}
        </div>` : ""}
      <button type="button" data-analyze-role="${esc(title)}" class="mt-4 inline-flex min-h-9 items-center justify-center rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-amber-700 focus:outline-none focus:ring-2 focus:ring-amber-500 dark:bg-amber-500 dark:hover:bg-amber-400">
        Analyze this role
      </button>
    </article>
  `;
}

// ─── Suggested jobs ───────────────────────────────────────────────────────────

/**
 * Renders all job cards. The first 3 are visible; the rest start hidden.
 * mlUi.js wires the Show More / Show Less toggle button.
 * Never shows fake company names.
 */
export function renderSuggestedJobs(displayData) {
  const jobs = displayData?.suggestedJobsBasedOnSkills || [];
  if (jobs.length === 0) return "";

  return jobs
    .map((job, index) => renderJobCard(job, index))
    .join("");
}

function renderJobCard(job, index = 0) {
  const title = safeText(job.jobTitle || job.title);
  const family = safeText(job.jobFamily || job.companyType);
  const level = safeText(job.seniorityLevel || job.level);
  const why = safeText(job.whyItMatches);
  const skills = Array.isArray(job.skillsUsed)
    ? job.skillsUsed
    : Array.isArray(job.requiredSkills)
      ? job.requiredSkills
      : [];
  const missing = Array.isArray(job.missingSkills) ? job.missingSkills : [];
  const matchLevel = safeText(job.matchLevel || job.fitLevel);

  if (!title) return "";

  // Cards beyond index 2 (i.e. 4th job onward) start hidden
  const hiddenClass = index >= 3 ? ' data-job-extra="true" hidden' : "";

  return `
    <button type="button" class="block w-full rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-left transition hover:border-emerald-300 hover:bg-emerald-100 focus:outline-none focus:ring-2 focus:ring-emerald-500 dark:border-emerald-900 dark:bg-emerald-950/20 dark:hover:bg-emerald-950/40"${hiddenClass} data-suggested-job-index="${index}">
      <p class="text-base font-bold text-emerald-900 dark:text-emerald-100">${esc(title)}</p>
      <div class="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-emerald-700 dark:text-emerald-400">
        ${family ? `<span>Family: <strong>${esc(family)}</strong></span>` : ""}
        ${level ? `<span>Level: <strong>${esc(level)}</strong></span>` : ""}
        ${matchLevel ? `<span>Match: <strong>${esc(matchLevel)}</strong></span>` : ""}
      </div>
      ${why ? `<p class="mt-2 text-sm leading-relaxed text-emerald-800 dark:text-emerald-200">${esc(why)}</p>` : ""}
      ${skills.length > 0 ? `
        <p class="mt-3 text-[10px] font-bold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">Relevant skills</p>
        <div class="mt-2 flex flex-wrap gap-1.5">
          ${skills.slice(0, 6).map((s) => `
            <span class="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-200">${esc(safeText(s))}</span>`).join("")}
        </div>` : ""}
      ${missing.length > 0 ? `
        <p class="mt-3 text-[10px] font-bold uppercase tracking-wide text-red-700 dark:text-red-300">Upskill signals</p>
        <div class="mt-2 flex flex-wrap gap-1.5">
          ${missing.slice(0, 5).map((s) => `
            <span class="rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-medium text-red-700 dark:bg-red-950/40 dark:text-red-300">${esc(safeText(s))}</span>`).join("")}
        </div>` : ""}
      <span data-analyze-role="${esc(title)}" class="mt-4 inline-flex min-h-9 items-center justify-center rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-500 dark:bg-emerald-500 dark:hover:bg-emerald-400">
        Analyze this role
      </span>
    </button>
  `;
}

// ─── Resume improvement insights ─────────────────────────────────────────────

export function renderResumeImprovementInsights(displayData) {
  const insights = displayData?.resumeImprovementInsights || [];
  if (insights.length === 0) return "";

  return `
    <ul class="space-y-3">
      ${insights.map((insight) => `
        <li class="flex items-start gap-3 rounded-xl border border-orange-200 bg-orange-50 p-4 text-sm shadow-sm dark:border-orange-900 dark:bg-orange-950/30">
          <span class="mt-0.5 shrink-0 text-orange-500 dark:text-orange-400">→</span>
          <span class="text-orange-900 dark:text-orange-200 leading-relaxed">${esc(safeText(insight))}</span>
        </li>`).join("")}
    </ul>
  `;
}

// ─── Target role fit ──────────────────────────────────────────────────────────

export function renderTargetRoleFit(result) {
  if (!result) {
    return `<div class="text-sm text-slate-600 dark:text-slate-400">No analysis available.</div>`;
  }

  // Convert numeric score to qualitative assessment
  const getQualitativeFit = (score) => {
    if (score >= 75) return "Strong fit";
    if (score >= 50) return "Moderate fit";
    return "Needs improvement";
  };

  const fitLevel = result.fitLevel || getQualitativeFit(result.fitScore || 50);

  const fitColor =
    result.fitScore >= 75
      ? "text-emerald-600 dark:text-emerald-400"
      : result.fitScore >= 50
        ? "text-amber-600 dark:text-amber-400"
        : "text-red-600 dark:text-red-400";

  const fitBadgeColor =
    result.fitScore >= 75
      ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200"
      : result.fitScore >= 50
        ? "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200"
        : "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-200";

  return `
    <div class="space-y-4">
      <div class="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-950">
        <div class="flex items-center justify-between gap-4">
          <div>
            <p class="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">Fit for</p>
            <h4 class="mt-0.5 text-lg font-bold text-slate-900 dark:text-white">${esc(result.targetRole || "Unknown Role")}</h4>
          </div>
          <span class="rounded-full px-3 py-1 text-sm font-bold ${fitBadgeColor}">${esc(fitLevel)}</span>
        </div>
      </div>

      ${result.whyFits?.length > 0 ? `
        <div>
          <h5 class="mb-2 text-sm font-bold text-slate-900 dark:text-white">Why you fit</h5>
          <ul class="space-y-1">
            ${result.whyFits.map((w) => `<li class="text-sm text-slate-700 dark:text-slate-300">• ${esc(w)}</li>`).join("")}
          </ul>
        </div>` : ""}

      ${result.matchingSkills?.length > 0 ? `
        <div>
          <h5 class="mb-2 text-sm font-bold text-slate-900 dark:text-white">Matching Skills</h5>
          <div class="flex flex-wrap gap-1.5">
            ${result.matchingSkills.slice(0, 8).map((s) => `
              <span class="inline-block rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">${esc(safeText(s))}</span>`).join("")}
          </div>
        </div>` : ""}

      ${result.gaps?.length > 0 ? `
        <div>
          <h5 class="mb-2 text-sm font-bold text-slate-900 dark:text-white">Skill Gaps</h5>
          <div class="flex flex-wrap gap-1.5">
            ${result.gaps.slice(0, 6).map((g) => `
              <span class="inline-block rounded-full bg-red-50 px-3 py-1 text-xs font-semibold text-red-700 dark:bg-red-950/40 dark:text-red-300">${esc(safeText(g))}</span>`).join("")}
          </div>
        </div>` : ""}

      ${result.improvementTips?.length > 0 ? `
        <div>
          <h5 class="mb-2 text-sm font-bold text-slate-900 dark:text-white">Improvement Tips</h5>
          <ul class="space-y-2">
            ${result.improvementTips.map((tip) => `
              <li class="flex gap-2 rounded-xl bg-blue-50 p-3 text-xs dark:bg-blue-950/20">
                <span class="shrink-0 font-bold text-blue-600 dark:text-blue-400">→</span>
                <span class="text-blue-900 dark:text-blue-200">${esc(safeText(tip))}</span>
              </li>`).join("")}
          </ul>
        </div>` : ""}
    </div>
  `;
}

// ─── Job fit modal (detailed analysis) ───────────────────────────────────────────

/**
 * Renders a detailed job fit analysis modal/panel for a clicked suggested job.
 * Shows why they fit, resume improvements, current weaknesses, and recommended training.
 */
export function renderJobFitModal(fitAnalysis) {
  if (!fitAnalysis) return "";

  const { job, whyTheyFit, resumeImprovements, currentWeaknesses, recommendedTraining, relevantCertifications, fitScore, careerTransition } = fitAnalysis;

  return `
    <div class="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" id="jobFitModalOverlay">
      <div class="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900">
        <!-- Header -->
        <div class="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900">
          <div>
            <h3 class="text-lg font-bold text-slate-900 dark:text-white">${esc(job.title)}</h3>
            <p class="text-sm text-slate-600 dark:text-slate-400">${esc(job.company)}${job.level ? ` • ${esc(job.level)}` : ""}</p>
          </div>
          <button onclick="closeJobFitModal()" class="rounded-lg border border-slate-300 bg-slate-100 p-2 hover:bg-slate-200 dark:border-slate-600 dark:bg-slate-800 dark:hover:bg-slate-700">
            <svg class="h-5 w-5 text-slate-600 dark:text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path>
            </svg>
          </button>
        </div>

        <!-- Fit Score Banner -->
        <div class="border-b border-slate-200 bg-gradient-to-r from-blue-50 to-indigo-50 p-4 dark:border-slate-700 dark:from-blue-950/30 dark:to-indigo-950/30">
          <div class="flex items-center justify-between">
            <div>
              <p class="text-sm font-semibold text-slate-700 dark:text-slate-300">Overall Fit Score</p>
              <p class="text-xs text-slate-600 dark:text-slate-400">${careerTransition?.isTransition ? `${esc(careerTransition.type)}: ${esc(careerTransition.analysis)}` : ""}</p>
            </div>
            <div class="text-3xl font-extrabold text-blue-600 dark:text-blue-400">${fitScore}%</div>
          </div>
        </div>

        <!-- Content -->
        <div class="space-y-6 p-4">
          ${renderWhyTheyFitSection(whyTheyFit)}
          ${renderResumeImprovementsSection(resumeImprovements)}
          ${renderCurrentWeaknessesSection(currentWeaknesses)}
          ${renderRecommendedTrainingSection(recommendedTraining)}
          ${renderRelevantCertificationsSection(relevantCertifications)}
        </div>

        <!-- Footer -->
        <div class="sticky bottom-0 border-t border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900">
          <button onclick="closeJobFitModal()" class="w-full rounded-xl bg-blue-600 px-4 py-3 text-sm font-bold text-white hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-400">
            Close
          </button>
        </div>
      </div>
    </div>
  `;
}

function renderWhyTheyFitSection(whyTheyFit) {
  if (!whyTheyFit || whyTheyFit.length === 0) return "";

  return `
    <div class="rounded-xl border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-800 dark:bg-emerald-950/30">
      <h4 class="mb-3 text-sm font-bold text-emerald-900 dark:text-emerald-100">Why You Fit</h4>
      ${whyTheyFit.map(category => `
        <div class="mb-3 last:mb-0">
          <p class="mb-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300">${esc(category.category)}</p>
          <ul class="space-y-1">
            ${category.items.map(item => `
              <li class="flex items-start gap-2 text-sm text-emerald-800 dark:text-emerald-200">
                <span class="mt-0.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500"></span>
                <span>${esc(item)}</span>
              </li>
            `).join("")}
          </ul>
        </div>
      `).join("")}
    </div>
  `;
}

function renderResumeImprovementsSection(resumeImprovements) {
  if (!resumeImprovements || resumeImprovements.length === 0) return "";

  return `
    <div class="rounded-xl border border-amber-200 bg-amber-50 p-4 dark:border-amber-800 dark:bg-amber-950/30">
      <h4 class="mb-3 text-sm font-bold text-amber-900 dark:text-amber-100">Resume Improvements</h4>
      ${resumeImprovements.map(category => `
        <div class="mb-3 last:mb-0">
          <p class="mb-1 text-xs font-semibold text-amber-700 dark:text-amber-300">${esc(category.category)}</p>
          <ul class="space-y-1">
            ${category.items.map(item => `
              <li class="flex items-start gap-2 text-sm text-amber-800 dark:text-amber-200">
                <span class="mt-0.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500"></span>
                <span>${esc(item)}</span>
              </li>
            `).join("")}
          </ul>
        </div>
      `).join("")}
    </div>
  `;
}

function renderCurrentWeaknessesSection(currentWeaknesses) {
  if (!currentWeaknesses || currentWeaknesses.length === 0) return "";

  return `
    <div class="rounded-xl border border-red-200 bg-red-50 p-4 dark:border-red-800 dark:bg-red-950/30">
      <h4 class="mb-3 text-sm font-bold text-red-900 dark:text-red-100">Current Weaknesses</h4>
      ${currentWeaknesses.map(category => `
        <div class="mb-3 last:mb-0">
          <p class="mb-1 text-xs font-semibold text-red-700 dark:text-red-300">${esc(category.category)}</p>
          <ul class="space-y-1">
            ${category.items.map(item => `
              <li class="flex items-start gap-2 text-sm text-red-800 dark:text-red-200">
                <span class="mt-0.5 h-1.5 w-1.5 shrink-0 rounded-full bg-red-500"></span>
                <span>${esc(item)}</span>
              </li>
            `).join("")}
          </ul>
        </div>
      `).join("")}
    </div>
  `;
}

function renderRecommendedTrainingSection(recommendedTraining) {
  if (!recommendedTraining || recommendedTraining.length === 0) return "";

  return `
    <div class="rounded-xl border border-blue-200 bg-blue-50 p-4 dark:border-blue-800 dark:bg-blue-950/30">
      <h4 class="mb-3 text-sm font-bold text-blue-900 dark:text-blue-100">Recommended Training</h4>
      ${recommendedTraining.map(category => `
        <div class="mb-3 last:mb-0">
          <p class="mb-1 text-xs font-semibold text-blue-700 dark:text-blue-300">${esc(category.category)}</p>
          <ul class="space-y-1">
            ${category.items.map(item => `
              <li class="text-sm text-blue-800 dark:text-blue-200">
                <span class="font-medium">${esc(item.name)}</span>
                <span class="text-xs text-blue-600 dark:text-blue-400"> • ${esc(item.provider)} • ${esc(item.duration)}</span>
              </li>
            `).join("")}
          </ul>
        </div>
      `).join("")}
    </div>
  `;
}

function renderRelevantCertificationsSection(relevantCertifications) {
  if (!relevantCertifications || !relevantCertifications.items || relevantCertifications.items.length === 0) return "";

  return `
    <div class="rounded-xl border border-purple-200 bg-purple-50 p-4 dark:border-purple-800 dark:bg-purple-950/30">
      <h4 class="mb-3 text-sm font-bold text-purple-900 dark:text-purple-100">${esc(relevantCertifications.title)}</h4>
      <ul class="space-y-1">
        ${relevantCertifications.items.map(cert => `
          <li class="flex items-start gap-2 text-sm text-purple-800 dark:text-purple-200">
            <span class="mt-0.5 h-1.5 w-1.5 shrink-0 rounded-full bg-purple-500"></span>
            <span>${esc(cert)}</span>
          </li>
        `).join("")}
      </ul>
    </div>
  `;
}

// ─── Canonical career intelligence renderers ──────────────────────────────────

/**
 * Renders resume health / confidence scores from the canonical model.
 */
export function renderResumeHealth(canonical) {
  if (!canonical?.confidence) return "";
  const c = canonical.confidence;
  const source = canonical.source === "groq" ? "AI-Powered (Groq)" : "Local Analysis";
  const sourceColor = canonical.source === "groq"
    ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200"
    : "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200";

  const bar = (label, score) => {
    const pct = Math.round(score * 100);
    const color = pct >= 70 ? "bg-emerald-500" : pct >= 40 ? "bg-amber-500" : "bg-red-400";
    return `
      <div class="flex items-center gap-3">
        <span class="w-28 shrink-0 text-xs font-medium text-slate-600 dark:text-slate-400">${esc(label)}</span>
        <div class="flex-1 h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
          <div class="h-full rounded-full ${color} transition-all duration-500" style="width:${pct}%"></div>
        </div>
        <span class="w-10 text-right text-xs font-bold text-slate-700 dark:text-slate-300">${pct}%</span>
      </div>`;
  };

  return `
    <div class="space-y-4">
      <div class="flex items-center gap-2">
        <span class="rounded-full ${sourceColor} px-3 py-1 text-xs font-bold">${esc(source)}</span>
        <span class="text-xs text-slate-500 dark:text-slate-400">Analyzed ${new Date(canonical.analyzedAt).toLocaleDateString()}</span>
      </div>
      <div class="space-y-2.5">
        ${bar("Overall", c.overall)}
        ${bar("Profile", c.profile)}
        ${bar("Experience", c.experience)}
        ${bar("Skills", c.skills)}
        ${bar("Certifications", c.certifications)}
        ${bar("Career Intel", c.careerIntelligence)}
      </div>
    </div>`;
}

/**
 * Renders strengths from canonical.careerIntelligence.strengths
 */
export function renderStrengthsSection(strengths) {
  if (!Array.isArray(strengths) || strengths.length === 0) return "";
  return `
    <div class="space-y-3">
      ${strengths.map(s => `
        <div class="flex items-start gap-3 rounded-xl border border-emerald-100 bg-emerald-50/50 p-3 dark:border-emerald-900/50 dark:bg-emerald-950/20">
          <span class="mt-0.5 h-2 w-2 shrink-0 rounded-full bg-emerald-500"></span>
          <div class="min-w-0">
            <p class="text-sm font-semibold text-emerald-900 dark:text-emerald-100">${esc(s.signal)}</p>
            ${s.evidence ? `<p class="mt-0.5 text-xs text-emerald-700 dark:text-emerald-300">${esc(s.evidence)}</p>` : ""}
            ${s.category ? `<span class="mt-1 inline-block rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200">${esc(s.category)}</span>` : ""}
          </div>
        </div>`).join("")}
    </div>`;
}

/**
 * Renders gaps from canonical.careerIntelligence.gaps
 */
export function renderGapsSection(gaps) {
  if (!Array.isArray(gaps) || gaps.length === 0) return "";
  return `
    <div class="space-y-3">
      ${gaps.map(g => `
        <div class="flex items-start gap-3 rounded-xl border border-amber-100 bg-amber-50/50 p-3 dark:border-amber-900/50 dark:bg-amber-950/20">
          <span class="mt-0.5 h-2 w-2 shrink-0 rounded-full bg-amber-500"></span>
          <div class="min-w-0">
            <p class="text-sm font-semibold text-amber-900 dark:text-amber-100">${esc(g.signal)}</p>
            ${g.impact ? `<p class="mt-0.5 text-xs text-amber-700 dark:text-amber-300">${esc(g.impact)}</p>` : ""}
          </div>
        </div>`).join("")}
    </div>`;
}

/**
 * Renders upskill recommendations from canonical.careerIntelligence.upskillRecommendations
 */
export function renderUpskillSection(upskill) {
  if (!Array.isArray(upskill) || upskill.length === 0) return "";

  const priorityColor = (p) => {
    if (p === "High") return "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-200";
    if (p === "Medium") return "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200";
    return "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300";
  };

  return `
    <div class="grid gap-3 sm:grid-cols-2">
      ${upskill.map(u => `
        <div class="rounded-xl border border-violet-100 bg-violet-50/30 p-4 dark:border-violet-900/50 dark:bg-violet-950/15">
          <div class="flex items-start justify-between gap-2 mb-1">
            <p class="text-sm font-bold text-violet-900 dark:text-violet-100">${esc(u.skill)}</p>
            <span class="shrink-0 rounded-full ${priorityColor(u.priority)} px-2 py-0.5 text-[10px] font-bold uppercase">${esc(u.priority)}</span>
          </div>
          ${u.reason ? `<p class="text-xs text-violet-700 dark:text-violet-300">${esc(u.reason)}</p>` : ""}
          ${u.relatedTargetRoles?.length ? `
            <div class="mt-2 flex flex-wrap gap-1">
              ${u.relatedTargetRoles.slice(0, 3).map(r => `<span class="rounded-full bg-violet-100 px-2 py-0.5 text-[10px] font-medium text-violet-800 dark:bg-violet-900 dark:text-violet-200">${esc(r)}</span>`).join("")}
            </div>` : ""}
        </div>`).join("")}
    </div>`;
}

/**
 * Renders resume feedback from canonical.careerIntelligence.resumeFeedback
 */
export function renderResumeFeedbackSection(feedback) {
  if (!Array.isArray(feedback) || feedback.length === 0) return "";

  const priorityIcon = (p) => {
    if (p === "High") return "🔴";
    if (p === "Medium") return "🟡";
    return "🟢";
  };

  return `
    <ul class="space-y-3">
      ${feedback.map(f => `
        <li class="flex items-start gap-3 rounded-xl border border-orange-100 bg-orange-50/50 p-4 dark:border-orange-900/50 dark:bg-orange-950/20">
          <span class="mt-0.5 shrink-0 text-sm">${priorityIcon(f.priority)}</span>
          <div class="min-w-0">
            <span class="text-[10px] font-bold uppercase tracking-wide text-orange-600 dark:text-orange-400">${esc(f.category)}</span>
            <p class="mt-0.5 text-sm leading-relaxed text-orange-900 dark:text-orange-200">${esc(f.feedback)}</p>
          </div>
        </li>`).join("")}
    </ul>`;
}

/**
 * Renders career roadmap from canonical.careerIntelligence.careerRoadmap
 */
export function renderCareerRoadmapSection(roadmap) {
  if (!roadmap || (!roadmap.currentLevel && !roadmap.nextLevel)) return "";

  const levelBadge = (label, level, color) => level ? `
    <div class="flex flex-col items-center gap-1">
      <span class="text-[10px] font-bold uppercase tracking-wide ${color}">${esc(label)}</span>
      <span class="rounded-full bg-blue-100 px-3 py-1 text-xs font-bold text-blue-800 dark:bg-blue-950 dark:text-blue-200">${esc(level)}</span>
    </div>` : "";

  const stepsList = (title, steps) => {
    if (!Array.isArray(steps) || steps.length === 0) return "";
    return `
      <div class="mt-4">
        <p class="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">${esc(title)}</p>
        <ul class="space-y-1.5">
          ${steps.map(s => `
            <li class="flex items-start gap-2 text-sm text-slate-700 dark:text-slate-300">
              <span class="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-blue-500"></span>
              <span>${esc(s)}</span>
            </li>`).join("")}
        </ul>
      </div>`;
  };

  return `
    <div class="space-y-4">
      <div class="flex items-center justify-around gap-4 rounded-xl bg-blue-50/50 p-4 dark:bg-blue-950/20">
        ${levelBadge("Current", roadmap.currentLevel, "text-slate-500 dark:text-slate-400")}
        ${roadmap.nextLevel ? `<span class="text-blue-400 dark:text-blue-600">→</span>` : ""}
        ${levelBadge("Next", roadmap.nextLevel, "text-blue-600 dark:text-blue-400")}
        ${roadmap.targetLevel ? `<span class="text-blue-400 dark:text-blue-600">→</span>` : ""}
        ${levelBadge("Target", roadmap.targetLevel, "text-emerald-600 dark:text-emerald-400")}
      </div>
      ${roadmap.timelineEstimate ? `<p class="text-xs text-center text-slate-500 dark:text-slate-400">Estimated timeline: <strong>${esc(roadmap.timelineEstimate)}</strong></p>` : ""}
      ${stepsList("Steps to Next Level", roadmap.stepsToNextLevel)}
      ${stepsList("Steps to Target Level", roadmap.stepsToTargetLevel)}
      ${roadmap.keySkillsToDevelop?.length ? `
        <div class="mt-3 flex flex-wrap gap-1.5">
          ${roadmap.keySkillsToDevelop.map(s => `<span class="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-800 dark:bg-blue-950/60 dark:text-blue-200">${esc(s)}</span>`).join("")}
        </div>` : ""}
    </div>`;
}

// ─── Utility ──────────────────────────────────────────────────────────────────

/** Escapes HTML special characters */
function esc(text) {
  const map = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" };
  return String(text || "").replace(/[&<>"']/g, (m) => map[m]);
}

