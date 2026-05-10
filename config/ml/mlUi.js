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
  clearNormalizationCache,
} from "./mlService.js";
import { profileHasRenderableCard } from "./dataNormalizer.js";
import { exposeParserCorrectionsApi } from "../resume/parserCorrections.js";
import { getCurrentStructuredResume } from "../resume/resumeStorage.js";
import { getCanonicalResume, updateCanonicalField } from "../resume/resumeStorage.js";
import {
  createProfileSnapshot,
  saveProfileSnapshot,
  saveUserProfile,
} from "../profile/profileStorage.js";
import {
  renderProfileCard,
  renderExperienceSection,
  renderCareerHighlightsSection,
  renderEducationSection,
  renderCertificationsSection,
  renderProjectsSection,
  renderSkillsSection,
  renderSuggestedRoles,
  renderSuggestedJobs,
  renderResumeImprovementInsights,
  renderTargetRoleFit,
  renderResumeHealth,
  renderStrengthsSection,
  renderGapsSection,
  renderUpskillSection,
  renderResumeFeedbackSection,
  renderCareerRoadmapSection,
} from "./render.js";
import { createPaginatedRenderer, resetPagination } from "./pagination.js";

let experiencePage = 1;
let latestSuggestedJobs = [];

/**
 * Bridges canonical data to the legacy structured resume format
 * needed by analyzeTargetRoleFit.
 */
function buildLegacyStructuredFromCanonical(canonical) {
  if (!canonical) return null;
  const allSkills = Object.values(canonical.skills || {}).flat();
  return {
    profile: {
      fullName: canonical.profile?.name || "",
      professionalHeadline: canonical.profile?.title || "",
      summary: canonical.profile?.summary || "",
    },
    experience: (canonical.experience || []).map(e => ({
      jobTitle: e.role, company: e.company, description: e.summary,
      achievements: e.achievements || [], technologies: e.skills || [],
    })),
    education: canonical.education || [],
    certifications: canonical.certifications || [],
    skills: { technicalSkills: allSkills },
    suggestions: {
      suggestedRolesBasedOnResume: (canonical.careerIntelligence?.suggestedRoles || []).map(r => r.title || r),
    },
  };
}

function canonicalProfileToDisplayData(canonical) {
  const p = canonical?.profile || {};
  const title = p.title || canonical?.experience?.find((e) => e?.role)?.role || inferTitleFromSkills(canonical) || "Resume Profile";
  return {
    profile: {
      name: p.name || "",
      headline: title,
      summary: p.summary || "Resume uploaded. Limited profile details detected.",
      email: p.email || "",
      phone: p.phone || "",
      location: p.location || "",
      portfolio: p.links?.[0] || "",
      keyStrengths: Object.values(canonical?.skills || {}).flat().slice(0, 8),
    },
  };
}

function canonicalSkillsToDisplayData(canonical) {
  const skillsByCategory = { ...(canonical?.skills || {}) };
  const skills = Object.values(skillsByCategory).flat();
  return {
    skills,
    skillsByCategory,
    skillMeta: skills.map((skill) => ({
      skill,
      category: findSkillCategory(skillsByCategory, skill),
      confidence: 0.85,
    })),
  };
}

function findSkillCategory(skillsByCategory, skill) {
  for (const [category, list] of Object.entries(skillsByCategory || {})) {
    if (Array.isArray(list) && list.includes(skill)) return category;
  }
  return "other";
}

function inferTitleFromSkills(canonical) {
  const skills = Object.values(canonical?.skills || {}).flat().join(" ").toLowerCase();
  if (/customer|support|sla|crm|ticket|de-escalation/.test(skills)) return "Customer Support Professional";
  if (/account|finance|gaap|ledger|reconciliation|payroll/.test(skills)) return "Finance & Accounting Professional";
  if (/aws|azure|cloud|security|siem|terraform/.test(skills)) return "Cloud & Security Professional";
  if (/figma|ux|ui|design|prototype/.test(skills)) return "UI/UX Professional";
  if (/javascript|react|frontend|software|api/.test(skills)) return "Software / Frontend Professional";
  return "";
}

function hasMeaningfulCanonicalProfile(canonical) {
  const p = canonical?.profile || {};
  return Boolean(
    p.name ||
    p.title ||
    p.summary ||
    p.email ||
    p.phone ||
    canonical?.experience?.length ||
    Object.values(canonical?.skills || {}).flat().length
  );
}

// ─── Init ─────────────────────────────────────────────────────────────────────

export function initLocalMlUi() {
  exposeParserCorrectionsApi();

  window.addEventListener("applysmartParserCorrectionsChanged", () => {
    clearNormalizationCache();
    // Prefer canonical data
    const canonical = getCanonicalResume();
    const viewHidden = localStorage.getItem("APPLYSMART_RESUME_VIEW_HIDDEN") === "true";
    if (canonical && !viewHidden) {
      renderAllCanonicalSections(canonical);
    } else {
      const saved = getCurrentStructuredResume();
      if (saved && !viewHidden) renderAllSections(saved);
    }
  });

  // Wire canonical event (new pipeline)
  window.addEventListener("resumeCanonicalReady", handleCanonicalReady);
  // Wire legacy resume-ready event (backward compat)
  window.addEventListener("resumeStructuredDataReady", handleResumeDataReady);
  window.addEventListener("resumeUploadStarted", handleResumeUploadStarted);
  document.addEventListener("keydown", handleDocumentKeydown);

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

  const suggestedRolesBox = document.getElementById("suggestedRolesBox");
  if (suggestedRolesBox) {
    suggestedRolesBox.addEventListener("click", handleSuggestedJobClick);
  }

  const saveProfileBtn = document.getElementById("saveProfileBtn");
  if (saveProfileBtn) saveProfileBtn.classList.add("hidden");

  const registerProfileBtn = document.getElementById("registerResumeProfileBtn");
  if (registerProfileBtn) {
    registerProfileBtn.addEventListener("click", handleRegisterProfile);
  }

  const openProfilePageBtn = document.getElementById("openProfilePageBtn");
  if (openProfilePageBtn) {
    openProfilePageBtn.addEventListener("click", () => {
      window.location.href = "profile.html";
    });
  }

  // On page load: prefer canonical data, fall back to legacy structured resume
  const viewHidden = localStorage.getItem("APPLYSMART_RESUME_VIEW_HIDDEN") === "true";
  const canonical = getCanonicalResume();

  if (canonical && !viewHidden) {
    if (window.DEBUG_RESUME_ANALYZER) {
      console.log("[mlUi] Page load: rendering from canonical", canonical.resumeId);
    }
    renderAllCanonicalSections(canonical);
  } else {
    const saved = getCurrentStructuredResume();
    if (saved && !viewHidden) {
      renderAllSections(saved);
    } else {
      hideAllSections();
    }
  }
}

// ─── Data presence checks ─────────────────────────────────────────────────────

/** Returns true if the structured resume object exists and has any content */
export function hasStructuredResumeData() {
  return Boolean(getCurrentStructuredResume());
}

function hasProfileData(displayData) {
  const p = displayData?.profile;
  if (!p) return false;
  if (profileHasRenderableCard(p)) return true;
  return Boolean(displayData?.adaptive?.profileFallback);
}

function hasExperienceData(displayData) {
  if (Array.isArray(displayData?.experience) && displayData.experience.length > 0) return true;
  return Boolean(displayData?.adaptive?.experienceFallback);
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

function hasCareerHighlightsData(displayData) {
  return Array.isArray(displayData?.careerHighlights) && displayData.careerHighlights.length > 0;
}

function hasSkillsData(displayData) {
  const flat = displayData?.skills || [];
  if (flat.length > 0) return true;
  const byCategory = displayData?.skillsByCategory || {};
  if (Object.values(byCategory).some((arr) => Array.isArray(arr) && arr.length > 0)) return true;
  return Boolean(displayData?.adaptive?.skillsSparse);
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
    "resumeHealthSection",
    "experienceSection",
    "careerHighlightsSection",
    "educationSection",
    "certificationsSection",
    "projectsSection",
    "skillsSection",
    "strengthsSection",
    "gapsSection",
    "upskillSection",
    "smartCareerMatchingSection",
    "suggestedRolesSection",
    "suggestedJobsSection",
    "resumeImprovementsSection",
    "resumeFeedbackSection",
    "careerRoadmapSection",
    "deleteResumeBtnWrapper",
  ];
  sectionIds.forEach(hideSection);
  const saveProfileBtn = document.getElementById("saveProfileBtn");
  if (saveProfileBtn) saveProfileBtn.classList.add("hidden");
  const registerProfileBtn = document.getElementById("registerResumeProfileBtn");
  if (registerProfileBtn) registerProfileBtn.classList.add("hidden");
}

// ─── Event handlers ───────────────────────────────────────────────────────────

function handleCanonicalReady(event) {
  const { canonical } = event.detail;
  if (window.DEBUG_RESUME_ANALYZER) {
    console.log("[mlUi] resumeCanonicalReady fired, source:", canonical?.source);
  }
  if (canonical) {
    renderAllCanonicalSections(canonical);
  }
}

function handleResumeDataReady(event) {
  // Only use legacy path if no canonical data was rendered
  const canonical = getCanonicalResume();
  if (canonical) return; // canonical already rendered
  const { structuredResume } = event.detail;
  renderAllSections(structuredResume);
}

function handleResumeUploadStarted() {
  clearNormalizationCache();
  experiencePage = 1;
  latestSuggestedJobs = [];
  resetPagination();
  hideSelectedJobFit();
  hideSection("targetRoleFitBox");
  resetSuggestedJobsToggle();
  hideAllSections();
}

function handleDocumentKeydown(event) {
  if (event.key === "Escape") {
    hideSelectedJobFit();
  }
}

function handleAnalyzeFit() {
  const targetRoleInput = document.getElementById("targetRoleInput");
  const targetRole = targetRoleInput ? targetRoleInput.value.trim() : "";

  if (!targetRole) {
    setStatus("Please enter a target role to analyse fit.");
    return;
  }

  // Prefer canonical, fall back to legacy structured resume
  const canonical = getCanonicalResume();
  const structuredResume = canonical ? null : getCurrentStructuredResume();

  if (!canonical && !structuredResume) {
    setStatus("Please upload a resume first.");
    return;
  }

  setStatus("Analysing fit for target role…");

  // Use legacy fit analysis (works with either source)
  const fitInput = canonical
    ? buildLegacyStructuredFromCanonical(canonical)
    : structuredResume;
  const fitResult = analyzeTargetRoleFit({ structuredResume: fitInput, targetRole });

  // Save to canonical if available
  if (canonical) {
    updateCanonicalField("careerIntelligence.targetRoleAnalysis", {
      targetRole,
      fitScore: fitResult.fitScore,
      fitLevel: fitResult.fitLevel,
      whyFits: fitResult.whyFits || [],
      matchingSkills: fitResult.matchingSkills || [],
      gaps: fitResult.gaps || fitResult.missingSkills || [],
      missingSkills: fitResult.missingSkills || [],
      improvementTips: fitResult.improvementTips || fitResult.recommendations || fitResult.resumeRevisions || [],
      recommendations: fitResult.recommendations || fitResult.resumeRevisions || [],
      analyzedAt: new Date().toISOString(),
    });
    if (window.DEBUG_RESUME_ANALYZER) {
      console.log("[mlUi] Target role analysis saved to canonical:", targetRole);
    }
  }

  // Render fit result
  setInner("targetRoleFitBox", renderTargetRoleFit(fitResult));
  const fitBox = document.getElementById("targetRoleFitBox");
  if (fitBox) fitBox.classList.remove("hidden");

  setStatus("Fit analysis complete.");
}

function analyzeSuggestedRole(targetRole) {
  const input = document.getElementById("targetRoleInput");
  if (input) input.value = targetRole;
  handleAnalyzeFit();
  const fitBox = document.getElementById("targetRoleFitBox");
  if (fitBox) fitBox.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function handleExperiencePagination(direction) {
  // Prefer canonical data
  const canonical = getCanonicalResume();
  let expItems;
  if (canonical?.experience?.length) {
    expItems = canonical.experience.map(e => ({
      company: e.company, jobTitle: e.role, location: e.location,
      employmentDates: [e.startDate, e.endDate].filter(Boolean).join(" – "),
      briefDescription: e.summary, achievementsMetrics: e.achievements,
      technologiesUsed: e.skills,
    }));
  } else {
    const structuredResume = getCurrentStructuredResume();
    if (!structuredResume) return;
    const displayData = prepareResumeDisplayData(structuredResume);
    expItems = displayData.experience || [];
  }

  const ITEMS_PER_PAGE = 3;
  const totalPages = Math.max(1, Math.ceil(expItems.length / ITEMS_PER_PAGE));
  const newPage = experiencePage + direction;

  if (newPage < 1 || newPage > totalPages) return;

  experiencePage = newPage;
  const result = renderExperienceSection({ experience: expItems }, experiencePage);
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
    if (saveProfileBtn) saveProfileBtn.classList.add("hidden");
    const registerProfileBtn = document.getElementById("registerResumeProfileBtn");
    if (registerProfileBtn) registerProfileBtn.classList.remove("hidden");
  } else {
    hideSection("profileSection");
    const saveProfileBtn = document.getElementById("saveProfileBtn");
    if (saveProfileBtn) saveProfileBtn.classList.add("hidden");
    const registerProfileBtn = document.getElementById("registerResumeProfileBtn");
    if (registerProfileBtn) registerProfileBtn.classList.add("hidden");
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

  // ── 2b. Career highlights ───────────────────────────────────────────────────
  if (hasCareerHighlightsData(displayData)) {
    setInner("resumeCareerHighlightsList", renderCareerHighlightsSection(displayData));
    showSection("careerHighlightsSection");
  } else {
    hideSection("careerHighlightsSection");
  }

  // ── 3. Education ────────────────────────────────────────────────────────────
  if (hasEducationData(displayData)) {
    renderPaginatedSection({
      items: displayData.education,
      containerId: "resumeEducationList",
      baseId: "education",
      renderItem: (item) => renderEducationSection({ education: [item] }),
    });
    showSection("educationSection");
  } else {
    hideSection("educationSection");
  }

  // ── 4. Certifications ───────────────────────────────────────────────────────
  if (hasCertificationData(displayData)) {
    renderPaginatedSection({
      items: displayData.certifications,
      containerId: "resumeCertificationsList",
      baseId: "certifications",
      renderItem: (item) => renderCertificationsSection({ certifications: [item] }),
    });
    showSection("certificationsSection");
  } else {
    hideSection("certificationsSection");
  }

  // ── 5. Projects ─────────────────────────────────────────────────────────────
  if (hasProjectData(displayData)) {
    renderPaginatedSection({
      items: displayData.projects,
      containerId: "resumeProjectsList",
      baseId: "projects",
      renderItem: (item) => renderProjectsSection({ projects: [item] }),
    });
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
  // Only show career matching section if we have at least one of its subsections
  const hasCareerData = hasSuggestedRoles(displayData) || hasSuggestedJobs(displayData) || hasResumeImprovements(displayData);
  
  if (hasCareerData) {
    showSection("smartCareerMatchingSection");

    // Suggested Roles sub-section
    if (hasSuggestedRoles(displayData)) {
      setInner("suggestedRolesBox", renderSuggestedRoles(displayData));
      hideSection("suggestedRolesPaginationContainer");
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
      renderPaginatedSection({
        items: displayData.resumeImprovementInsights,
        containerId: "resumeImprovementBox",
        baseId: "resumeImprovements",
        renderItem: (item) => renderResumeImprovementInsights({ resumeImprovementInsights: [item] }),
      });
      showSection("resumeImprovementsSection");
    } else {
      hideSection("resumeImprovementsSection");
    }
  } else {
    hideSection("smartCareerMatchingSection");
    hideSection("suggestedRolesSection");
    hideSection("suggestedJobsSection");
    hideSection("resumeImprovementsSection");
  }

  // ── Delete button ────────────────────────────────────────────────────────────
  showSection("deleteResumeBtnWrapper");
}

/**
 * Renders ALL sections from canonical data model (new pipeline).
 * This bypasses prepareResumeDisplayData entirely — the canonical IS the display data.
 */
function renderAllCanonicalSections(canonical) {
  if (!canonical) return;

  if (window.DEBUG_RESUME_ANALYZER) {
    console.log("[mlUi] renderAllCanonicalSections", {
      source: canonical.source,
      resumeId: canonical.resumeId,
      sections: Object.keys(canonical),
    });
  }

  const ci = canonical.careerIntelligence || {};

  // ── 1. Profile ──────────────────────────────────────────────────────────────
  if (hasMeaningfulCanonicalProfile(canonical)) {
    const profileDisplayData = canonicalProfileToDisplayData(canonical);
    setInner("resumeProfileCard", renderProfileCard(profileDisplayData));
    showSection("profileSection");
    const registerBtn = document.getElementById("registerResumeProfileBtn");
    if (registerBtn) registerBtn.classList.remove("hidden");
  } else {
    hideSection("profileSection");
  }

  // ── 2. Resume Health ────────────────────────────────────────────────────────
  const healthHtml = renderResumeHealth(canonical);
  if (healthHtml) {
    setInner("resumeHealthBox", healthHtml);
    showSection("resumeHealthSection");
  } else {
    hideSection("resumeHealthSection");
  }

  // ── 3. Skills ───────────────────────────────────────────────────────────────
  const totalSkills = Object.values(canonical.skills || {}).reduce((s, a) => s + a.length, 0);
  if (totalSkills > 0) {
    const skillsDisplayData = canonicalSkillsToDisplayData(canonical);
    setInner("resumeSkillsPills", renderSkillsSection(skillsDisplayData));
    showSection("skillsSection");
  } else {
    hideSection("skillsSection");
  }

  // ── 4. Strengths ────────────────────────────────────────────────────────────
  if (ci.strengths?.length > 0) {
    setInner("strengthsBox", renderStrengthsSection(ci.strengths));
    showSection("strengthsSection");
  } else {
    hideSection("strengthsSection");
  }

  // ── 5. Gaps ─────────────────────────────────────────────────────────────────
  if (ci.gaps?.length > 0) {
    setInner("gapsBox", renderGapsSection(ci.gaps));
    showSection("gapsSection");
  } else {
    hideSection("gapsSection");
  }

  // ── 6. Upskill ──────────────────────────────────────────────────────────────
  if (ci.upskillRecommendations?.length > 0) {
    setInner("upskillBox", renderUpskillSection(ci.upskillRecommendations));
    showSection("upskillSection");
  } else {
    hideSection("upskillSection");
  }

  // ── 7. Career Matching (suggested roles + jobs) ─────────────────────────────
  const hasRoles = ci.suggestedRoles?.length > 0;
  const hasJobs = ci.suggestedJobs?.length > 0;
  if (hasRoles || hasJobs) {
    showSection("smartCareerMatchingSection");

    if (hasRoles) {
      // Bridge to existing render format
      const rolesData = {
        suggestedRolesBasedOnResume: ci.suggestedRoles.map(r => ({
          title: r.title, whyItMatches: r.whyItMatches,
          requiredSkills: r.requiredSkills, matchingSkills: r.requiredSkills,
          missingSkills: r.missingSkills,
          matchLevel: r.matchLevel,
        })),
      };
      setInner("suggestedRolesBox", renderSuggestedRoles(rolesData));
      showSection("suggestedRolesSection");
    } else {
      hideSection("suggestedRolesSection");
    }

    if (hasJobs) {
      const jobsData = {
        suggestedJobsBasedOnSkills: ci.suggestedJobs.map(j => ({
          jobTitle: j.jobTitle, jobFamily: j.jobFamily,
          seniorityLevel: j.seniorityLevel, whyItMatches: j.whyItMatches,
          skillsUsed: j.skillsUsed, missingSkills: j.missingSkills,
          matchLevel: j.matchLevel,
        })),
      };
      latestSuggestedJobs = jobsData.suggestedJobsBasedOnSkills;
      setInner("suggestedJobsBox", renderSuggestedJobs(jobsData));
      wireToggleSuggestedJobs(latestSuggestedJobs.length);
      showSection("suggestedJobsSection");
    } else {
      latestSuggestedJobs = [];
      hideSection("suggestedJobsSection");
    }
  } else {
    hideSection("smartCareerMatchingSection");
    hideSection("suggestedRolesSection");
    hideSection("suggestedJobsSection");
  }

  // ── 8. Resume Feedback ──────────────────────────────────────────────────────
  if (ci.resumeFeedback?.length > 0) {
    setInner("resumeFeedbackBox", renderResumeFeedbackSection(ci.resumeFeedback));
    showSection("resumeFeedbackSection");
  } else {
    hideSection("resumeFeedbackSection");
  }

  // ── 9. Career Roadmap ───────────────────────────────────────────────────────
  const roadmapHtml = renderCareerRoadmapSection(ci.careerRoadmap);
  if (roadmapHtml) {
    setInner("careerRoadmapBox", roadmapHtml);
    showSection("careerRoadmapSection");
  } else {
    hideSection("careerRoadmapSection");
  }

  if (ci.targetRoleAnalysis) {
    setInner("targetRoleFitBox", renderTargetRoleFit(ci.targetRoleAnalysis));
    const fitBox = document.getElementById("targetRoleFitBox");
    if (fitBox) fitBox.classList.remove("hidden");
    const input = document.getElementById("targetRoleInput");
    if (input && ci.targetRoleAnalysis.targetRole) input.value = ci.targetRoleAnalysis.targetRole;
  } else {
    hideSection("targetRoleFitBox");
  }

  // ── 10. Experience ──────────────────────────────────────────────────────────
  if (canonical.experience?.length > 0) {
    // Bridge to existing render format
    const expData = {
      experience: canonical.experience.map(e => ({
        company: e.company, jobTitle: e.role, location: e.location,
        employmentDates: [e.startDate, e.endDate].filter(Boolean).join(" – "),
        briefDescription: e.summary, achievementsMetrics: e.achievements,
        technologiesUsed: e.skills,
      })),
    };
    experiencePage = 1;
    const expResult = renderExperienceSection(expData, experiencePage);
    applyExperiencePagination(expResult);
    showSection("experienceSection");
  } else {
    hideSection("experienceSection");
  }

  // ── 11. Education ───────────────────────────────────────────────────────────
  if (canonical.education?.length > 0) {
    const eduData = {
      education: canonical.education.map(e => ({
        institution: e.institution, degree: e.degree,
        fieldOfStudy: e.field, graduationDate: e.date,
      })),
    };
    renderPaginatedSection({
      items: eduData.education, containerId: "resumeEducationList",
      baseId: "education", renderItem: (item) => renderEducationSection({ education: [item] }),
    });
    showSection("educationSection");
  } else {
    hideSection("educationSection");
  }

  // ── 12. Certifications ──────────────────────────────────────────────────────
  if (canonical.certifications?.length > 0) {
    const certData = {
      certifications: canonical.certifications.map(c => ({
        name: c.name, issuer: c.issuer, date: c.issuedDate, category: c.category,
      })),
    };
    renderPaginatedSection({
      items: certData.certifications, containerId: "resumeCertificationsList",
      baseId: "certifications", renderItem: (item) => renderCertificationsSection({ certifications: [item] }),
    });
    showSection("certificationsSection");
  } else {
    hideSection("certificationsSection");
  }

  // ── 13. Projects ────────────────────────────────────────────────────────────
  if (canonical.projects?.length > 0) {
    const projData = {
      projects: canonical.projects.map(p => ({
        name: p.name, description: p.description, technologies: p.technologies,
      })),
    };
    renderPaginatedSection({
      items: projData.projects, containerId: "resumeProjectsList",
      baseId: "projects", renderItem: (item) => renderProjectsSection({ projects: [item] }),
    });
    showSection("projectsSection");
  } else {
    hideSection("projectsSection");
  }

  // ── 14. Career Highlights ───────────────────────────────────────────────────
  if (canonical.careerHighlights?.length > 0) {
    const highlightData = { careerHighlights: canonical.careerHighlights };
    setInner("resumeCareerHighlightsList", renderCareerHighlightsSection(highlightData));
    showSection("careerHighlightsSection");
  } else {
    hideSection("careerHighlightsSection");
  }

  // ── Delete button ─────────────────────────────────────────────────────────
  showSection("deleteResumeBtnWrapper");

  if (window.DEBUG_RESUME_ANALYZER) {
    const visible = document.querySelectorAll("[id$='Section']:not(.hidden)");
    console.log("[mlUi] Sections visible:", [...visible].map(el => el.id));
  }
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

function resetSuggestedJobsToggle() {
  const btn = document.getElementById("toggleSuggestedJobsBtn");
  if (!btn) return;
  btn.textContent = "Show More Jobs";
  btn.dataset.expanded = "false";
  btn.classList.add("hidden");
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
  const analyzeBtn = event.target.closest("[data-analyze-role]");
  if (analyzeBtn) {
    event.preventDefault();
    event.stopPropagation();
    const role = analyzeBtn.dataset.analyzeRole || "";
    if (role) analyzeSuggestedRole(role);
    return;
  }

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
  const closeBtn = document.getElementById("closeSelectedJobFitBtn");
  if (closeBtn) {
    closeBtn.addEventListener("click", hideSelectedJobFit, { once: true });
  }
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

function handleRegisterProfile() {
  // Prefer canonical data for profile registration
  const canonical = getCanonicalResume();
  if (canonical) {
    // Save canonical as the user profile (the profile page will read this)
    saveUserProfile(canonical);
    if (window.DEBUG_RESUME_ANALYZER) {
      console.log("[mlUi] Profile registered from canonical");
    }
  } else {
    const structuredResume = getCurrentStructuredResume();
    if (!structuredResume) return;
    saveUserProfile(structuredResume);
  }

  const btn = document.getElementById("registerResumeProfileBtn");
  if (btn) {
    btn.textContent = "Registered";
    setTimeout(() => {
      btn.textContent = "Register as Profile";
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
        <div class="flex items-start gap-3">
          <p class="text-3xl font-extrabold text-blue-600 dark:text-blue-400">${Number(result.fitScore || 0)}%</p>
          <button
            id="closeSelectedJobFitBtn"
            type="button"
            class="rounded-lg border border-slate-200 bg-white px-3 py-1 text-xs font-bold text-slate-600 transition hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-blue-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            Close
          </button>
        </div>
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

function renderPaginatedSection({ items, containerId, baseId, renderItem }) {
  ensurePaginationControls(containerId, baseId);
  createPaginatedRenderer({
    items,
    containerId,
    paginationContainerId: `${baseId}PaginationContainer`,
    prevBtnId: `${baseId}PrevBtn`,
    nextBtnId: `${baseId}NextBtn`,
    pageTextId: `${baseId}PageText`,
    renderItem,
    itemsPerPage: 3,
  });
}

function ensurePaginationControls(containerId, baseId) {
  if (document.getElementById(`${baseId}PaginationContainer`)) return;

  const container = document.getElementById(containerId);
  if (!container) return;

  container.insertAdjacentHTML(
    "afterend",
    `
      <div id="${baseId}PaginationContainer" class="mt-4 hidden flex items-center justify-between gap-3">
        <button id="${baseId}PrevBtn" type="button" class="min-h-9 rounded-xl border border-slate-200 bg-white px-4 py-1.5 text-sm font-bold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800">Previous</button>
        <p id="${baseId}PageText" class="text-xs font-medium text-slate-500 dark:text-slate-400"></p>
        <button id="${baseId}NextBtn" type="button" class="min-h-9 rounded-xl border border-slate-200 bg-white px-4 py-1.5 text-sm font-bold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800">Next</button>
      </div>
    `,
  );
}

function setInner(id, html) {
  const el = document.getElementById(id);
  if (el) el.innerHTML = html;
}

function setStatus(message) {
  const el = document.getElementById("resumeUploadStatus");
  if (!el) return;
  const text = String(message || "").trim();
  if (!text) {
    el.textContent = "";
    el.classList.add("hidden");
    return;
  }
  el.textContent = text;
  el.classList.remove("hidden");
}

function esc(text) {
  const map = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" };
  return String(text || "").replace(/[&<>"']/g, (m) => map[m]);
}
