// Current job pagination state
let currentJobPage = 1;
const CURRENT_JOBS_PER_PAGE = 3;

function renderTable() {
  renderCurrentJobContainer();
  renderApplicationTable();
}

// Employment types that are "non-primary hired" jobs
const OTHER_HIRED_TYPES = ["Part Time", "Internship", "Freelance", "Contract", "Temporary", "Other"];

/**
 * Renders the dedicated current job container outside the main application table.
 * Groups jobs by employment type and shows them as read-only cards with pagination.
 * If no current jobs exist, shows a friendly empty state.
 */
function renderCurrentJobContainer() {
  const container = document.getElementById("currentJobContainer");
  if (!container) return;

  const hiredJobs = trackerTableState.applications.filter(app => app.status === "Hired");

  if (hiredJobs.length === 0) {
    container.innerHTML = `
      <div class="rounded-2xl border border-slate-200 bg-slate-50 p-6 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <svg class="mx-auto h-12 w-12 text-slate-400 dark:text-slate-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"></path>
        </svg>
        <h3 class="mt-3 text-base font-bold text-slate-900 dark:text-white">No Current Employment</h3>
        <p class="mt-1 text-sm text-slate-600 dark:text-slate-400">Add an application and mark it as "Hired" to see it here.</p>
      </div>
    `;
    return;
  }

  // Calculate pagination
  const totalPages = Math.max(1, Math.ceil(hiredJobs.length / CURRENT_JOBS_PER_PAGE));
  currentJobPage = Math.max(1, Math.min(currentJobPage, totalPages));
  const startIndex = (currentJobPage - 1) * CURRENT_JOBS_PER_PAGE;
  const pageJobs = hiredJobs.slice(startIndex, startIndex + CURRENT_JOBS_PER_PAGE);

  // Group jobs by employment type (for pagination page only)
  const jobsByType = {};
  pageJobs.forEach(job => {
    const type = job.employmentType || "Unknown Employment Type";
    if (!jobsByType[type]) {
      jobsByType[type] = [];
    }
    jobsByType[type].push(job);
  });

  // Define colors for each employment type
  const typeColors = {
    "Primary Job": { border: "border-blue-200", bg: "bg-blue-50", darkBorder: "dark:border-blue-800", darkBg: "dark:bg-blue-950/20", title: "text-blue-900 dark:text-blue-100", badge: "bg-blue-200 text-blue-800 dark:bg-blue-900 dark:text-blue-200" },
    "Part Time": { border: "border-purple-200", bg: "bg-purple-50", darkBorder: "dark:border-purple-800", darkBg: "dark:bg-purple-950/20", title: "text-purple-900 dark:text-purple-100", badge: "bg-purple-200 text-purple-800 dark:bg-purple-900 dark:text-purple-200" },
    "Internship": { border: "border-teal-200", bg: "bg-teal-50", darkBorder: "dark:border-teal-800", darkBg: "dark:bg-teal-950/20", title: "text-teal-900 dark:text-teal-100", badge: "bg-teal-200 text-teal-800 dark:bg-teal-900 dark:text-teal-200" },
    "Freelance": { border: "border-amber-200", bg: "bg-amber-50", darkBorder: "dark:border-amber-800", darkBg: "dark:bg-amber-950/20", title: "text-amber-900 dark:text-amber-100", badge: "bg-amber-200 text-amber-800 dark:bg-amber-900 dark:text-amber-200" },
    "Contract": { border: "border-indigo-200", bg: "bg-indigo-50", darkBorder: "dark:border-indigo-800", darkBg: "dark:bg-indigo-950/20", title: "text-indigo-900 dark:text-indigo-100", badge: "bg-indigo-200 text-indigo-800 dark:bg-indigo-900 dark:text-indigo-200" },
    "Temporary": { border: "border-pink-200", bg: "bg-pink-50", darkBorder: "dark:border-pink-800", darkBg: "dark:bg-pink-950/20", title: "text-pink-900 dark:text-pink-100", badge: "bg-pink-200 text-pink-800 dark:bg-pink-900 dark:text-pink-200" },
  };

  const defaultColor = { border: "border-slate-200", bg: "bg-slate-50", darkBorder: "dark:border-slate-800", darkBg: "dark:bg-slate-950/20", title: "text-slate-900 dark:text-slate-100", badge: "bg-slate-200 text-slate-800 dark:bg-slate-900 dark:text-slate-200" };

  let html = "";
  Object.entries(jobsByType).forEach(([type, jobs]) => {
    const colors = typeColors[type] || defaultColor;
    const typeLabel = type === "Primary Job" ? "Full-time" : type;

    html += `
      <div class="rounded-2xl border ${colors.border} ${colors.bg} p-5 shadow-sm ${colors.darkBorder} ${colors.darkBg} mb-4 last:mb-0">
        <div class="flex items-center gap-2 mb-4">
          <svg class="h-5 w-5 ${colors.title.replace("text-", "text-").replace("dark:text-", "dark:text-").split(" ")[0]}" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"></path>
          </svg>
          <h3 class="text-base font-bold ${colors.title}">${esc(typeLabel)}</h3>
        </div>
        <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          ${jobs.map(job => `
            <article class="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-900 focus-within:ring-2 focus-within:ring-blue-500 focus-within:border-blue-500 transition">
              <div class="flex flex-col gap-2">
                <p class="break-words font-bold text-slate-900 dark:text-white">${esc(job.role)}</p>
                <p class="break-words text-sm text-slate-600 dark:text-slate-400">${esc(job.company)}</p>
                <div class="flex flex-wrap gap-2 mt-1">
                  <span class="rounded-full px-2 py-0.5 text-xs font-semibold ${colors.badge}">${esc(typeLabel)}</span>
                  <span class="rounded-full bg-green-200 px-2 py-0.5 text-xs font-semibold text-green-800 dark:bg-green-900 dark:text-green-200">Hired</span>
                </div>
              </div>
            </article>
          `).join("")}
        </div>
      </div>
    `;
  });

  // Add pagination controls if needed
  if (totalPages > 1) {
    html += `
      <div class="flex items-center justify-between mt-4 pt-4 border-t border-slate-200 dark:border-slate-700">
        <button
          id="currentJobPrevBtn"
          type="button"
          class="min-h-9 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-sm font-bold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:hover:bg-slate-800"
          ${currentJobPage === 1 ? 'disabled' : ''}
        >
          ← Previous
        </button>
        <p class="text-sm text-slate-500 dark:text-slate-400">Page ${currentJobPage} of ${totalPages}</p>
        <button
          id="currentJobNextBtn"
          type="button"
          class="min-h-9 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-sm font-bold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:hover:bg-slate-800"
          ${currentJobPage === totalPages ? 'disabled' : ''}
        >
          Next →
        </button>
      </div>
    `;
  }

  container.innerHTML = html;

  // Add pagination event listeners
  const prevBtn = document.getElementById("currentJobPrevBtn");
  const nextBtn = document.getElementById("currentJobNextBtn");
  
  if (prevBtn) {
    prevBtn.addEventListener("click", () => {
      if (currentJobPage > 1) {
        currentJobPage--;
        renderCurrentJobContainer();
      }
    });
  }
  
  if (nextBtn) {
    nextBtn.addEventListener("click", () => {
      if (currentJobPage < totalPages) {
        currentJobPage++;
        renderCurrentJobContainer();
      }
    });
  }
}

// Keep old name as alias so any existing references don't break
function renderPartTimeJobsContainer() {
  renderCurrentJobContainer();
}

window.renderTable = renderTable;

function esc(text) {
  const map = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" };
  return String(text || "").replace(/[&<>"']/g, (m) => map[m]);
}

function renderApplicationTable() {
  const tbody = document.getElementById("tableBody");
  if (!tbody) return;

  tbody.innerHTML = "";
  trackerTableState.selectedActionRow = null;
  trackerTableState.currentActionRowElement = null;

  const startIndex =
    (trackerTableState.currentPage - 1) * trackerTableState.rowsPerPage;
  const endIndex = startIndex + trackerTableState.rowsPerPage;
  const visibleApplications = getDisplayApplicationEntries().slice(
    startIndex,
    endIndex,
  );

  visibleApplications.forEach(({ app, index }) => {
    const row = document.createElement("tr");
    const isSelected = trackerTableState.selectedRows.includes(index);

    row.className = `cursor-pointer border-b border-slate-100 text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-800 dark:text-slate-200 dark:hover:bg-slate-900 ${
      isSelected ? "bg-red-50 ring-2 ring-red-200 dark:bg-red-950/40 dark:ring-red-800" : ""
    }`;

    row.innerHTML = `
      <td class="max-w-[10rem] min-w-0 break-words px-4 py-4 sm:max-w-none sm:px-6">${esc(app.company || "")}</td>
      <td class="max-w-[10rem] min-w-0 break-words px-4 py-4 sm:max-w-none sm:px-6">${esc(app.role || "")}</td>

      <td class="min-w-0 px-4 py-4 sm:px-6">
        <span class="inline-flex max-w-full flex-wrap px-2 py-1 rounded-full text-xs ${getInterviewClass(app.interviewStatus)}">
          ${esc(app.interviewStatus || "No Interview")}
        </span>
      </td>

      <td class="min-w-0 px-4 py-4 sm:px-6">
        <span class="inline-flex max-w-full flex-wrap px-2 py-1 rounded-full text-xs ${getStatusClass(app.status)}">
          ${esc(app.status || "In Review")}
        </span>
      </td>
    `;

    row.addEventListener("click", (event) => {
      event.stopPropagation();

      if (trackerTableState.multiSelectMode) {
        toggleMultiSelectRow(index);
      } else {
        selectRow(row, index);
      }
    });

    tbody.appendChild(row);
  });

  updateBulkDeleteBar();
  updateClearAllButton();
  updatePagination();
}

function updatePagination() {
  const paginationContainer = document.getElementById("paginationContainer");
  const paginationText = document.getElementById("paginationText");
  const prevPageBtn = document.getElementById("prevPageBtn");
  const nextPageBtn = document.getElementById("nextPageBtn");

  if (!paginationContainer || !paginationText || !prevPageBtn || !nextPageBtn) {
    return;
  }

  const totalPages = Math.ceil(
    getDisplayApplicationEntries().length / trackerTableState.rowsPerPage,
  );

  if (totalPages <= 1) {
    paginationContainer.classList.add("hidden");
    return;
  }

  paginationContainer.classList.remove("hidden");
  paginationText.textContent = `Showing ${trackerTableState.currentPage} out of ${totalPages} pages`;

  prevPageBtn.disabled = trackerTableState.currentPage === 1;
  nextPageBtn.disabled = trackerTableState.currentPage === totalPages;

  prevPageBtn.classList.toggle("opacity-50", trackerTableState.currentPage === 1);
  prevPageBtn.classList.toggle(
    "cursor-not-allowed",
    trackerTableState.currentPage === 1,
  );

  nextPageBtn.classList.toggle(
    "opacity-50",
    trackerTableState.currentPage === totalPages,
  );
  nextPageBtn.classList.toggle(
    "cursor-not-allowed",
    trackerTableState.currentPage === totalPages,
  );
}

function updateBulkDeleteBar() {
  const bulkDeleteBar = document.getElementById("bulkDeleteBar");
  const bulkDeleteBtn = document.getElementById("bulkDeleteBtn");
  if (!bulkDeleteBar) return;

  if (trackerTableState.multiSelectMode) {
    bulkDeleteBar.classList.remove("hidden");
  } else {
    bulkDeleteBar.classList.add("hidden");
  }

  if (!bulkDeleteBtn) return;

  const selectedCount = trackerTableState.selectedRows.length;
  const hasSelectedRows = selectedCount > 0;
  bulkDeleteBtn.disabled = !hasSelectedRows;
  bulkDeleteBtn.textContent = hasSelectedRows
    ? `Delete Selected (${selectedCount})`
    : "Select rows to delete";
  bulkDeleteBtn.classList.toggle("opacity-50", !hasSelectedRows);
  bulkDeleteBtn.classList.toggle("cursor-not-allowed", !hasSelectedRows);
}

function updateClearAllButton() {
  const clearAllBtn = document.getElementById("clearAllBtn");
  if (!clearAllBtn) return;

  clearAllBtn.disabled = trackerTableState.applications.length === 0;
}
