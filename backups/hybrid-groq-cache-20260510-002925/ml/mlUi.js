import { analyzeResumeLocal, recommendRolesLocal } from "./mlService.js";
import { getResumeData } from "../resume/resumeStorage.js";

const generatedJobsStorageKey = "APPLYSMART_GENERATED_JOBS";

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

  const result = analyzeResumeLocal({ resumeText, jobDescription });

  renderResumeInsights(result);
  renderRoleSuggestions(result.roleSuggestions);
  renderMatchInsights(result, Boolean(jobDescription));
  setStatus("Resume analysis complete.");
}

function handleGenerateJobs() {
  const resumeText = getResumeTextFromPage();

  if (!resumeText) {
    setStatus("Upload a .txt resume or paste resume text before generating jobs.");
    return;
  }

  const roles = recommendRolesLocal(resumeText);
  localStorage.setItem(generatedJobsStorageKey, JSON.stringify(roles));
  renderJobSuggestions(roles);
  setStatus("Generated local job matches from your detected skills.");
}

function handleRegenerateJobs() {
  localStorage.removeItem(generatedJobsStorageKey);
  handleGenerateJobs();
}

function renderSavedJobs() {
  const savedJobs = localStorage.getItem(generatedJobsStorageKey);

  if (!savedJobs) return;

  try {
    renderJobSuggestions(JSON.parse(savedJobs));
  } catch (error) {
    localStorage.removeItem(generatedJobsStorageKey);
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
    <div class="rounded-xl border bg-white p-4 shadow-sm">
      <div class="text-sm font-bold text-gray-900">Resume Insights</div>
      <div class="mt-2 text-3xl font-extrabold text-blue-600">${result.score}%</div>
      <p class="mt-2 text-sm text-gray-700">${escapeHtml(result.summary)}</p>
      <div class="mt-3 text-sm text-gray-700">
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
        <div class="font-bold text-blue-900">Match Score</div>
        <p class="mt-2 text-sm text-blue-800">
          Paste a job description to compare resume skills against job requirements.
        </p>
      </div>
    `;
    return;
  }

  mlInsightsBox.innerHTML = `
    <div class="rounded-xl border bg-white p-4 shadow-sm">
      <div class="flex items-start justify-between gap-4">
        <div>
          <div class="font-bold text-gray-900">Match Score</div>
          <p class="mt-1 text-sm text-gray-600">${escapeHtml(result.summary)}</p>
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

function renderRoleCards(roles) {
  if (!roles || roles.length === 0) {
    return `
      <div class="rounded-xl border bg-blue-50 p-4 text-sm text-blue-800 shadow-sm">
        No role suggestions yet. Upload a detailed resume first.
      </div>
    `;
  }

  return roles
    .map((role) => {
      return `
        <article class="rounded-xl border bg-white p-4 shadow-sm">
          <div class="flex items-start justify-between gap-4">
            <div>
              <h4 class="font-manrope text-base font-bold text-gray-900">${escapeHtml(role.title)}</h4>
              <p class="mt-1 text-sm text-gray-600">${escapeHtml(role.description)}</p>
            </div>
            <span class="rounded-full bg-blue-50 px-3 py-1 text-sm font-bold text-blue-700">${role.score}%</span>
          </div>
          <div class="mt-3 text-xs text-gray-600">
            <span class="font-semibold">Matched:</span>
            ${escapeHtml(role.matchedSkills.join(", ") || "None detected")}
          </div>
          <div class="mt-1 text-xs text-gray-600">
            <span class="font-semibold">Improve:</span>
            ${escapeHtml(role.missingSkills.slice(0, 6).join(", ") || "No major gaps detected")}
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
    <div class="rounded-xl border bg-gray-50 p-3">
      <div class="mb-2 text-sm font-bold text-gray-900">${title}</div>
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
