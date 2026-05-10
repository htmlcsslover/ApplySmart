export function buildGroqResumePrompt({ resumeText, jobDescription }) {
  return `
You are an AI job match analyzer. Compare the resume against the job description.

Return strict JSON only. Do not include markdown, comments, or explanation.

JSON shape:
{
  "score": number,
  "matchedSkills": [],
  "missingSkills": [],
  "resumeSuggestions": [],
  "summary": ""
}

Rules:
- score must be from 0 to 100.
- matchedSkills should contain skills found in both resume and job description.
- missingSkills should contain important job skills not clearly found in the resume.
- resumeSuggestions should be practical resume improvements.
- summary should be concise.

Resume:
${resumeText}

Job description:
${jobDescription}
`.trim();
}

export function buildJobMatchPrompt(resumeText, jobDescription) {
  return buildGroqResumePrompt({ resumeText, jobDescription });
}
