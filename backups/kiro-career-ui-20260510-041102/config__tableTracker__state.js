const trackerTableState = {
  applications: JSON.parse(localStorage.getItem("applications")) || [],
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
  localStorage.setItem(
    "applications",
    JSON.stringify(trackerTableState.applications),
  );
}

function getApplications() {
  return trackerTableState.applications;
}
