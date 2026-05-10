import {
  renderProfileCard,
  renderExperienceSection as renderExperienceCards,
  renderEducationSection as renderEducationCards,
  renderCertificationsSection as renderCertificationCards,
  renderProjectsSection as renderProjectCards,
  renderSkillsSection as renderSkillPills,
  renderSuggestedRoles,
  renderSuggestedJobs,
  renderResumeImprovementInsights,
  renderStrengthsSection as renderStrengths,
  renderGapsSection as renderGaps,
  renderUpskillSection as renderUpskill,
  renderResumeFeedbackSection as renderFeedback,
  renderCareerRoadmapSection as renderRoadmap,
} from "../ml/render.js";
import { prepareResumeDisplayData } from "../ml/mlService.js";
import { getUserProfile } from "./profileStorage.js";

/**
 * Renders the complete profile page.
 * Detects whether the saved profile is a canonical object (new pipeline)
 * or a legacy structured resume, and renders accordingly.
 * @returns {string} HTML for the profile page
 */
export function renderProfilePage() {
  const savedProfile = getUserProfile();
  if (!savedProfile) {
    return renderEmptyProfile();
  }

  // Detect canonical format (has resumeId field)
  if (savedProfile.resumeId) {
    return renderCanonicalProfilePage(savedProfile);
  }

  // Legacy path — structured resume format
  const structuredResume = savedProfile.structuredResume || savedProfile;
  const displayData = prepareResumeDisplayData(structuredResume);
  displayData.suggestedJobsBasedOnSkills =
    savedProfile.suggestions?.suggestedJobsBasedOnSkills ||
    savedProfile.suggestions?.suggestedJobs ||
    displayData.suggestedJobsBasedOnSkills;
  const currentJob = getCurrentPrimaryJob();
  const otherJobs = getOtherJobs();

  return `
    <div class="min-h-screen bg-slate-50 dark:bg-slate-950 px-4 py-8 sm:px-6 lg:px-8 lg:py-12">
      <!-- Profile Header -->
      <div class="mx-auto max-w-4xl border-b border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div class="flex min-w-0 flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div class="min-w-0">
            <h1 class="text-2xl font-bold text-slate-900 dark:text-white">Career Profile</h1>
            <p class="mt-1 text-sm text-slate-600 dark:text-slate-400">Your complete career overview and roadmap</p>
          </div>
          <button
            id="removeProfileBtn"
            type="button"
            class="shrink-0 rounded-xl border border-red-200 bg-white px-4 py-2 text-sm font-bold text-red-600 shadow-sm transition hover:bg-red-50 focus:outline-none focus:ring-2 focus:ring-red-500 dark:border-red-900 dark:bg-slate-950 dark:text-red-400 dark:hover:bg-red-950/30"
          >
            Remove Profile
          </button>
        </div>
      </div>

      <!-- Profile Content -->
      <div class="mx-auto max-w-4xl space-y-8 p-6">
        ${renderProfileWorkSummary(currentJob, otherJobs)}
        ${renderProfileSection(displayData)}
        ${renderExperienceSection(displayData)}
        ${renderEducationSection(displayData)}
        ${renderCertificationsSection(displayData)}
        ${renderProjectsSection(displayData)}
        ${renderSkillsSection(displayData)}
        ${renderSuggestedRolesSection(displayData)}
        ${renderSuggestedJobsSection(displayData)}
        ${renderResumeImprovementSection(displayData)}
        ${renderCareerRoadmapSection(structuredResume)}
        ${renderTrainingSection()}
      </div>
    </div>
  `;
}

/**
 * Renders profile page from canonical data model.
 * No prepareResumeDisplayData — reads canonical fields directly.
 */
function renderCanonicalProfilePage(canonical) {
  const p = canonical.profile || {};
  const ci = canonical.careerIntelligence || {};
  const currentJob = getCurrentPrimaryJob();
  const otherJobs = getOtherJobs();

  // Bridge profile to render format
  const profileData = {
    profile: {
      name: p.name || "",
      headline: p.title || canonical.experience?.find((e) => e?.role)?.role || "Resume Profile",
      summary: p.summary || "Resume uploaded. Limited profile details detected.",
      email: p.email || "",
      phone: p.phone || "",
      location: p.location || "",
      portfolio: p.links?.[0] || "",
      keyStrengths: Object.values(canonical.skills || {}).flat().slice(0, 8),
    },
  };

  // Bridge skills to render format
  const skillsData = { skillMeta: [], skills: Object.values(canonical.skills || {}).flat(), skillsByCategory: { ...canonical.skills } };
  for (const [cat, arr] of Object.entries(canonical.skills || {})) {
    for (const skill of arr) {
      skillsData.skillMeta.push({ skill, category: cat, confidence: 0.85 });
    }
  }

  // Bridge experience
  const expData = {
    experience: (canonical.experience || []).map(e => ({
      company: e.company, jobTitle: e.role, location: e.location,
      employmentDates: [e.startDate, e.endDate].filter(Boolean).join(" – "),
      briefDescription: e.summary, achievementsMetrics: e.achievements,
      technologiesUsed: e.skills,
    })),
  };

  // Bridge roles/jobs
  const rolesData = {
    suggestedRolesBasedOnResume: (ci.suggestedRoles || []).map(r => ({
      title: r.title, whyItMatches: r.whyItMatches,
      requiredSkills: r.requiredSkills, missingSkills: r.missingSkills,
      matchLevel: r.matchLevel,
    })),
  };
  const jobsData = {
    suggestedJobsBasedOnSkills: (ci.suggestedJobs || []).map(j => ({
      jobTitle: j.jobTitle, jobFamily: j.jobFamily,
      seniorityLevel: j.seniorityLevel, whyItMatches: j.whyItMatches,
      skillsUsed: j.skillsUsed, missingSkills: j.missingSkills,
      matchLevel: j.matchLevel,
    })),
  };

  // Bridge education/certs/projects
  const eduData = {
    education: (canonical.education || []).map(e => ({
      institution: e.institution, degree: e.degree,
      fieldOfStudy: e.field, graduationDate: e.date,
    })),
  };
  const certData = {
    certifications: (canonical.certifications || []).map(c => ({
      name: c.name, issuer: c.issuer, date: c.issuedDate, category: c.category,
    })),
  };
  const projData = {
    projects: (canonical.projects || []).map(pr => ({
      name: pr.name, description: pr.description, technologies: pr.technologies,
    })),
  };

  // Render strengths/gaps/upskill/feedback/roadmap from canonical
  const strengthsHtml = renderStrengths(ci.strengths || []);
  const gapsHtml = renderGaps(ci.gaps || []);
  const upskillHtml = renderUpskill(ci.upskillRecommendations || []);
  const feedbackHtml = renderFeedback(ci.resumeFeedback || []);
  const roadmapHtml = renderRoadmap(ci.careerRoadmap || {});

  return `
    <div class="min-h-screen bg-slate-50 dark:bg-slate-950 px-4 py-8 sm:px-6 lg:px-8 lg:py-12">
      <div class="mx-auto max-w-4xl border-b border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div class="flex min-w-0 flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div class="min-w-0">
            <h1 class="text-2xl font-bold text-slate-900 dark:text-white">Career Profile</h1>
            <p class="mt-1 text-sm text-slate-600 dark:text-slate-400">Your complete career overview and roadmap</p>
          </div>
          <button id="removeProfileBtn" type="button"
            class="shrink-0 rounded-xl border border-red-200 bg-white px-4 py-2 text-sm font-bold text-red-600 shadow-sm transition hover:bg-red-50 focus:outline-none focus:ring-2 focus:ring-red-500 dark:border-red-900 dark:bg-slate-950 dark:text-red-400 dark:hover:bg-red-950/30">
            Remove Profile
          </button>
        </div>
      </div>

      <div class="mx-auto max-w-4xl space-y-8 p-6">
        ${renderProfileWorkSummary(currentJob, otherJobs)}
        ${renderWrappedSection("Registered Resume Profile", renderProfileCard(profileData), "slate")}
        ${renderExperienceSection(expData)}
        ${renderEducationSection(eduData)}
        ${renderCertificationsSection(certData)}
        ${renderProjectsSection(projData)}
        ${renderSkillsSection(skillsData)}
        ${renderCareerIntelligenceSection({
          strengthsHtml,
          gapsHtml,
          upskillHtml,
          rolesData,
          jobsData,
          feedbackHtml,
          roadmapHtml,
        })}
        ${renderTrainingSection()}
      </div>
    </div>
  `;
}

/** Wraps section HTML in a styled container */
function renderWrappedSection(title, html, color) {
  if (!html) return "";
  return `
    <div class="rounded-2xl border border-${color}-200 bg-${color}-50 p-6 shadow-sm dark:border-${color}-800 dark:bg-${color}-950/30">
      <h2 class="mb-4 text-lg font-bold text-${color}-900 dark:text-${color}-100">${esc(title)}</h2>
      ${html}
    </div>
  `;
}

function renderCareerIntelligenceSection({
  strengthsHtml,
  gapsHtml,
  upskillHtml,
  rolesData,
  jobsData,
  feedbackHtml,
  roadmapHtml,
}) {
  const content = [
    strengthsHtml ? renderWrappedSection("Strengths", strengthsHtml, "emerald") : "",
    gapsHtml ? renderWrappedSection("Gaps / Missing Signals", gapsHtml, "amber") : "",
    upskillHtml ? renderWrappedSection("Skills to Upskill", upskillHtml, "violet") : "",
    renderSuggestedRolesSection(rolesData),
    renderSuggestedJobsSection(jobsData),
    feedbackHtml ? renderWrappedSection("Resume Feedback", feedbackHtml, "orange") : "",
    roadmapHtml ? renderWrappedSection("Career Roadmap", roadmapHtml, "blue") : "",
  ].filter(Boolean).join("");

  if (!content) return "";

  return `
    <section class="space-y-6">
      <div>
        <h2 class="text-lg font-bold text-slate-900 dark:text-white">Career Intelligence</h2>
        <p class="mt-1 text-xs text-slate-500 dark:text-slate-400">Generated from the registered resume profile only.</p>
      </div>
      ${content}
    </section>
  `;
}

/**
 * Renders the Profile Work Summary section — a read-only overview of all
 * current employment. Placed above the resume profile sections.
 * No edit buttons here; editing happens only in the Current Applications table.
 */
function renderProfileWorkSummary(currentJob, otherJobs) {
  const hasAny = currentJob || (otherJobs && otherJobs.length > 0);
  if (!hasAny) return "";

  const typeLabels = {
    "Primary Job": { label: "Primary Job", color: "blue" },
    "Part Time": { label: "Part-Time", color: "purple" },
    "Internship": { label: "Internship", color: "teal" },
    "Freelance": { label: "Freelance", color: "amber" },
    "Side Hustle": { label: "Side Hustle", color: "emerald" },
  };

  const colorMap = {
    blue:    { border: "border-blue-200",    bg: "bg-blue-50",    dark_border: "dark:border-blue-800",    dark_bg: "dark:bg-blue-950/20",    title: "text-blue-900 dark:text-blue-100",    badge: "bg-blue-200 text-blue-800 dark:bg-blue-900 dark:text-blue-200" },
    purple:  { border: "border-purple-200",  bg: "bg-purple-50",  dark_border: "dark:border-purple-800",  dark_bg: "dark:bg-purple-950/20",  title: "text-purple-900 dark:text-purple-100",  badge: "bg-purple-200 text-purple-800 dark:bg-purple-900 dark:text-purple-200" },
    teal:    { border: "border-teal-200",    bg: "bg-teal-50",    dark_border: "dark:border-teal-800",    dark_bg: "dark:bg-teal-950/20",    title: "text-teal-900 dark:text-teal-100",    badge: "bg-teal-200 text-teal-800 dark:bg-teal-900 dark:text-teal-200" },
    amber:   { border: "border-amber-200",   bg: "bg-amber-50",   dark_border: "dark:border-amber-800",   dark_bg: "dark:bg-amber-950/20",   title: "text-amber-900 dark:text-amber-100",   badge: "bg-amber-200 text-amber-800 dark:bg-amber-900 dark:text-amber-200" },
    emerald: { border: "border-emerald-200", bg: "bg-emerald-50", dark_border: "dark:border-emerald-800", dark_bg: "dark:bg-emerald-950/20", title: "text-emerald-900 dark:text-emerald-100", badge: "bg-emerald-200 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200" },
  };

  function renderJobCard(job) {
    const meta = typeLabels[job.employmentType] || { label: job.employmentType, color: "blue" };
    const c = colorMap[meta.color] || colorMap.blue;
    return `
      <div class="rounded-xl border ${c.border} ${c.bg} p-4 ${c.dark_border} ${c.dark_bg}">
        <div class="flex flex-wrap items-baseline gap-2">
          <p class="font-bold text-slate-900 dark:text-white">${esc(job.role)}</p>
          <p class="text-sm text-slate-600 dark:text-slate-400">at ${esc(job.company)}</p>
        </div>
        ${job.description ? `<p class="mt-1 text-sm leading-relaxed text-slate-700 dark:text-slate-300">${esc(job.description)}</p>` : ""}
        <div class="mt-2 flex flex-wrap gap-2">
          <span class="rounded-full px-2 py-0.5 text-xs font-semibold ${c.badge}">${esc(meta.label)}</span>
          <span class="rounded-full bg-green-200 px-2 py-0.5 text-xs font-semibold text-green-800 dark:bg-green-900 dark:text-green-200">Hired</span>
        </div>
      </div>
    `;
  }

  const allJobs = [
    ...(currentJob ? [currentJob] : []),
    ...(otherJobs || []),
  ];

  return `
    <div class="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <h2 class="mb-1 text-lg font-bold text-slate-900 dark:text-white">Profile Work Summary</h2>
      <p class="mb-4 text-xs text-slate-500 dark:text-slate-400">Read-only overview. To edit, use the Current Applications table on the dashboard.</p>
      <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        ${allJobs.map(renderJobCard).join("")}
      </div>
    </div>
  `;
}

/**
 * @deprecated Use renderProfileWorkSummary instead.
 */
function renderPrimaryJobSection(currentJob) {
  return "";
}

/**
 * @deprecated Use renderProfileWorkSummary instead.
 */
function renderPartTimeJobsSection(partTimeJobs) {
  return "";
}

/**
 * Renders the profile section.
 * Ensures only structured profile fields are shown, not raw resume text.
 */
function renderProfileSection(displayData) {
  const profileHtml = renderProfileCard(displayData);
  if (!profileHtml) return "";

  return `
    <div class="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <h2 class="mb-4 text-lg font-bold text-slate-900 dark:text-white">Profile</h2>
      ${profileHtml}
    </div>
  `;
}

/**
 * Renders the experience section.
 */
function renderExperienceSection(displayData) {
  const result = renderExperienceCards(displayData);
  const experienceHtml = result?.html || "";
  if (!experienceHtml) return "";

  return `
    <div class="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <h2 class="mb-4 text-lg font-bold text-slate-900 dark:text-white">Experience</h2>
      ${experienceHtml}
    </div>
  `;
}

/**
 * Renders the education section.
 */
function renderEducationSection(displayData) {
  const educationHtml = renderEducationCards(displayData);
  if (!educationHtml) return "";

  return `
    <div class="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <h2 class="mb-4 text-lg font-bold text-slate-900 dark:text-white">Education</h2>
      ${educationHtml}
    </div>
  `;
}

/**
 * Renders the certifications section.
 */
function renderCertificationsSection(displayData) {
  const certificationsHtml = renderCertificationCards(displayData);
  if (!certificationsHtml) return "";

  return `
    <div class="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <h2 class="mb-4 text-lg font-bold text-slate-900 dark:text-white">Certifications</h2>
      ${certificationsHtml}
    </div>
  `;
}

/**
 * Renders the projects section.
 */
function renderProjectsSection(displayData) {
  const projectsHtml = renderProjectCards(displayData);
  if (!projectsHtml) return "";

  return `
    <div class="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <h2 class="mb-4 text-lg font-bold text-slate-900 dark:text-white">Projects</h2>
      ${projectsHtml}
    </div>
  `;
}

/**
 * Renders the skills section.
 */
function renderSkillsSection(displayData) {
  const skillsHtml = renderSkillPills(displayData);
  if (!skillsHtml) return "";

  return `
    <div class="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <h2 class="mb-4 text-lg font-bold text-slate-900 dark:text-white">Skills</h2>
      ${skillsHtml}
    </div>
  `;
}

/**
 * Renders the suggested roles section.
 */
function renderSuggestedRolesSection(displayData) {
  const rolesHtml = renderSuggestedRoles(displayData);
  if (!rolesHtml) return "";

  return `
    <div class="rounded-2xl border border-amber-200 bg-amber-50 p-6 shadow-sm dark:border-amber-800 dark:bg-amber-950/30">
      <h2 class="mb-4 text-lg font-bold text-amber-900 dark:text-amber-100">Suggested Roles</h2>
      ${rolesHtml}
    </div>
  `;
}

/**
 * Renders the suggested jobs section.
 */
function renderSuggestedJobsSection(displayData) {
  const jobsHtml = renderSuggestedJobs(displayData);
  if (!jobsHtml) return "";

  return `
    <div class="rounded-2xl border border-emerald-200 bg-emerald-50 p-6 shadow-sm dark:border-emerald-800 dark:bg-emerald-950/30">
      <h2 class="mb-4 text-lg font-bold text-emerald-900 dark:text-emerald-100">Suggested Jobs</h2>
      ${jobsHtml}
    </div>
  `;
}

/**
 * Renders the resume improvement section.
 */
function renderResumeImprovementSection(displayData) {
  const insightsHtml = renderResumeImprovementInsights(displayData);
  if (!insightsHtml) return "";

  return `
    <div class="rounded-2xl border border-orange-200 bg-orange-50 p-6 shadow-sm dark:border-orange-800 dark:bg-orange-950/30">
      <h2 class="mb-4 text-lg font-bold text-orange-900 dark:text-orange-100">Resume Improvements</h2>
      ${insightsHtml}
    </div>
  `;
}

/**
 * Renders the career roadmap section.
 */
function renderCareerRoadmapSection(structuredResume) {
  const roadmap = buildProfileRoadmap(structuredResume);
  if (!roadmap?.milestones?.length) return "";

  return `
    <div class="rounded-2xl border border-indigo-200 bg-indigo-50 p-6 shadow-sm dark:border-indigo-800 dark:bg-indigo-950/30">
      <h2 class="mb-4 text-lg font-bold text-indigo-900 dark:text-indigo-100">Career Roadmap</h2>
      <div id="careerRoadmapContainer">
        <div class="space-y-4">
          <div>
            <p class="text-xs font-bold uppercase tracking-wide text-indigo-700 dark:text-indigo-300">${esc(roadmap.currentLevel || "")}</p>
            <h3 class="text-base font-bold text-indigo-950 dark:text-indigo-100">${esc(roadmap.roadmapTitle || "Career Roadmap")}</h3>
          </div>
          ${renderRoadmapList("Next Skills", [
            ...(roadmap.skillProgression?.next || []),
            ...(roadmap.recommendedTechnologies || []),
          ].slice(0, 8))}
          ${renderRoadmapList("Certifications / Training", roadmap.recommendedCertifications)}
          ${renderRoadmapList("Short-Term Steps", roadmap.milestones.slice(0, 3).map((item) => `${item.title} (${item.timeframe})`))}
          ${renderRoadmapList("Long-Term Steps", roadmap.milestones.slice(3, 6).map((item) => `${item.title} (${item.timeframe})`))}
          ${renderRoadmapList("Possible Next Job Titles", roadmap.suggestedJobTitles)}
        </div>
      </div>
    </div>
  `;
}

/**
 * Renders the training recommendations section.
 */
function renderTrainingSection() {
  return "";
}

/**
 * Renders empty profile state.
 */
function renderEmptyProfile() {
  return `
    <div class="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-6">
      <div class="text-center">
        <h1 class="text-2xl font-bold text-slate-900 dark:text-white mb-2">No Profile Data</h1>
        <p class="text-slate-600 dark:text-slate-400">Upload your resume to generate your career profile.</p>
      </div>
    </div>
  `;
}

/**
 * Prepares display data for profile rendering.
 */
function prepareProfileDisplayData(structuredResume) {
  return {
    profile: structuredResume.profile || {},
    experience: Array.isArray(structuredResume.experience) ? structuredResume.experience : [],
    education: Array.isArray(structuredResume.education) ? structuredResume.education : [],
    certifications: Array.isArray(structuredResume.education?.certifications) ? structuredResume.education.certifications : [],
    projects: Array.isArray(structuredResume.projects) ? structuredResume.projects : [],
    skills: [],
    skillsByCategory: {},
    suggestedRolesBasedOnResume: [],
    suggestedJobsBasedOnSkills: [],
    resumeImprovementInsights: [],
  };
}

/**
 * Gets current primary job from applications.
 */
function getCurrentPrimaryJob() {
  const applications = getApplications();
  const primaryJob = applications.find(app =>
    app.employmentType === "Primary Job" &&
    app.status === "Hired"
  );

  if (primaryJob) {
    return {
      role: primaryJob.role,
      company: primaryJob.company,
      employmentType: primaryJob.employmentType,
      description: primaryJob.description || "",
    };
  }

  return null;
}

/**
 * Gets all non-primary hired jobs grouped by type.
 * Includes Part Time, Internship, Freelance, Side Hustle.
 */
function getOtherJobs() {
  const applications = getApplications();
  const types = ["Part Time", "Internship", "Freelance", "Side Hustle"];
  return applications
    .filter(app => types.includes(app.employmentType) && app.status === "Hired")
    .map(app => ({
      role: app.role,
      company: app.company,
      employmentType: app.employmentType,
      description: app.description || "",
    }));
}

/**
 * Gets part-time jobs from applications (kept for backward compat).
 */
function getPartTimeJobs() {
  return getOtherJobs().filter(j => j.employmentType === "Part Time");
}

/**
 * Returns the per-user applications localStorage key.
 * Falls back to the legacy "applications" key.
 */
function getApplicationsKey() {
  return window.APPLYSMART_APPLICATIONS_KEY || "applications";
}

function getApplications() {
  try {
    const key = getApplicationsKey();
    const raw = localStorage.getItem(key);
    if (raw) {
      const data = JSON.parse(raw);
      return Array.isArray(data) ? data : [];
    }
    const legacy = localStorage.getItem("applications");
    if (legacy) {
      const data = JSON.parse(legacy);
      return Array.isArray(data) ? data : [];
    }
    return [];
  } catch (_) {
    return [];
  }
}

/** Escapes HTML special characters */
function esc(text) {
  const map = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" };
  return String(text || "").replace(/[&<>"']/g, (m) => map[m]);
}

function renderRoadmapList(title, items) {
  const lines = (items || []).map((item) => String(item || "").trim()).filter(Boolean);
  if (!lines.length) return "";

  return `
    <div class="rounded-xl border border-indigo-200 bg-indigo-50 p-4 shadow-sm dark:border-indigo-800 dark:bg-indigo-950/30">
      <h3 class="mb-3 text-xs font-bold uppercase tracking-wide text-indigo-700 dark:text-indigo-300">${esc(title)}</h3>
      <div class="flex flex-wrap gap-2">
        ${lines.map((line) => `
          <span class="rounded-full bg-white px-3 py-1 text-xs font-semibold text-indigo-800 dark:bg-indigo-900/50 dark:text-indigo-200 shadow-sm">${esc(line)}</span>
        `).join("")}
      </div>
    </div>
  `;
}

function buildProfileRoadmap(structuredResume) {
  const skills = Object.values(structuredResume?.skills || {})
    .filter(Array.isArray)
    .flat()
    .map((item) => String(item || "").trim())
    .filter(Boolean);
  const suggestedRoles =
    structuredResume?.suggestions?.suggestedRoles ||
    structuredResume?.suggestions?.suggestedRolesBasedOnResume ||
    [];
  const targetRole = suggestedRoles[0]?.title || suggestedRoles[0] || "Career Advancement";

  const milestones = [
    { title: "Tighten resume summary around the target role", timeframe: "1 week" },
    { title: "Add measurable proof to strongest experience bullets", timeframe: "2 weeks" },
    { title: "Build or update one portfolio project tied to the target role", timeframe: "1 month" },
    { title: "Apply to roles that match current skills and adjacent experience", timeframe: "Ongoing" },
  ];

  return {
    currentLevel: structuredResume?.profile?.seniorityLevel || "Profile Based",
    roadmapTitle: `Roadmap to ${targetRole}`,
    milestones,
    skillProgression: {
      next: skills.length ? [] : ["Add core technical skills from your target role"],
    },
    recommendedTechnologies: [],
    recommendedCertifications: structuredResume?.certifications?.length
      ? []
      : ["Consider one certification only if it is required for your target role"],
    suggestedJobTitles: suggestedRoles.map((role) =>
      typeof role === "string" ? role : role.title || role.role || role.jobTitle,
    ).filter(Boolean),
  };
}
