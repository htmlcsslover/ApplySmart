// Real AI providers are disabled for the GitHub Pages MVP.
// The app now uses the fully local browser engine in config/ml.
export const aiProviders = [];

export function getAiConfigValue(_key, fallback = "") {
  return fallback;
}
