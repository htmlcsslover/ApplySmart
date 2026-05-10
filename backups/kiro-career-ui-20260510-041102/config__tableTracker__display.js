function getDisplayApplicationEntries() {
  const query = trackerTableState.searchQuery.trim().toLowerCase();

  return trackerTableState.applications
    .map((app, index) => ({ app, index }))
    .filter(({ app }) => {
      if (!query) return true;

      return [app.company, app.role, app.interviewStatus, app.status].some(
        (value) => String(value || "").toLowerCase().includes(query),
      );
    })
    .sort((firstEntry, secondEntry) => {
      const firstApp = firstEntry.app;
      const secondApp = secondEntry.app;

      switch (trackerTableState.sortMode) {
        case "company":
          return compareText(firstApp.company, secondApp.company);
        case "role":
          return compareText(firstApp.role, secondApp.role);
        case "date":
          return compareNumber(secondApp.id, firstApp.id);
        case "interviewStatus":
          return compareText(firstApp.interviewStatus, secondApp.interviewStatus);
        case "status":
          return compareText(firstApp.status, secondApp.status);
        case "az":
        default:
          return (
            compareText(firstApp.company, secondApp.company) ||
            compareText(firstApp.role, secondApp.role)
          );
      }
    });
}

function compareText(firstValue, secondValue) {
  return String(firstValue || "").localeCompare(String(secondValue || ""), undefined, {
    sensitivity: "base",
  });
}

function compareNumber(firstValue, secondValue) {
  return Number(firstValue || 0) - Number(secondValue || 0);
}
