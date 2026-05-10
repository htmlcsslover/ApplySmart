// External Groq calls are disabled for the GitHub Pages MVP.
// Keep this export only so older imports fail safely without network requests.
export async function analyzeWithGroq() {
  throw new Error("External AI providers are disabled. Use config/ml/mlService.js.");
}
