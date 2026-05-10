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
 * Renders the profile card.
 * Only shows: name, headline, contact info, summary, years of experience, seniority.
 * Does NOT show responsibilities, metrics, KPIs, projects, or raw resume text.
 */
export function renderProfileCard(displayData) {
  const p = displayData?.profile;
  if (!p) return "";

  const name = p.name || "";
  const headline = p.headline || "";
  const summary = p.summary || "";
  const email = p.email || "";
  const phone = p.phone || "";
  const location = p.location || "";
  const portfolio = p.portfolio || "";
  const years = p.years || "";
  const seniority = p.seniority || "";

  if (!name && !headline && !summary) return "";

  return `
    <div class="space-y-4">
      <div class="flex flex-col gap-1">
        ${name ? `<h3 class="text-xl font-bold text-slate-900 dark:text-white">${esc(name)}</h3>` : ""}
        ${headline ? `<p class="text-sm font-medium text-blue-600 dark:text-blue-400">${esc(headline)}</p>` : ""}
        ${(years || seniority) ? `
          <div class="flex flex-wrap gap-2 mt-1">
            ${seniority ? `<span class="inline-block rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">${esc(seniority)}</span>` : ""}
            ${years ? `<span class="inline-block rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">${esc(years)} experience</span>` : ""}
          </div>` : ""}
      </div>

      ${summary ? `
        <div class="rounded-lg bg-slate-50 p-3 dark:bg-slate-950/60">
          <p class="text-sm leading-relaxed text-slate-700 dark:text-slate-300">${esc(summary)}</p>
        </div>` : ""}

      <div class="grid gap-1 text-sm text-slate-600 dark:text-slate-400">
        ${email ? `<div class="flex items-center gap-2"><span class="font-medium text-slate-700 dark:text-slate-300">Email</span><span>${esc(email)}</span></div>` : ""}
        ${phone ? `<div class="flex items-center gap-2"><span class="font-medium text-slate-700 dark:text-slate-300">Phone</span><span>${esc(phone)}</span></div>` : ""}
        ${location ? `<div class="flex items-center gap-2"><span class="font-medium text-slate-700 dark:text-slate-300">Location</span><span>${esc(location)}</span></div>` : ""}
        ${portfolio ? `<div class="flex items-center gap-2"><span class="font-medium text-slate-700 dark:text-slate-300">Portfolio</span><a href="${esc(portfolio)}" target="_blank" rel="noopener" class="text-blue-600 hover:underline dark:text-blue-400 truncate">${esc(portfolio)}</a></div>` : ""}
      </div>
    </div>
  `;
}

// ─── Experience section ───────────────────────────────────────────────────────

/**
 * Renders experience cards with pagination.
 * Each card shows: job title, company, dates, description, achievements.
 * Never renders "Unknown Title" or "Unknown Company" cards.
 * Max 2 items per page.
 */
export function renderExperienceSection(displayData, page = 1) {
  const experience = displayData?.experience || [];
  const ITEMS_PER_PAGE = 2;
  const totalPages = Math.max(1, Math.ceil(experience.length / ITEMS_PER_PAGE));
  const currentPage = Math.max(1, Math.min(page, totalPages));
  const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
  const pageItems = experience.slice(startIndex, startIndex + ITEMS_PER_PAGE);

  if (experience.length === 0) {
    return { html: "", currentPage: 1, totalPages: 1, pageText: "" };
  }

  const html = `
    <div class="space-y-4">
      ${pageItems.map((exp) => renderExperienceCard(exp)).join("")}
    </div>
  `;

  return {
    html,
    currentPage,
    totalPages,
    pageText: totalPages > 1 ? `${currentPage} of ${totalPages}` : "",
  };
}

function renderExperienceCard(exp) {
  const title = safeText(exp.jobTitle);
  const company = safeText(exp.company);
  const dates = safeText(exp.employmentDates);
  // description may be a string or an object — safeText handles both
  const description = safeText(exp.description);
  // achievements and responsibilities may be arrays of strings OR arrays of objects
  const achievements = Array.isArray(exp.achievements) ? exp.achievements : [];
  const responsibilities = Array.isArray(exp.responsibilities) ? exp.responsibilities : [];
  const technologies = Array.isArray(exp.technologies) ? exp.technologies : [];

  // Combine achievements + responsibilities for display (achievements first)
  const bulletItems = [...achievements, ...responsibilities];

  // Skip cards with no meaningful content
  if (!title && !company) return "";

  return `
    <div class="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-900">
      <div class="flex flex-col gap-0.5 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
        <div class="min-w-0">
          ${title ? `<h4 class="font-bold text-slate-900 dark:text-white">${esc(title)}</h4>` : ""}
          ${company ? `<p class="text-sm font-medium text-blue-600 dark:text-blue-400">${esc(company)}</p>` : ""}
        </div>
        ${dates ? `<span class="shrink-0 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-400">${esc(dates)}</span>` : ""}
      </div>
      ${description ? `<p class="mt-2 text-sm leading-relaxed text-slate-700 dark:text-slate-300">${esc(description)}</p>` : ""}
      ${renderBulletList(bulletItems, 4)}
      ${renderTechPills(technologies, 6)}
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
  const institution = edu.institution || "";
  const degree = edu.degree || "";
  const field = edu.fieldOfStudy || "";
  const date = edu.graduationDate || "";

  if (!institution && !degree) return "";

  const degreeDisplay = [degree, field].filter(Boolean).join(" in ");

  return `
    <div class="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-900">
      <div class="flex flex-col gap-0.5 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
        <div class="min-w-0">
          ${institution ? `<h4 class="font-bold text-slate-900 dark:text-white">${esc(institution)}</h4>` : ""}
          ${degreeDisplay ? `<p class="text-sm text-slate-600 dark:text-slate-400">${esc(degreeDisplay)}</p>` : ""}
        </div>
        ${date ? `<span class="shrink-0 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-400">${esc(date)}</span>` : ""}
      </div>
    </div>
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
  const name = cert.name || "";
  const issuer = cert.issuer || "";
  const date = cert.date || "";

  if (!name) return "";

  return `
    <div class="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-900">
      <div class="flex flex-col gap-0.5 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
        <div class="min-w-0">
          <h4 class="font-bold text-slate-900 dark:text-white">${esc(name)}</h4>
          ${issuer ? `<p class="text-sm text-slate-600 dark:text-slate-400">${esc(issuer)}</p>` : ""}
        </div>
        ${date ? `<span class="shrink-0 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-400">${esc(date)}</span>` : ""}
      </div>
    </div>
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
  const name = safeText(proj.name);
  const description = safeText(proj.description);
  const technologies = Array.isArray(proj.technologies) ? proj.technologies : [];

  if (!name) return "";

  return `
    <div class="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-900">
      <h4 class="font-bold text-slate-900 dark:text-white">${esc(name)}</h4>
      ${description ? `<p class="mt-1 text-sm leading-relaxed text-slate-700 dark:text-slate-300">${esc(description)}</p>` : ""}
      ${renderTechPills(technologies, 6)}
    </div>
  `;
}

// ─── Skills section ───────────────────────────────────────────────────────────

/**
 * Renders skills grouped by category.
 * Falls back to flat pill list if no category data.
 */
export function renderSkillsSection(displayData) {
  const byCategory = displayData?.skillsByCategory || {};
  const flat = displayData?.skills || [];

  const hasCategoryData = Object.values(byCategory).some(
    (arr) => Array.isArray(arr) && arr.length > 0,
  );

  if (!hasCategoryData && flat.length === 0) return "";

  if (!hasCategoryData) return renderFlatSkills(flat);

  const categoryLabels = {
    technical: "Technical",
    tools: "Tools",
    frameworks: "Frameworks",
    languages: "Languages",
    soft: "Soft Skills",
    design: "Design",
  };

  const sections = Object.entries(categoryLabels)
    .filter(([key]) => byCategory[key]?.length > 0)
    .map(([key, label]) => `
      <div>
        <p class="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">${esc(label)}</p>
        <div class="flex flex-wrap gap-1.5">
          ${byCategory[key].map((skill) => `
            <span class="inline-block rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-800 dark:bg-blue-950/60 dark:text-blue-200">${esc(skill)}</span>`).join("")}
        </div>
      </div>`)
    .join("");

  return sections || renderFlatSkills(flat);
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

  return `
    <div class="flex flex-wrap gap-2">
      ${roles.slice(0, 8).map((role) => `
        <span class="rounded-full border border-amber-200 bg-amber-50 px-4 py-1.5 text-sm font-semibold text-amber-900 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200">${esc(renderRoleLabel(role))}</span>`).join("")}
    </div>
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

  if (!title) return "";

  // Cards beyond index 2 (i.e. 4th job onward) start hidden
  const hiddenClass = index >= 3 ? ' data-job-extra="true" hidden' : "";

  return `
    <button type="button" class="block w-full rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-left transition hover:border-emerald-300 hover:bg-emerald-100 focus:outline-none focus:ring-2 focus:ring-emerald-500 dark:border-emerald-900 dark:bg-emerald-950/20 dark:hover:bg-emerald-950/40"${hiddenClass} data-suggested-job-index="${index}">
      <p class="text-base font-bold text-emerald-900 dark:text-emerald-100">${esc(title)}</p>
      <div class="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-emerald-700 dark:text-emerald-400">
        ${family ? `<span>Family: <strong>${esc(family)}</strong></span>` : ""}
        ${level ? `<span>Level: <strong>${esc(level)}</strong></span>` : ""}
      </div>
      ${why ? `<p class="mt-2 text-sm leading-relaxed text-emerald-800 dark:text-emerald-200">${esc(why)}</p>` : ""}
      ${skills.length > 0 ? `
        <div class="mt-2 flex flex-wrap gap-1.5">
          ${skills.slice(0, 6).map((s) => `
            <span class="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-200">${esc(safeText(s))}</span>`).join("")}
        </div>` : ""}
    </button>
  `;
}

// ─── Resume improvement insights ─────────────────────────────────────────────

export function renderResumeImprovementInsights(displayData) {
  const insights = displayData?.resumeImprovementInsights || [];
  if (insights.length === 0) return "";

  return `
    <ul class="space-y-2">
      ${insights.map((insight) => `
        <li class="flex items-start gap-3 rounded-xl bg-orange-50 p-3 text-sm dark:bg-orange-950/20">
          <span class="mt-0.5 shrink-0 text-orange-500 dark:text-orange-400">→</span>
          <span class="text-orange-900 dark:text-orange-200">${esc(insight)}</span>
        </li>`).join("")}
    </ul>
  `;
}

// ─── Target role fit ──────────────────────────────────────────────────────────

export function renderTargetRoleFit(result) {
  if (!result) {
    return empty("No analysis available.");
  }

  const scoreColor =
    result.fitScore >= 75
      ? "text-emerald-600 dark:text-emerald-400"
      : result.fitScore >= 50
        ? "text-amber-600 dark:text-amber-400"
        : "text-red-600 dark:text-red-400";

  const barColor =
    result.fitScore >= 75
      ? "bg-emerald-500"
      : result.fitScore >= 50
        ? "bg-amber-500"
        : "bg-red-500";

  return `
    <div class="space-y-5">
      <div class="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-950">
        <div class="flex items-center justify-between gap-4">
          <div>
            <p class="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">Fit for</p>
            <h4 class="mt-0.5 text-lg font-bold text-slate-900 dark:text-white">${esc(result.targetRole || "Unknown Role")}</h4>
            <p class="text-sm font-semibold ${scoreColor}">${esc(result.fitLevel || "N/A")}</p>
          </div>
          <div class="text-right">
            <p class="text-4xl font-extrabold ${scoreColor}">${result.fitScore}<span class="text-xl">%</span></p>
          </div>
        </div>
        <div class="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
          <div class="h-2 rounded-full ${barColor} transition-all duration-500" style="width: ${result.fitScore}%"></div>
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
              <span class="inline-block rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">${esc(s)}</span>`).join("")}
          </div>
        </div>` : ""}

      ${result.gaps?.length > 0 ? `
        <div>
          <h5 class="mb-2 text-sm font-bold text-slate-900 dark:text-white">Skill Gaps</h5>
          <div class="flex flex-wrap gap-1.5">
            ${result.gaps.slice(0, 6).map((g) => `
              <span class="inline-block rounded-full bg-red-50 px-3 py-1 text-xs font-semibold text-red-700 dark:bg-red-950/40 dark:text-red-300">${esc(g)}</span>`).join("")}
          </div>
        </div>` : ""}

      ${result.improvementTips?.length > 0 ? `
        <div>
          <h5 class="mb-2 text-sm font-bold text-slate-900 dark:text-white">Improvement Tips</h5>
          <ul class="space-y-2">
            ${result.improvementTips.map((tip) => `
              <li class="flex gap-2 rounded-xl bg-blue-50 p-3 text-xs dark:bg-blue-950/20">
                <span class="shrink-0 font-bold text-blue-600 dark:text-blue-400">→</span>
                <span class="text-blue-900 dark:text-blue-200">${esc(tip)}</span>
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

// ─── Utility ──────────────────────────────────────────────────────────────────

/** Escapes HTML special characters */
function esc(text) {
  const map = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" };
  return String(text || "").replace(/[&<>"']/g, (m) => map[m]);
}
