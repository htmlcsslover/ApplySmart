/**
 * mlUi.js — DOM wiring for all ML/resume sections.
 *
 * VISIBILITY RULES:
 * - On page load with no resume: ALL analysis sections are hidden.
 * - After upload + analysis: only sections with real data are revealed.
 * - Sections with no data stay hidden — no empty cards, no placeholder text.
 * - Smooth fade-in transition on reveal.
 *
 * Render order (when data exists):
 * 1. Profile
 * 2. Experience (paginated)
 * 3. Education
 * 4. Certifications
 * 5. Projects
 * 6. Skills
 * 7. Smart Career Matching (Suggested Roles, Jobs, Improvements, Fit)
 */

import {
  prepareResumeDisplayData,
  analyzeTargetRoleFit,
  analyzeJobFitDetailed,
  getCareerRoadmap,
} from "./mlService.js";
import { getCurrentStructuredResume } from "../resume/resumeStorage.js";
import { createProfileSnapshot, saveProfileSnapshot } from "../profile/profileStorage.js";
import {
  renderProfileCard,
  renderExperienceSection,
  renderEducationSection,
  renderCertificationsSection,
  renderProjectsSection,
  renderSkillsSection,
  renderSuggestedRoles,
  renderSuggestedJobs,
  renderResumeImprovementInsights,
  renderTargetRoleFit,
} from "./render.js";

let experiencePage = 1;
let latestSuggestedJobs = [];

// ─── Init ─────────────────────────────────────────────────────────────────────

export function initLocalMlUi() {
  // Wire resume-ready event
  window.addEventListener("resumeStructuredDataReady", handleResumeDataReady);

  // Target role fit button
  const analyzeFitBtn = document.getElementById("analyzeFitBtn");
  if (analyzeFitBtn) {
    analyzeFitBtn.addEventListener("click", handleAnalyzeFit);
  }

  // Experience pagination
  const prevBtn = document.getElementById("experiencePrevBtn");
  const nextBtn = document.getElementById("experienceNextBtn");
  if (prevBtn) prevBtn.addEventListener("click", () => handleExperiencePagination(-1));
  if (nextBtn) nextBtn.addEventListener("click", () => handleExperiencePagination(1));

  // Show More / Show Less for suggested jobs
  const toggleJobsBtn = document.getElementById("toggleSuggestedJobsBtn");
  if (toggleJobsBtn) {
    toggleJobsBtn.addEventListener("click", handleToggleSuggestedJobs);
  }

  const suggestedJobsBox = document.getElementById("suggestedJobsBox");
  if (suggestedJobsBox) {
    suggestedJobsBox.addEventListener("click", handleSuggestedJobClick);
  }

  const saveProfileBtn = document.getElementById("saveProfileBtn");
  if (saveProfileBtn) {
    saveProfileBtn.addEventListener("click", handleSaveProfile);
  }

  const openProfilePageBtn = document.getElementById("openProfilePageBtn");
  if (openProfilePageBtn) {
    openProfilePageBtn.addEventListener("click", () => {
      window.location.href = "profile.html";
    });
  }

  // On page load: check for saved resume and render, or ensure all hidden
  const saved = getCurrentStructuredResume();
  if (saved) {
    renderAllSections(saved);
  } else {
    hideAllSections();
  }
}

// ─── Data presence checks ─────────────────────────────────────────────────────

/** Returns true if the structured resume object exists and has any content */
export function hasStructuredResumeData() {
  return Boolean(getCurrentStructuredResume());
}

function hasProfileData(displayData) {
  const p = displayData?.profile;
  return Boolean(p && (p.name || p.headline || p.summary));
}

function hasExperienceData(displayData) {
  return Array.isArray(displayData?.experience) && displayData.experience.length > 0;
}

function hasEducationData(displayData) {
  return Array.isArray(displayData?.education) && displayData.education.length > 0;
}

function hasCertificationData(displayData) {
  return Array.isArray(displayData?.certifications) && displayData.certifications.length > 0;
}

function hasProjectData(displayData) {
  return Array.isArray(displayData?.projects) && displayData.projects.length > 0;
}

function hasSkillsData(displayData) {
  const flat = displayData?.skills || [];
  if (flat.length > 0) return true;
  const byCategory = displayData?.skillsByCategory || {};
  return Object.values(byCategory).some((arr) => Array.isArray(arr) && arr.length > 0);
}

function hasSuggestedRoles(displayData) {
  return Array.isArray(displayData?.suggestedRolesBasedOnResume) &&
    displayData.suggestedRolesBasedOnResume.length > 0;
}

function hasSuggestedJobs(displayData) {
  return Array.isArray(displayData?.suggestedJobsBasedOnSkills) &&
    displayData.suggestedJobsBasedOnSkills.length > 0;
}

function hasResumeImprovements(displayData) {
  return Array.isArray(displayData?.resumeImprovementInsights) &&
    displayData.resumeImprovementInsights.length > 0;
}

/** Returns true if the Career Matching section has anything to show */
function hasCareerMatchingData(displayData) {
  return hasSuggestedRoles(displayData) ||
    hasSuggestedJobs(displayData) ||
    hasResumeImprovements(displayData);
}

// ─── Section visibility helpers ───────────────────────────────────────────────

/**
 * Reveals a section with a smooth fade + slide-up transition.
 * Removes `hidden`, then on next frame applies opacity/translate classes.
 */
function showSection(id) {
  const el = document.getElementById(id);
  if (!el) return;
  el.classList.remove("hidden");
  // Force reflow so the transition fires
  // eslint-disable-next-line no-unused-expressions
  el.offsetHeight;
  el.classList.remove("opacity-0", "translate-y-2");
  el.classList.add("opacity-100", "translate-y-0");
}

/** Hides a section immediately (no transition needed for hide) */
function hideSection(id) {
  const el = document.getElementById(id);
  if (!el) return;
  el.classList.add("hidden");
  el.classList.remove("opacity-100", "translate-y-0");
  el.classList.add("opacity-0", "translate-y-2");
}

/** Hides all analysis sections — used on initial load with no resume */
function hideAllSections() {
  const sectionIds = [
    "profileSection",
    "experienceSection",
    "educationSection",
    "certificationsSection",
    "projectsSection",
    "skillsSection",
    "smartCareerMatchingSection",
    "suggestedRolesSection",
    "suggestedJobsSection",
    "careerRoadmapSection",
    "resumeImprovementsSection",
    "deleteResumeBtnWrapper",
  ];
  sectionIds.forEach(hideSection);
  const saveProfileBtn = document.getElementById("saveProfileBtn");
  if (saveProfileBtn) saveProfileBtn.classList.add("hidden");
}

// ─── Event handlers ───────────────────────────────────────────────────────────

function handleResumeDataReady(event) {
  const { structuredResume } = event.detail;
  renderAllSections(structuredResume);
}

function handleAnalyzeFit() {
  const targetRoleInput = document.getElementById("targetRoleInput");
  const targetRole = targetRoleInput ? targetRoleInput.value.trim() : "";

  if (!targetRole) {
    setStatus("Please enter a target role to analyse fit.");
    return;
  }

  const structuredResume = getCurrentStructuredResume();
  if (!structuredResume) {
    setStatus("Please upload a resume first.");
    return;
  }

  setStatus("Analysing fit for target role…");
  const fitResult = analyzeTargetRoleFit({ structuredResume, targetRole });

  // Render fit result into its box
  setInner("targetRoleFitBox", renderTargetRoleFit(fitResult));

  // Make sure the fit result box is visible (it's inside smartCareerMatchingSection)
  const fitBox = document.getElementById("targetRoleFitBox");
  if (fitBox) {
    fitBox.classList.remove("hidden");
  }

  setStatus("Fit analysis complete.");
}

function handleExperiencePagination(direction) {
  const structuredResume = getCurrentStructuredResume();
  if (!structuredResume) return;

  const displayData = prepareResumeDisplayData(structuredResume);
  const ITEMS_PER_PAGE = 2;
  const totalPages = Math.max(
    1,
    Math.ceil((displayData.experience?.length || 0) / ITEMS_PER_PAGE),
  );
  const newPage = experiencePage + direction;

  if (newPage < 1 || newPage > totalPages) return;

  experiencePage = newPage;
  const result = renderExperienceSection(displayData, experiencePage);
  applyExperiencePagination(result);
}

// ─── Main render ──────────────────────────────────────────────────────────────

/**
 * Renders all resume sections.
 * Each section is only revealed if it has valid data.
 * Sections with no data remain hidden — no empty cards, no placeholder text.
 */
function renderAllSections(structuredResume) {
  const displayData = prepareResumeDisplayData(structuredResume);

  // ── 1. Profile ──────────────────────────────────────────────────────────────
  if (hasProfileData(displayData)) {
    setInner("resumeProfileCard", renderProfileCard(displayData));
    showSection("profileSection");
    const saveProfileBtn = document.getElementById("saveProfileBtn");
    if (saveProfileBtn) saveProfileBtn.classList.remove("hidden");
  } else {
    hideSection("profileSection");
    const saveProfileBtn = document.getElementById("saveProfileBtn");
    if (saveProfileBtn) saveProfileBtn.classList.add("hidden");
  }

  // ── 2. Experience ───────────────────────────────────────────────────────────
  if (hasExperienceData(displayData)) {
    experiencePage = 1;
    const expResult = renderExperienceSection(displayData, experiencePage);
    applyExperiencePagination(expResult);
    showSection("experienceSection");
  } else {
    hideSection("experienceSection");
  }

  // ── 3. Education ────────────────────────────────────────────────────────────
  if (hasEducationData(displayData)) {
    setInner("resumeEducationList", renderEducationSection(displayData));
    showSection("educationSection");
  } else {
    hideSection("educationSection");
  }

  // ── 4. Certifications ───────────────────────────────────────────────────────
  if (hasCertificationData(displayData)) {
    setInner("resumeCertificationsList", renderCertificationsSection(displayData));
    showSection("certificationsSection");
  } else {
    hideSection("certificationsSection");
  }

  // ── 5. Projects ─────────────────────────────────────────────────────────────
  if (hasProjectData(displayData)) {
    setInner("resumeProjectsList", renderProjectsSection(displayData));
    showSection("projectsSection");
  } else {
    hideSection("projectsSection");
  }

  // ── 6. Skills ───────────────────────────────────────────────────────────────
  if (hasSkillsData(displayData)) {
    setInner("resumeSkillsPills", renderSkillsSection(displayData));
    showSection("skillsSection");
  } else {
    hideSection("skillsSection");
  }

  // ── 7. Smart Career Matching ────────────────────────────────────────────────
  // Always show the career matching section after upload (target role input is useful)
  showSection("smartCareerMatchingSection");

  // Suggested Roles sub-section
  if (hasSuggestedRoles(displayData)) {
    setInner("suggestedRolesBox", renderSuggestedRoles(displayData));
    showSection("suggestedRolesSection");
  } else {
    hideSection("suggestedRolesSection");
  }

  // Suggested Jobs sub-section
  if (hasSuggestedJobs(displayData)) {
    latestSuggestedJobs = displayData.suggestedJobsBasedOnSkills || [];
    setInner("suggestedJobsBox", renderSuggestedJobs(displayData));
    wireToggleSuggestedJobs(displayData.suggestedJobsBasedOnSkills.length);
    showSection("suggestedJobsSection");
  } else {
    latestSuggestedJobs = [];
    hideSection("suggestedJobsSection");
    hideSelectedJobFit();
  }

  // Resume Improvements sub-section
  if (hasResumeImprovements(displayData)) {
    setInner("resumeImprovementBox", renderResumeImprovementInsights(displayData));
    showSection("resumeImprovementsSection");
  } else {
    hideSection("resumeImprovementsSection");
  }

  const roadmapHtml = renderCareerRoadmap(getCareerRoadmap());
  if (roadmapHtml) {
    setInner("careerRoadmapContainer", roadmapHtml);
    showSection("careerRoadmapSection");
  } else {
    hideSection("careerRoadmapSection");
  }

  // ── Delete button ────────────────────────────────────────────────────────────
  showSection("deleteResumeBtnWrapper");
}

// ─── Suggested jobs toggle ────────────────────────────────────────────────────

/**
 * Shows or hides the "Show More Jobs" button based on job count.
 * Resets the toggle to collapsed state whenever jobs are re-rendered.
 */
function wireToggleSuggestedJobs(totalJobs) {
  const btn = document.getElementById("toggleSuggestedJobsBtn");
  if (!btn) return;

  if (totalJobs <= 3) {
    // Not enough jobs to need a toggle
    btn.classList.add("hidden");
    return;
  }

  // Reset to collapsed state
  btn.textContent = "Show More Jobs";
  btn.dataset.expanded = "false";
  btn.classList.remove("hidden");
}

/**
 * Toggles visibility of extra job cards (those with data-job-extra="true").
 * Pure UI toggle — no data fetching, no Groq calls.
 */
function handleToggleSuggestedJobs() {
  const btn = document.getElementById("toggleSuggestedJobsBtn");
  const box = document.getElementById("suggestedJobsBox");
  if (!btn || !box) return;

  const isExpanded = btn.dataset.expanded === "true";
  const extraCards = box.querySelectorAll('[data-job-extra="true"]');

  if (isExpanded) {
    // Collapse — hide extra cards
    extraCards.forEach((card) => card.classList.add("hidden"));
    btn.textContent = "Show More Jobs";
    btn.dataset.expanded = "false";
  } else {
    // Expand — show extra cards
    extraCards.forEach((card) => card.classList.remove("hidden"));
    btn.textContent = "Show Less";
    btn.dataset.expanded = "true";
  }
}

function handleSuggestedJobClick(event) {
  const card = event.target.closest("[data-suggested-job-index]");
  if (!card) return;

  const index = Number(card.dataset.suggestedJobIndex);
  const suggestedJob = latestSuggestedJobs[index];
  const structuredResume = getCurrentStructuredResume();
  if (!suggestedJob || !structuredResume) return;

  const result = analyzeJobFitDetailed(suggestedJob);
  const fitBox = document.getElementById("selectedJobFitBox");
  if (!fitBox) return;

  fitBox.innerHTML = renderSelectedJobFit(result);
  fitBox.classList.remove("hidden");
}

function handleSaveProfile() {
  const structuredResume = getCurrentStructuredResume();
  if (!structuredResume) return;

  const snapshot = createProfileSnapshot(structuredResume);
  if (!snapshot) return;

  saveProfileSnapshot(snapshot);
  const btn = document.getElementById("saveProfileBtn");
  if (btn) {
    btn.textContent = "Profile Saved";
    setTimeout(() => {
      btn.textContent = "Save Profile";
    }, 1800);
  }
}

function hideSelectedJobFit() {
  const fitBox = document.getElementById("selectedJobFitBox");
  if (!fitBox) return;
  fitBox.classList.add("hidden");
  fitBox.innerHTML = "";
}

function renderSelectedJobFit(result) {
  if (!result) return "";

  return `
    <div class="space-y-5">
      <div class="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p class="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">Job Fit Analysis</p>
          <h5 class="text-lg font-bold text-slate-900 dark:text-white">${esc(result.jobTitle || result.job?.title || "Suggested Job")}</h5>
          <p class="text-sm font-semibold text-blue-600 dark:text-blue-400">${esc(result.fitLevel || "")}</p>
        </div>
        <p class="text-3xl font-extrabold text-blue-600 dark:text-blue-400">${Number(result.fitScore || 0)}%</p>
      </div>
      ${renderTextList("Why They Fit", result.whyTheyFit)}
      ${renderTextList("Resume Revisions", result.resumeRevisions || result.resumeImprovements)}
      ${renderTextList("Current Resume Weaknesses", result.weaknesses || result.currentWeaknesses)}
      ${renderTextList("Training, Seminars, Certificates", result.recommendedTraining)}
      ${renderTextList("Relevant Training / Certifications You Already Have", result.matchingCertifications || result.relevantCertifications)}
      ${renderTextList("Matching Skills", result.matchingSkills)}
    </div>
  `;
}

function renderTextList(title, items) {
  const normalized = normalizeTextItems(items);
  if (!normalized.length) return "";

  return `
    <div>
      <h6 class="mb-2 text-sm font-bold text-slate-900 dark:text-white">${esc(title)}</h6>
      <ul class="space-y-1.5">
        ${normalized.map((item) => `
          <li class="flex gap-2 text-sm text-slate-600 dark:text-slate-300">
            <span class="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-blue-500"></span>
            <span>${esc(item)}</span>
          </li>
        `).join("")}
      </ul>
    </div>
  `;
}

function normalizeTextItems(items) {
  const source = Array.isArray(items) ? items : items ? [items] : [];
  return source
    .flatMap((item) => {
      if (!item) return [];
      if (typeof item === "string") return [item];
      if (Array.isArray(item.items)) return item.items;
      if (item.name) return [item.name];
      if (item.title) return [item.title];
      return [];
    })
    .map((item) => String(item || "").trim())
    .filter(Boolean);
}

function renderCareerRoadmap(roadmap) {
  if (!roadmap || !Array.isArray(roadmap.milestones) || roadmap.milestones.length === 0) {
    return "";
  }

  const nextSkills = [
    ...(roadmap.skillProgression?.next || []),
    ...(roadmap.recommendedTechnologies || []),
  ].slice(0, 8);

  return `
    <div class="space-y-4 rounded-xl border border-indigo-200 bg-indigo-50 p-4 dark:border-indigo-900 dark:bg-indigo-950/20">
      <div>
        <p class="text-xs font-bold uppercase tracking-wide text-indigo-700 dark:text-indigo-300">${esc(roadmap.currentLevel || "")}</p>
        <h5 class="text-base font-bold text-indigo-950 dark:text-indigo-100">${esc(roadmap.roadmapTitle || "Career Roadmap")}</h5>
        ${roadmap.estimatedTimeline?.estimatedDuration ? `<p class="mt-1 text-xs text-indigo-700 dark:text-indigo-300">Estimated timeline: ${esc(roadmap.estimatedTimeline.estimatedDuration)}</p>` : ""}
      </div>
      ${renderTextList("Short-Term Steps", roadmap.milestones.slice(0, 3).map((item) => `${item.title} (${item.timeframe})`))}
      ${renderTextList("Long-Term Steps", roadmap.milestones.slice(3, 6).map((item) => `${item.title} (${item.timeframe})`))}
      ${renderTextList("Next Skills To Learn", nextSkills)}
      ${renderTextList("Certifications / Training", roadmap.recommendedCertifications)}
      ${renderTextList("Possible Next Job Titles", roadmap.suggestedJobTitles)}
    </div>
  `;
}

// ─── Experience pagination ────────────────────────────────────────────────────

function applyExperiencePagination(result) {
  setInner("resumeExperienceList", result.html);

  const container = document.getElementById("experiencePaginationContainer");
  const text = document.getElementById("experiencePaginationText");
  const prevBtn = document.getElementById("experiencePrevBtn");
  const nextBtn = document.getElementById("experienceNextBtn");

  if (!container) return;

  if (result.totalPages > 1) {
    container.classList.remove("hidden");
    if (text) text.textContent = result.pageText;
    if (prevBtn) prevBtn.disabled = result.currentPage <= 1;
    if (nextBtn) nextBtn.disabled = result.currentPage >= result.totalPages;
  } else {
    container.classList.add("hidden");
  }
}

// ─── Utilities ────────────────────────────────────────────────────────────────

function setInner(id, html) {
  const el = document.getElementById(id);
  if (el) el.innerHTML = html;
}

function setStatus(message) {
  void message;
}

function esc(text) {
  const map = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" };
  return String(text || "").replace(/[&<>"']/g, (m) => map[m]);
}
