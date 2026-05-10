export const skillDictionary = {
  frontend: [
    "html",
    "css",
    "javascript",
    "tailwind",
    "bootstrap",
    "react",
    "vue",
    "angular",
    "responsive design",
    "accessibility",
  ],
  backend: [
    "node",
    "express",
    "api",
    "rest",
    "graphql",
    "sql",
    "mysql",
    "postgres",
    "mongodb",
    "firebase",
    "supabase",
  ],
  tools: ["git", "github", "vscode", "npm", "vite", "docker"],
  design: ["figma", "ui", "ux", "wireframes", "prototyping"],
  data: [
    "python",
    "excel",
    "data analysis",
    "pandas",
    "machine learning",
    "visualization",
  ],
  softSkills: [],
};

// Keep soft skills available for resume insights, but do not render them as
// primary skill pills.
export const skills = Object.entries(skillDictionary)
  .filter(([category]) => category !== "softSkills")
  .flatMap(([, categorySkills]) => categorySkills);

export const softSkills = skillDictionary.softSkills;
