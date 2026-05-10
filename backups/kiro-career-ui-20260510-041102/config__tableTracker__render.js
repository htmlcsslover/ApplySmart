function renderTable() {
  renderPrimaryJobContainer();
  renderPartTimeJobsContainer();
  renderApplicationTable();
}

function renderPrimaryJobContainer() {
  const container = document.getElementById("primaryJobContainer");
  if (!container) return;

  const primaryJob = trackerTableState.applications.find(
    app => app.employmentType === "Primary Job" && app.status === "Hired"
  );

  if (!primaryJob) {
    container.classList.add("hidden");
    return;
  }

  container.classList.remove("hidden");
  container.innerHTML = `
    <div class="rounded-2xl border border-blue-200 bg-blue-50 p-4 shadow-sm dark:border-blue-800 dark:bg-blue-950/20 mb-6">
      <div class="flex items-center justify-between mb-3">
        <div class="flex items-center gap-2">
          <svg class="h-5 w-5 text-blue-600 dark:text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"></path>
          </svg>
          <h3 class="text-base font-bold text-blue-900 dark:text-blue-100">Primary Job</h3>
        </div>
        <button id="editPrimaryJobDescriptionBtn" class="text-xs text-blue-600 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-300">Edit Description</button>
      </div>
      <div class="space-y-2">
        <div class="flex items-baseline gap-2">
          <p class="text-lg font-bold text-slate-900 dark:text-white">${primaryJob.role || ""}</p>
          <p class="text-sm text-slate-600 dark:text-slate-400">at ${primaryJob.company || ""}</p>
        </div>
        <div id="primaryJobDescription" class="text-sm text-slate-700 dark:text-slate-300 mt-2 p-2 bg-white/50 rounded-lg dark:bg-slate-900/50">
          ${primaryJob.description || "No description provided"}
        </div>
        <div class="flex gap-2 mt-2">
          <span class="px-2 py-0.5 rounded-full text-xs bg-blue-200 text-blue-800 dark:bg-blue-900 dark:text-blue-200">Primary Job</span>
          <span class="px-2 py-0.5 rounded-full text-xs bg-green-200 text-green-800 dark:bg-green-900 dark:text-green-200">Hired</span>
        </div>
      </div>
    </div>
  `;
}

function renderPartTimeJobsContainer() {
  const container = document.getElementById("partTimeJobsContainer");
  if (!container) return;

  const partTimeJobs = trackerTableState.applications.filter(
    app => app.employmentType === "Part Time" && app.status === "Hired"
  );

  if (partTimeJobs.length === 0) {
    container.classList.add("hidden");
    return;
  }

  container.classList.remove("hidden");
  container.innerHTML = `
    <div class="rounded-2xl border border-purple-200 bg-purple-50 p-4 shadow-sm dark:border-purple-800 dark:bg-purple-950/20 mb-6">
      <div class="flex items-center gap-2 mb-3">
        <svg class="h-5 w-5 text-purple-600 dark:text-purple-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"></path>
        </svg>
        <h3 class="text-base font-bold text-purple-900 dark:text-purple-100">Part-Time Jobs</h3>
      </div>
      <div class="space-y-2">
        ${partTimeJobs.map(job => `
          <div class="rounded-xl border border-purple-200 bg-white p-3 dark:border-purple-800 dark:bg-slate-900">
            <div class="flex items-baseline gap-2">
              <p class="font-bold text-slate-900 dark:text-white">${job.role || ""}</p>
              <p class="text-sm text-slate-600 dark:text-slate-400">at ${job.company || ""}</p>
            </div>
            ${job.description ? `<p class="text-xs text-slate-500 dark:text-slate-400 mt-1">${job.description}</p>` : ""}
            <div class="flex gap-2 mt-1">
              <span class="px-2 py-0.5 rounded-full text-xs bg-purple-200 text-purple-800 dark:bg-purple-900 dark:text-purple-200">Part Time</span>
              <span class="px-2 py-0.5 rounded-full text-xs bg-green-200 text-green-800 dark:bg-green-900 dark:text-green-200">Hired</span>
            </div>
          </div>
        `).join("")}
      </div>
    </div>
  `;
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
      <td class="px-4 py-4 sm:px-6">${app.company || ""}</td>
      <td class="px-4 py-4 sm:px-6">${app.role || ""}</td>

      <td class="px-4 py-4 sm:px-6">
        <span class="px-2 py-1 rounded-full text-xs ${getInterviewClass(app.interviewStatus)}">
          ${app.interviewStatus || "No interview"}
        </span>
      </td>

      <td class="px-4 py-4 sm:px-6">
        <span class="px-2 py-1 rounded-full text-xs ${getStatusClass(app.status)}">
          ${app.status || "In Review"}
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
