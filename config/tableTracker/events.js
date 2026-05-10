function bindTableTrackerEvents() {
  const applicationForm = document.getElementById("applicationForm");
  if (applicationForm) {
    applicationForm.addEventListener("submit", (event) => {
      event.preventDefault();

      saveApplicationFromForm();
      renderTable();
      hideForm();
    });
  }

  const interviewStatus = document.getElementById("interviewStatus");
  if (interviewStatus) {
    interviewStatus.addEventListener("change", syncApplicationStatusWithInterview);
  }

  const status = document.getElementById("status");
  if (status) {
    status.addEventListener("change", updateApplicationFormVisibility);
  }

  const applicationDatePicker = document.getElementById("applicationDatePicker");
  const applicationDateManual = document.getElementById("applicationDateManual");
  const applicationDate = document.getElementById("applicationDate");
  if (applicationDatePicker) {
    applicationDatePicker.addEventListener("change", () => {
      if (applicationDateManual) applicationDateManual.value = "";
      if (applicationDate) applicationDate.value = applicationDatePicker.value;
    });
  }
  if (applicationDateManual) {
    applicationDateManual.addEventListener("input", () => {
      if (applicationDatePicker && applicationDateManual.value.trim()) {
        applicationDatePicker.value = "";
      }
      if (applicationDate) applicationDate.value = applicationDateManual.value.trim();
    });
  }

  const description = document.getElementById("description");
  if (description) {
    description.addEventListener("input", syncDescriptionEmptyState);
  }

  const addDescriptionBtn = document.getElementById("addDescriptionBtn");
  if (addDescriptionBtn) {
    addDescriptionBtn.addEventListener("click", (event) => {
      event.stopPropagation();
      expandDescriptionInput();
    });
  }

  const multiSelectBtn = document.getElementById("multiSelectBtn");
  if (multiSelectBtn) {
    multiSelectBtn.addEventListener("click", (event) => {
      event.stopPropagation();

      closeActionRow();
      hideForm();

      trackerTableState.multiSelectMode = !trackerTableState.multiSelectMode;
      trackerTableState.selectedRows = [];

      if (trackerTableState.multiSelectMode) {
        activateMultiSelectButton();
      } else {
        resetMultiSelectButton();
      }

      renderTable();
    });
  }

  const bulkDeleteBtn = document.getElementById("bulkDeleteBtn");
  if (bulkDeleteBtn) {
    bulkDeleteBtn.addEventListener("click", (event) => {
      event.stopPropagation();

      if (trackerTableState.selectedRows.length === 0) return;

      openDeleteModal();
    });
  }

  const clearAllBtn = document.getElementById("clearAllBtn");
  if (clearAllBtn) {
    clearAllBtn.addEventListener("click", (event) => {
      event.stopPropagation();
      openClearAllModal();
    });
  }

  const searchForm = document.getElementById("searchForm");
  if (searchForm) {
    searchForm.addEventListener("submit", (event) => {
      event.preventDefault();
      event.stopPropagation();

      const searchInput = document.getElementById("searchInput");
      trackerTableState.searchQuery = searchInput ? searchInput.value : "";
      trackerTableState.currentPage = 1;
      trackerTableState.selectedRows = [];
      closeActionRow();
      renderTable();
    });
  }

  const searchInput = document.getElementById("searchInput");
  if (searchInput) {
    searchInput.addEventListener("input", () => {
      if (searchInput.value !== "") return;

      trackerTableState.searchQuery = "";
      trackerTableState.currentPage = 1;
      trackerTableState.selectedRows = [];
      closeActionRow();
      renderTable();
    });
  }

  const sortSelect = document.getElementById("sortSelect");
  if (sortSelect) {
    sortSelect.addEventListener("change", (event) => {
      trackerTableState.sortMode = event.target.value;
      trackerTableState.currentPage = 1;
      trackerTableState.selectedRows = [];
      closeActionRow();
      updateDateSortDirectionVisibility();
      renderTable();
    });
  }

  const dateSortDirection = document.getElementById("dateSortDirection");
  if (dateSortDirection) {
    dateSortDirection.addEventListener("change", (event) => {
      trackerTableState.dateSortDirection = event.target.value;
      trackerTableState.currentPage = 1;
      trackerTableState.selectedRows = [];
      closeActionRow();
      renderTable();
    });
  }

  const addBtn = document.getElementById("addBtn");
  if (addBtn) {
    addBtn.addEventListener("click", (event) => {
      event.stopPropagation();

      closeActionRow();

      if (trackerTableState.multiSelectMode) {
        closeMultiSelectMode();
      }

      showForm("Add Application");
    });
  }

  document.addEventListener("click", handlePrimaryJobDescriptionClick);
  document.addEventListener("click", handlePartTimeJobClick);

  const cancelBtn = document.getElementById("cancelBtn");
  if (cancelBtn) {
    cancelBtn.addEventListener("click", hideForm);
  }

  const deleteModalCancel = document.getElementById("deleteModalCancel");
  if (deleteModalCancel) {
    deleteModalCancel.addEventListener("click", closeDeleteModal);
  }

  const deleteModalConfirm = document.getElementById("deleteModalConfirm");
  if (deleteModalConfirm) {
    deleteModalConfirm.addEventListener("click", confirmDelete);
  }

  const clearAllModalCancel = document.getElementById("clearAllModalCancel");
  if (clearAllModalCancel) {
    clearAllModalCancel.addEventListener("click", closeClearAllModal);
  }

  const clearAllModalConfirm = document.getElementById("clearAllModalConfirm");
  if (clearAllModalConfirm) {
    clearAllModalConfirm.addEventListener("click", confirmClearAll);
  }

  const prevPageBtn = document.getElementById("prevPageBtn");
  if (prevPageBtn) {
    prevPageBtn.addEventListener("click", (event) => {
      event.stopPropagation();

      if (trackerTableState.currentPage > 1) {
        trackerTableState.currentPage--;
        trackerTableState.selectedRows = [];
        closeActionRow();
        renderTable();
      }
    });
  }

  const nextPageBtn = document.getElementById("nextPageBtn");
  if (nextPageBtn) {
    nextPageBtn.addEventListener("click", (event) => {
      event.stopPropagation();

      const totalPages = Math.ceil(
        getDisplayApplicationEntries().length / trackerTableState.rowsPerPage,
      );

      if (trackerTableState.currentPage < totalPages) {
        trackerTableState.currentPage++;
        trackerTableState.selectedRows = [];
        closeActionRow();
        renderTable();
      }
    });
  }

  document.addEventListener("click", handleDocumentClick);

  // Keyboard navigation: Escape to close modals and cancel states
  document.addEventListener("keydown", handleDocumentKeydown);
}

function handlePartTimeJobClick(event) {
  // Handle both old part-time actions and new unified other-job actions
  const editBtn = event.target.closest(
    "[data-action='editPartTimeJob'], [data-action='editOtherJob']"
  );
  const deleteBtn = event.target.closest(
    "[data-action='deletePartTimeJob'], [data-action='deleteOtherJob']"
  );
  const saveBtn = event.target.closest(
    "[data-action='savePartTimeDescription'], [data-action='saveOtherJobDescription']"
  );
  const editDescBtn = event.target.closest(
    "[data-action='editOtherJobDescription']"
  );

  if (!editBtn && !deleteBtn && !saveBtn && !editDescBtn) return;
  event.stopPropagation();

  const id = (editBtn || deleteBtn || saveBtn || editDescBtn).dataset.id;
  const index = trackerTableState.applications.findIndex((app) => app.id == id);
  if (index === -1) return;

  if (editBtn) {
    editOtherJob(id);
    return;
  }

  if (deleteBtn) {
    deleteOtherJob(id);
    return;
  }

  if (editDescBtn) {
    enableOtherJobDescriptionEdit(id);
    return;
  }

  saveOtherJobDescription(id);
}

function editOtherJob(id) {
  const index = trackerTableState.applications.findIndex((app) => app.id == id);
  if (index === -1) return;
  showForm("Edit Job", trackerTableState.applications[index]);
}

// Keep old name as alias
function editPartTimeJob(id) {
  editOtherJob(id);
}

function deleteOtherJob(id) {
  trackerTableState.applications = trackerTableState.applications.filter(
    (app) => app.id != id,
  );
  saveApplications();
  renderTable();
}

// Keep old name as alias
function deletePartTimeJob(id) {
  deleteOtherJob(id);
}

/**
 * Enables editing of the description textarea for a non-primary hired job.
 * Shows the Save Description button and hides the Edit Description button.
 */
function enableOtherJobDescriptionEdit(id) {
  const textarea = document.querySelector(`[data-other-job-description='${id}']`);
  const saveBtn = document.querySelector(`[data-action='saveOtherJobDescription'][data-id='${id}']`);
  const editDescBtn = document.querySelector(`[data-action='editOtherJobDescription'][data-id='${id}']`);

  if (textarea) {
    textarea.disabled = false;
    textarea.classList.remove("disabled:cursor-default", "disabled:border-transparent", "disabled:bg-white/50", "dark:disabled:bg-slate-900/50");
    textarea.classList.add("border-purple-300", "focus:ring-2", "focus:ring-purple-500");
    textarea.focus();
  }
  if (saveBtn) saveBtn.classList.remove("hidden");
  if (editDescBtn) editDescBtn.classList.add("hidden");
}

function saveOtherJobDescription(id) {
  // Support both old and new data attributes
  const textarea =
    document.querySelector(`[data-other-job-description='${id}']`) ||
    document.querySelector(`[data-part-time-description='${id}']`);
  const app = trackerTableState.applications.find((item) => item.id == id);
  if (!textarea || !app) return;

  app.description = textarea.value.trim();
  saveApplications();
  renderTable();
}

// Keep old name as alias
function savePartTimeDescription(id) {
  saveOtherJobDescription(id);
}

function handlePrimaryJobDescriptionClick(event) {
  const editBtn = event.target.closest("#editPrimaryJobDescriptionBtn");
  const saveBtn = event.target.closest("#savePrimaryJobDescriptionBtn");

  if (!editBtn && !saveBtn) return;
  event.stopPropagation();

  const textarea = document.getElementById("primaryJobDescription");
  const saveDescriptionBtn = document.getElementById("savePrimaryJobDescriptionBtn");
  if (!textarea || !saveDescriptionBtn) return;

  if (editBtn) {
    textarea.disabled = false;
    textarea.focus();
    saveDescriptionBtn.classList.remove("hidden");
    return;
  }

  const primaryJob = trackerTableState.applications.find(
    (app) => app.employmentType === "Primary Job" && app.status === "Hired",
  );

  if (!primaryJob) return;

  primaryJob.description = textarea.value.trim();
  saveApplications();
  renderTable();
}

function updateDateSortDirectionVisibility() {
  const dateSortDirection = document.getElementById("dateSortDirection");
  if (!dateSortDirection) return;

  if (trackerTableState.sortMode === "date") {
    dateSortDirection.classList.remove("hidden");
    dateSortDirection.value = trackerTableState.dateSortDirection || "latest";
  } else {
    dateSortDirection.classList.add("hidden");
  }
}

function handleDocumentClick(event) {
  const tableCard = document.getElementById("tableCard");
  const formContainer = document.getElementById("formContainer");
  const deleteModal = document.getElementById("deleteModal");
  const clearAllModal = document.getElementById("clearAllModal");
  const multiSelectBtn = document.getElementById("multiSelectBtn");
  const bulkDeleteBar = document.getElementById("bulkDeleteBar");

  const formCard = formContainer ? formContainer.querySelector("form") : null;
  const modalBox = deleteModal ? deleteModal.querySelector("div") : null;
  const clearAllModalBox = clearAllModal
    ? clearAllModal.querySelector("div")
    : null;

  if (
    trackerTableState.selectedActionRow &&
    tableCard &&
    !tableCard.contains(event.target)
  ) {
    closeActionRow();
  }

  if (
    trackerTableState.multiSelectMode &&
    tableCard &&
    multiSelectBtn &&
    bulkDeleteBar &&
    !tableCard.contains(event.target) &&
    !multiSelectBtn.contains(event.target) &&
    !bulkDeleteBar.contains(event.target)
  ) {
    closeMultiSelectMode();
  }

  if (
    formContainer &&
    !formContainer.classList.contains("hidden") &&
    formCard &&
    !formCard.contains(event.target) &&
    !event.target.closest("#addBtn") &&
    !event.target.closest("#multiSelectBtn")
  ) {
    hideForm();
  }

  if (
    deleteModal &&
    !deleteModal.classList.contains("hidden") &&
    modalBox &&
    !modalBox.contains(event.target)
  ) {
    closeDeleteModal();
  }

  if (
    clearAllModal &&
    !clearAllModal.classList.contains("hidden") &&
    clearAllModalBox &&
    !clearAllModalBox.contains(event.target)
  ) {
    closeClearAllModal();
  }
}

function handleDocumentKeydown(event) {
  if (event.key === "Escape") {
    // Close delete modal
    const deleteModal = document.getElementById("deleteModal");
    if (deleteModal && !deleteModal.classList.contains("hidden")) {
      closeDeleteModal();
      return;
    }

    // Close clear all modal
    const clearAllModal = document.getElementById("clearAllModal");
    if (clearAllModal && !clearAllModal.classList.contains("hidden")) {
      closeClearAllModal();
      return;
    }

    // Close form
    const formContainer = document.getElementById("formContainer");
    if (formContainer && !formContainer.classList.contains("hidden")) {
      hideForm();
      return;
    }

    // Exit multi-select mode
    if (trackerTableState.multiSelectMode) {
      closeMultiSelectMode();
      return;
    }

    // Close action row
    if (trackerTableState.selectedActionRow) {
      closeActionRow();
      return;
    }
  }

  // Enter to submit forms when in appropriate inputs
  if (event.key === "Enter") {
    const target = event.target;
    
    // Submit application form if in form (but not in textarea)
    if (target.closest("#applicationForm") && target.tagName !== "TEXTAREA") {
      event.preventDefault();
      const form = document.getElementById("applicationForm");
      if (form) form.dispatchEvent(new Event("submit"));
      return;
    }

    // Confirm delete modal if button is focused
    if (target.id === "deleteModalConfirm") {
      event.preventDefault();
      confirmDelete();
      return;
    }

    // Confirm clear all modal if button is focused
    if (target.id === "clearAllModalConfirm") {
      event.preventDefault();
      confirmClearAll();
      return;
    }
  }
}
