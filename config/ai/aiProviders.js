// Hybrid MVP provider config.
// Groq is only used for explicit job generation, never on page load.
// GitHub Pages cannot hide API keys; localStorage keys are for local testing only.
export const aiProviders = [
  {
    name: "Groq",
    enabled: true,
    type: "job-generation-only",
    priority: 1,
  },
];

export function getAiConfigValue(_key, fallback = "") {
  return fallback;
}
