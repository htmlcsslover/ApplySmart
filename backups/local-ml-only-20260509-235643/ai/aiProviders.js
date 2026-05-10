export const aiProviders = [
  {
    name: "Groq",
    enabled: true,
    type: "cloud-free-tier",
    priority: 1,
  },
];

export function getAiConfigValue(key, fallback = "") {
  let localValue = "";

  try {
    localValue = window.localStorage.getItem(key);
  } catch (error) {
    localValue = "";
  }

  const configValue = window.APP_CONFIG?.[key];

  return localValue || configValue || fallback;
}
