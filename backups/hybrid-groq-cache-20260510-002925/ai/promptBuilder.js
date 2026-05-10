// Prompt builders are kept for compatibility only.
// The GitHub Pages MVP uses local rule-based matching instead of remote AI prompts.
export function buildGroqResumePrompt({ resumeText, jobDescription }) {
  return `Local analysis input\nResume:\n${resumeText}\n\nJob:\n${jobDescription}`;
}

export function buildJobMatchPrompt(resumeText, jobDescription) {
  return buildGroqResumePrompt({ resumeText, jobDescription });
}
