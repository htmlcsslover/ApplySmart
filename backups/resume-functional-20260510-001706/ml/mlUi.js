import { analyzeResumeLocal, recommendRolesLocal } from "./mlService.js";
import { getResumeData } from "../resume/resumeStorage.js";

export function initLocalMlUi() {
  const analyzeResumeBtn = document.getElementById("analyzeResumeBtn");
  const roleSuggestionsBtn = document.getElementById("roleSuggestionsBtn");

  if (analyzeResumeBtn) {
    analyzeResumeBtn.addEventListener("click", handleAnalyzeResume);
  }

  if (roleSuggestionsBtn) {
    roleSuggestionsBtn.addEventListener("click", handleRoleSuggestions);
  }
}

function handleAnalyzeResume() {
  const resumeText = getResumeTextFromPage();
  const jobDescription = getInputValue("jobDescriptionInput");
  const resultBox = document.getElementById("aiResultBox");
  const roleSuggestionsBox = document.getElementById("roleSuggestionsBox");
  const result = analyzeResumeLocal({ resumeText, jobDescription });

  if (resultBox) {
    resultBox.textContent = formatResumeInsights(result);
  }

  if (roleSuggestionsBox) {
    roleSuggestionsBox.textContent = formatRoleSuggestions(result.roleSuggestions);
  }
}

function handleRoleSuggestions() {
  const roleSuggestionsBox = document.getElementById("roleSuggestionsBox");
  const roles = recommendRolesLocal(getResumeTextFromPage());

  if (roleSuggestionsBox) {
    roleSuggestionsBox.textContent = formatRoleSuggestions(roles);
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

function formatResumeInsights(result) {
  return [
    `Analysis Engine: ${result.provider}`,
    `Match Score: ${result.score}`,
    `Matched Skills: ${result.matchedSkills.join(", ") || "None detected"}`,
    `Missing Skills: ${result.missingSkills.join(", ") || "None detected"}`,
    `Smart Suggestions: ${result.resumeSuggestions.join(" ")}`,
    `Summary: ${result.summary}`,
  ].join("\n");
}

function formatRoleSuggestions(roles) {
  if (!roles || roles.length === 0) {
    return "No role suggestions available yet.";
  }

  return roles
    .map((role) => {
      return `${role.title} (${role.score}) - ${role.description}`;
    })
    .join("\n");
}
