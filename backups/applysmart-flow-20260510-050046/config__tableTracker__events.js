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
