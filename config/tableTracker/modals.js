function openDeleteModal(index = null) {
  trackerTableState.pendingDeleteIndex = index;
  document.getElementById("deleteModal").classList.remove("hidden");
}

function closeDeleteModal() {
  trackerTableState.pendingDeleteIndex = null;
  document.getElementById("deleteModal").classList.add("hidden");
}

function openClearAllModal() {
  if (trackerTableState.applications.length === 0) return;

  closeActionRow();

  if (trackerTableState.multiSelectMode) {
    closeMultiSelectMode();
  }

  hideForm();
  document.getElementById("clearAllModal").classList.remove("hidden");
}

function closeClearAllModal() {
  document.getElementById("clearAllModal").classList.add("hidden");
}

function confirmDelete() {
  if (trackerTableState.pendingDeleteIndex !== null) {
    trackerTableState.applications.splice(trackerTableState.pendingDeleteIndex, 1);
  } else if (trackerTableState.selectedRows.length > 0) {
    trackerTableState.applications = trackerTableState.applications.filter(
      (_, index) => !trackerTableState.selectedRows.includes(index),
    );
  }

  trackerTableState.selectedRows = [];
  trackerTableState.multiSelectMode = false;

  const totalPages = Math.max(
    1,
    Math.ceil(
      getDisplayApplicationEntries().length / trackerTableState.rowsPerPage,
    ),
  );
  if (trackerTableState.currentPage > totalPages) {
    trackerTableState.currentPage = totalPages;
  }

  saveApplications();
  closeDeleteModal();
  resetMultiSelectButton();
  renderTable();
}

function confirmClearAll() {
  trackerTableState.applications = [];
  trackerTableState.selectedRows = [];
  trackerTableState.multiSelectMode = false;
  trackerTableState.currentPage = 1;

  saveApplications();
  closeClearAllModal();
  resetMultiSelectButton();
  renderTable();
}
