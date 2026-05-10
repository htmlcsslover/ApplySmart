export function buildGroqJobMatchPrompt(resumeAnalysis) {
  return `
You generate practical job match suggestions from a resume analysis.

Return strict JSON only. Do not include markdown or explanation.
Limit the output to exactly 5 job suggestions.

JSON shape:
{
  "jobs": [
    {
      "title": "",
      "companyType": "",
      "level": "",
      "locationType": "",
      "whyItMatches": "",
      "requiredSkills": [],
      "niceToHaveSkills": [],
      "keywords": []
    }
  ]
}

Resume skills:
${resumeAnalysis.skills.join(", ")}

Resume keywords:
${resumeAnalysis.keywords.join(", ")}

Target roles:
${(resumeAnalysis.targetRoles || []).join(", ") || "No target roles provided"}

Resume summary:
${resumeAnalysis.summary}
`.trim();
}
