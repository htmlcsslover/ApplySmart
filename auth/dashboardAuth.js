/**
 * dashboardAuth.js
 *
 * Guards the dashboard page. Redirects to login if no user is logged in.
 * On login/signup, clears any resume and application data that belonged to
 * a previous session so different accounts start with a clean visual state.
 */

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good Morning";
  if (hour < 18) return "Good Afternoon";
  return "Good Evening";
}

/**
 * Returns the localStorage key used to store applications for a given user ID.
 * Each user gets their own isolated applications list.
 */
function getApplicationsKey(userId) {
  return `applications_${userId}`;
}

/**
 * Clears all resume-related visual state and cached data.
 * Called when a different user logs in so stale data is never shown.
 */
function clearResumeSessionData() {
  const resumeKeys = [
    "APPLYSMART_RESUME_DATA",
    "APPLYSMART_RESUME_ANALYSIS",
    "APPLYSMART_RESUME_TEXT",
    "APPLYSMART_RESUME_HASH",
    "APPLYSMART_ACTIVE_RESUME_HASH",
    "APPLYSMART_STRUCTURED_RESUME",
    "APPLYSMART_RESUME_ANALYSIS_CACHE",
    "APPLYSMART_SUGGESTED_ROLES",
    "APPLYSMART_SUGGESTED_JOBS",
    "APPLYSMART_RESUME_IMPROVEMENTS",
    "APPLYSMART_FEATURE_VECTOR",
    "APPLYSMART_ATS_ANALYSIS",
    "APPLYSMART_RECRUITER_INSIGHTS",
    "APPLYSMART_CANDIDATE_RANKING",
    "APPLYSMART_RESUME_REWRITES",
    "APPLYSMART_RESUME_VIEW_HIDDEN",
    "APPLYSMART_ML_RESULTS",
    "APPLYSMART_USER_PROFILE",
    "APPLYSMART_PROFILE_SNAPSHOT",
    "APPLYSMART_CAREER_ROADMAP",
    "APPLYSMART_TRAINING_RECOMMENDATIONS",
  ];

  // Remove all resume keys
  resumeKeys.forEach((key) => {
    try { localStorage.removeItem(key); } catch (_) {}
  });

  // Remove all hash-based structured resume keys
  const keysToRemove = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key && (key.startsWith("APPLYSMART_STRUCTURED_RESUME") || key.startsWith("APPLYSMART_CANONICAL_"))) {
      keysToRemove.push(key);
    }
  }
  keysToRemove.forEach((key) => {
    try { localStorage.removeItem(key); } catch (_) {}
  });
}

document.addEventListener("DOMContentLoaded", () => {
  const user = window.authStorage.getCurrentUser();

  if (!user) {
    window.location.href = "./login.html";
    return;
  }

  // ── Per-user data isolation ──────────────────────────────────────────────────
  // Check if the currently loaded session data belongs to this user.
  // If a different user was previously active, clear their resume data.
  const lastActiveUserId = localStorage.getItem("APPLYSMART_LAST_ACTIVE_USER");
  if (lastActiveUserId && lastActiveUserId !== user.id) {
    // Different user — clear all resume/profile visual state
    clearResumeSessionData();
    // Also clear the generic "applications" key (legacy) so old data isn't shown
    try { localStorage.removeItem("applications"); } catch (_) {}
  }
  // Record this user as the active one
  try { localStorage.setItem("APPLYSMART_LAST_ACTIVE_USER", user.id); } catch (_) {}

  // ── Per-user applications key ────────────────────────────────────────────────
  // Migrate legacy "applications" key to per-user key if needed
  const userAppsKey = getApplicationsKey(user.id);
  const legacyApps = localStorage.getItem("applications");
  if (legacyApps && !localStorage.getItem(userAppsKey)) {
    // Only migrate if this is the same user who created the legacy data
    // (we can't know for sure, so only migrate if lastActiveUserId matches)
    if (!lastActiveUserId || lastActiveUserId === user.id) {
      try {
        localStorage.setItem(userAppsKey, legacyApps);
        localStorage.removeItem("applications");
      } catch (_) {}
    } else {
      // Different user — discard legacy data
      try { localStorage.removeItem("applications"); } catch (_) {}
    }
  }

  // Expose the per-user applications key so state.js can use it
  window.APPLYSMART_CURRENT_USER_ID = user.id;
  window.APPLYSMART_APPLICATIONS_KEY = userAppsKey;

  // Initialize applications after the user key is set
  if (window.initializeApplications) {
    window.initializeApplications();
  }
  // init.js runs before hydration; re-render once state is loaded from localStorage
  if (typeof window.renderTable === "function") {
    window.renderTable();
  }

  // ── Greeting ─────────────────────────────────────────────────────────────────
  const greeting = document.getElementById("dashboard-greeting");
  if (greeting) {
    greeting.textContent = `${getGreeting()}, ${user.username}!`;
  }

  // ── Logout ────────────────────────────────────────────────────────────────────
  const logoutButton = document.getElementById("logout-button");
  if (logoutButton) {
    logoutButton.addEventListener("click", () => {
      window.authStorage.logout();
      // Clear resume visual state on logout so next login starts clean
      clearResumeSessionData();
      window.location.href = "./login.html";
    });
  }
});
