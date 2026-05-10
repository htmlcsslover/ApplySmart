/**
 * state.js — Application tracker state
 *
 * Applications are stored per-user using a key derived from the user ID.
 * This ensures different accounts never see each other's data.
 *
 * Key format: applications_{userId}
 * Falls back to "applications" for backward compatibility when no user ID is set.
 */

function getApplicationsStorageKey() {
  // dashboardAuth.js sets this before state.js runs (both are deferred)
  return window.APPLYSMART_APPLICATIONS_KEY || "applications";
}

function loadApplications() {
  try {
    const key = getApplicationsStorageKey();
    const raw = localStorage.getItem(key);
    if (raw) {
      const data = JSON.parse(raw);
      return Array.isArray(data) ? data : [];
    }
    const legacy = localStorage.getItem("applications");
    if (legacy) {
      const data = JSON.parse(legacy);
      return Array.isArray(data) ? data : [];
    }
    return [];
  } catch (_) {
    return [];
  }
}

const trackerTableState = {
  applications: [],
  selectedActionRow: null,
  currentActionRowElement: null,
  pendingDeleteIndex: null,
  multiSelectMode: false,
  selectedRows: [],
  currentPage: 1,
  rowsPerPage: 5,
  searchQuery: "",
  sortMode: "az",
  dateSortDirection: "latest", // "latest" or "earliest"
};

function saveApplications() {
  try {
    const key = getApplicationsStorageKey();
    localStorage.setItem(key, JSON.stringify(trackerTableState.applications));
  } catch (_) {
    // Quota or private mode — state still updates in memory for the session
  }
}

function getApplications() {
  return trackerTableState.applications;
}

// Load applications after the user key is set (called by dashboardAuth.js)
function initializeApplications() {
  trackerTableState.applications = loadApplications();
}

window.initializeApplications = initializeApplications;
