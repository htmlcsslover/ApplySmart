const themeStorageKey = "APPLYSMART_THEME";

export function initThemeToggle() {
  const themeToggle = document.getElementById("themeToggle");
  const themeToggleLabel = document.getElementById("themeToggleLabel");

  applyInitialTheme();
  updateThemeLabel(themeToggleLabel);

  if (!themeToggle) return;

  themeToggle.addEventListener("click", () => {
    const nextTheme = document.documentElement.classList.contains("dark")
      ? "light"
      : "dark";

    applyTheme(nextTheme);
    localStorage.setItem(themeStorageKey, nextTheme);
    updateThemeLabel(themeToggleLabel);
  });
}

function applyInitialTheme() {
  const savedTheme = localStorage.getItem(themeStorageKey);
  const systemPrefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;

  applyTheme(savedTheme || (systemPrefersDark ? "dark" : "light"));
}

function applyTheme(theme) {
  document.documentElement.classList.toggle("dark", theme === "dark");
}

function updateThemeLabel(labelElement) {
  if (!labelElement) return;

  labelElement.textContent = document.documentElement.classList.contains("dark")
    ? "Light"
    : "Dark";
}
