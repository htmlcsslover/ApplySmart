/**
 * profileRenderer.js
 *
 * Renders the dedicated profile page with all profile sections.
 * Uses the same render functions from config/ml/render.js for consistency.
 */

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
} from "../ml/render.js";
import { prepareResumeDisplayData } from "../ml/mlService.js";
import { getUserProfile } from "./profileStorage.js";

/**
 * Renders the complete profile page.
 * @returns {string} HTML for the profile page
 */
export function renderProfilePage() {
  const savedProfile = getUserProfile();
  if (!savedProfile) {
    return renderEmptyProfile();
  }

  const structuredResume = savedProfile.structuredResume || savedProfile;
  const displayData = prepareResumeDisplayData(structuredResume);
  displayData.suggestedJobsBasedOnSkills =
    savedProfile.suggestions?.suggestedJobsBasedOnSkills ||
    savedProfile.suggestions?.suggestedJobs ||
    displayData.suggestedJobsBasedOnSkills;
  const currentJob = getCurrentPrimaryJob();
  const partTimeJobs = getPartTimeJobs();

  return `
    <div class="min-h-screen bg-slate-50 dark:bg-slate-950">
      <!-- Profile Header -->
      <div class="border-b border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div class="mx-auto max-w-6xl">
          <h1 class="text-2xl font-bold text-slate-900 dark:text-white">Career Profile</h1>
          <p class="mt-1 text-sm text-slate-600 dark:text-slate-400">Your complete career overview and roadmap</p>
        </div>
      </div>

      <!-- Profile Content -->
      <div class="mx-auto max-w-6xl space-y-6 p-6">
        ${renderPrimaryJobSection(currentJob)}
        ${renderPartTimeJobsSection(partTimeJobs)}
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
 * Renders the primary job section if user has a hired primary job.
 */
function renderPrimaryJobSection(currentJob) {
  if (!currentJob) return "";

  return `
    <div class="rounded-2xl border border-blue-200 bg-blue-50 p-6 shadow-sm dark:border-blue-800 dark:bg-blue-950/20">
      <div class="flex items-center gap-2 mb-4">
        <svg class="h-5 w-5 text-blue-600 dark:text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"></path>
        </svg>
        <h2 class="text-lg font-bold text-blue-900 dark:text-blue-100">Current Primary Job</h2>
      </div>
      <div class="space-y-2">
        <div class="flex items-baseline gap-2">
          <p class="text-xl font-bold text-slate-900 dark:text-white">${esc(currentJob.role)}</p>
          <p class="text-sm text-slate-600 dark:text-slate-400">at ${esc(currentJob.company)}</p>
        </div>
        <p class="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide">Primary Employment • Hired</p>
      </div>
    </div>
  `;
}

/**
 * Renders the part-time jobs section if user has hired part-time jobs.
 */
function renderPartTimeJobsSection(partTimeJobs) {
  if (!partTimeJobs || partTimeJobs.length === 0) return "";

  return `
    <div class="rounded-2xl border border-purple-200 bg-purple-50 p-6 shadow-sm dark:border-purple-800 dark:bg-purple-950/20">
      <div class="flex items-center gap-2 mb-4">
        <svg class="h-5 w-5 text-purple-600 dark:text-purple-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"></path>
        </svg>
        <h2 class="text-lg font-bold text-purple-900 dark:text-purple-100">Part-Time Jobs</h2>
      </div>
      <div class="space-y-3">
        ${partTimeJobs.map(job => `
          <div class="rounded-xl border border-purple-200 bg-white p-3 dark:border-purple-800 dark:bg-slate-900">
            <div class="flex items-baseline gap-2">
              <p class="font-bold text-slate-900 dark:text-white">${esc(job.role)}</p>
              <p class="text-sm text-slate-600 dark:text-slate-400">at ${esc(job.company)}</p>
            </div>
            <p class="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide mt-1">Part-Time • Hired</p>
          </div>
        `).join("")}
      </div>
    </div>
  `;
}

/**
 * Renders the profile section.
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
      employmentType: primaryJob.employmentType
    };
  }

  return null;
}

/**
 * Gets part-time jobs from applications.
 */
function getPartTimeJobs() {
  const applications = getApplications();
  return applications
    .filter(app => app.employmentType === "Part Time" && app.status === "Hired")
    .map(app => ({
      role: app.role,
      company: app.company,
      employmentType: app.employmentType
    }));
}

function getApplications() {
  try {
    return JSON.parse(localStorage.getItem("applications")) || [];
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
    <div>
      <h3 class="mb-2 text-sm font-bold text-indigo-950 dark:text-indigo-100">${esc(title)}</h3>
      <ul class="space-y-1">
        ${lines.map((line) => `<li class="text-sm text-indigo-800 dark:text-indigo-200">${esc(line)}</li>`).join("")}
      </ul>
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
