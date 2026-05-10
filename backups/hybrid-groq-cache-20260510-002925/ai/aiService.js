// Real AI is disabled for the GitHub Pages MVP.
// This compatibility service delegates to the fully local browser ML engine.
import { analyzeResumeLocal, recommendRolesLocal } from "../ml/mlService.js";

export async function analyzeResumeAgainstJob({ resumeText, jobDescription }) {
  return analyzeResumeLocal({ resumeText, jobDescription });
}

export async function analyzeJobMatch({ resumeText, jobDescription }) {
  return analyzeResumeLocal({ resumeText, jobDescription });
}

export function recommendRolesFromResumeText(resumeText) {
  return recommendRolesLocal(resumeText);
}
