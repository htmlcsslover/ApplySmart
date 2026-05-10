import { analyzeResumeLocal, recommendRolesLocal } from "./mlService.js";
import { getResumeData } from "../resume/resumeStorage.js";
import {
  createLocalGeneratedJobs,
  getOrCreateGeneratedJobs,
} from "../jobs/generatedJobsService.js";
import { forceRegenerateJobs } from "../ai/aiJobService.js";
import { generateUserInsights } from "./mlService.js";
import { analyzeAndStoreResume } from "../resume/resumeAnalyzer.js";
import { getResumeAnalysis } from "../resume/resumeStorage.js";
import { saveGeneratedJobs } from "../jobs/jobStorage.js";

export function initLocalMlUi() {
  const analyzeResumeBtn = document.getElementById("analyzeResumeBtn");
  const generateJobsBtn = document.getElementById("generateJobsBtn");
  const regenerateJobsBtn = document.getElementById("regenerateJobsBtn");

  if (analyzeResumeBtn) {
    analyzeResumeBtn.addEventListener("click", handleAnalyzeResume);
  }

  if (generateJobsBtn) {
    generateJobsBtn.addEventListener("click", handleGenerateJobs);
  }

  if (regenerateJobsBtn) {
    regenerateJobsBtn.addEventListener("click", handleRegenerateJobs);
  }

  renderSavedJobs();
}

function handleAnalyzeResume() {
  const resumeText = getResumeTextFromPage();
  const jobDescription = getInputValue("jobDescriptionInput");

  if (!resumeText) {
    setStatus("Upload a .txt resume or paste resume text before analyzing.");
    return;
  }

  analyzeAndStoreResume(resumeText);
  const result = analyzeResumeLocal({ resumeText, jobDescription });

  renderResumeInsights(result);
  renderRoleSuggestions(result.roleSuggestions);
  renderMatchInsights(result, Boolean(jobDescription));
  setStatus("Resume analysis complete.");
}

async function handleGenerateJobs() {
  const resumeText = getResumeTextFromPage();

  if (!resumeText) {
    setStatus("Upload a .txt resume or paste resume text before generating jobs.");
    return;
  }

  analyzeAndStoreResume(resumeText);
  setStatus("Checking saved job matches before using Groq...");

  const result = await getOrCreateGeneratedJobs();
  renderJobSuggestions(result.jobs);
  renderGeneratedJobInsights();
  setStatus(result.message);
}

async function handleRegenerateJobs() {
  const resumeText = getResumeTextFromPage();

  if (!resumeText) {
    setStatus("Upload a resume before regenerating jobs.");
    return;
  }

  analyzeAndStoreResume(resumeText);
  setStatus("Regenerating job matches...");

  try {
    const result = await forceRegenerateJobs();
    renderJobSuggestions(result.jobs);
    renderGeneratedJobInsights();
    setStatus(result.message);
  } catch (error) {
    const resumeAnalysis = getResumeAnalysis();
    const jobs = resumeAnalysis ? createLocalGeneratedJobs(resumeAnalysis) : [];

    if (resumeAnalysis) {
      saveGeneratedJobs({
        resumeSignature: resumeAnalysis.resumeSignature,
        jobs,
      });
    }

    renderJobSuggestions(jobs);
    renderGeneratedJobInsights();
    setStatus(`Groq unavailable. Regenerated local job matches instead. ${error.message}`);
  }
}

function renderSavedJobs() {
  const savedJobs = localStorage.getItem("APPLYSMART_GENERATED_JOBS");

  if (!savedJobs) return;

  try {
    const parsedJobs = JSON.parse(savedJobs);
    renderJobSuggestions(parsedJobs.jobs || parsedJobs);
    renderGeneratedJobInsights();
  } catch (error) {
    localStorage.removeItem("APPLYSMART_GENERATED_JOBS");
  }
}

function getResumeTextFromPage() {
  const resumeTextInputValue = getInputValue("resumeTextInput");
  const savedResumeData = getResumeData();

  return resumeTextInputValue || savedResumeData?.cleanText || "";
}

function getInputValue(id) {
  const input = document.getElementById(id);

  return input ? input.value.trim() : "";
}

function setStatus(message) {
  const resumeStatusBox = document.getElementById("resumeStatusBox");

  if (resumeStatusBox) {
    resumeStatusBox.textContent = message;
  }
}

function renderResumeInsights(result) {
  const resultBox = document.getElementById("aiResultBox");

  if (!resultBox) return;

  resultBox.innerHTML = `
    <div class="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div class="text-sm font-bold text-slate-900 dark:text-white">Resume Insights</div>
      <div class="mt-2 text-3xl font-extrabold text-blue-600">${result.score}%</div>
      <p class="mt-2 text-sm text-slate-700 dark:text-slate-300">${escapeHtml(result.summary)}</p>
      <div class="mt-3 text-sm text-slate-700 dark:text-slate-300">
        <span class="font-semibold">Smart Suggestions:</span>
        <ul class="mt-2 list-disc pl-5">
          ${result.resumeSuggestions.map((suggestion) => `<li>${escapeHtml(suggestion)}</li>`).join("")}
        </ul>
      </div>
    </div>
  `;
}

function renderMatchInsights(result, hasJobDescription) {
  const mlInsightsBox = document.getElementById("mlInsightsBox");

  if (!mlInsightsBox) return;

  if (!hasJobDescription) {
    mlInsightsBox.innerHTML = `
      <div class="rounded-xl border bg-blue-50 p-4 shadow-sm">
        <div class="font-bold text-blue-900 dark:text-blue-100">Match Score</div>
        <p class="mt-2 text-sm text-blue-800">
          Paste a job description to compare resume skills against job requirements.
        </p>
      </div>
    `;
    return;
  }

  mlInsightsBox.innerHTML = `
    <div class="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div class="flex items-start justify-between gap-4">
        <div>
          <div class="font-bold text-slate-900 dark:text-white">Match Score</div>
          <p class="mt-1 text-sm text-slate-600 dark:text-slate-300">${escapeHtml(result.summary)}</p>
        </div>
        <div class="text-3xl font-extrabold text-blue-600">${result.score}%</div>
      </div>
      <div class="mt-4 grid gap-3 sm:grid-cols-2">
        ${renderSkillPanel("Matched Skills", result.matchedSkills, "bg-blue-50 text-blue-800")}
        ${renderSkillPanel("Missing Skills", result.missingSkills, "bg-red-50 text-red-800")}
      </div>
    </div>
  `;
}

function renderRoleSuggestions(roles) {
  const roleSuggestionsBox = document.getElementById("roleSuggestionsBox");

  if (!roleSuggestionsBox) return;

  roleSuggestionsBox.innerHTML = renderRoleCards(roles);
}

function renderJobSuggestions(roles) {
  const jobSuggestionsBox = document.getElementById("jobSuggestionsBox");

  if (!jobSuggestionsBox) return;

  jobSuggestionsBox.innerHTML = renderRoleCards(roles);
}

function renderGeneratedJobInsights() {
  const insights = generateUserInsights();
  const mlInsightsBox = document.getElementById("mlInsightsBox");

  if (!mlInsightsBox) return;

  mlInsightsBox.innerHTML = `
    <div class="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div class="font-bold text-slate-900 dark:text-white">Local ML Insights</div>
      <p class="mt-2 text-sm text-slate-700 dark:text-slate-300">${escapeHtml(insights.summary)}</p>
      <div class="mt-4 grid gap-3">
        ${insights.matchScores
          .map((match) => {
            return `
              <div class="rounded-xl border border-blue-100 bg-blue-50 p-3 dark:border-blue-900 dark:bg-blue-950/40">
                <div class="flex items-start justify-between gap-3">
                  <div>
                    <div class="font-semibold text-blue-900 dark:text-blue-100">${escapeHtml(match.title)}</div>
                    <div class="mt-1 text-xs text-blue-800 dark:text-blue-200">
                      Missing: ${escapeHtml(match.missingSkills.join(", ") || "No required skill gaps")}
                    </div>
                  </div>
                  <div class="text-lg font-extrabold text-blue-700">${match.score}%</div>
                </div>
              </div>
            `;
          })
          .join("")}
      </div>
    </div>
  `;
}

function renderRoleCards(roles) {
  if (!roles || roles.length === 0) {
    return `
      <div class="rounded-xl border border-blue-100 bg-blue-50 p-4 text-sm text-blue-800 shadow-sm dark:border-blue-900 dark:bg-blue-950/40 dark:text-blue-200">
        No role suggestions yet. Upload a detailed resume first.
      </div>
    `;
  }

  return roles
    .map((role) => {
      return `
        <article class="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div class="flex items-start justify-between gap-4">
            <div>
              <h4 class="font-manrope text-base font-bold text-slate-900 dark:text-white">${escapeHtml(role.title)}</h4>
              <p class="mt-1 text-sm text-slate-600 dark:text-slate-300">${escapeHtml(role.description || role.whyItMatches)}</p>
              <p class="mt-1 text-xs text-slate-500 dark:text-slate-400">${escapeHtml([role.companyType, role.level, role.locationType].filter(Boolean).join(" | "))}</p>
            </div>
            <span class="rounded-full bg-blue-50 px-3 py-1 text-sm font-bold text-blue-700">${role.score ?? "New"}${role.score !== undefined ? "%" : ""}</span>
          </div>
          <div class="mt-3 text-xs text-slate-600 dark:text-slate-300">
            <span class="font-semibold">Matched:</span>
            ${escapeHtml((role.matchedSkills || role.keywords || []).join(", ") || "None detected")}
          </div>
          <div class="mt-1 text-xs text-slate-600 dark:text-slate-300">
            <span class="font-semibold">Improve:</span>
            ${escapeHtml((role.missingSkills || role.niceToHaveSkills || []).slice(0, 6).join(", ") || "No major gaps detected")}
          </div>
        </article>
      `;
    })
    .join("");
}

function renderSkillPanel(title, skills, className) {
  const content = skills.length
    ? skills.map((skill) => `<span class="rounded-full ${className} px-2 py-1 text-xs font-semibold">${escapeHtml(skill)}</span>`).join("")
    : `<span class="text-sm text-gray-500">None detected</span>`;

  return `
    <div class="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950">
      <div class="mb-2 text-sm font-bold text-slate-900 dark:text-white">${title}</div>
      <div class="flex flex-wrap gap-2">${content}</div>
    </div>
  `;
}

function escapeHtml(value) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}
