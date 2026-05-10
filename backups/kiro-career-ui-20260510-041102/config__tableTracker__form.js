function showForm(title, app = {}) {
  closeActionRow();

  if (trackerTableState.multiSelectMode) {
    closeMultiSelectMode();
  }

  document.getElementById("formTitle").textContent = title;
  document.getElementById("editId").value = app.id || "";
  document.getElementById("company").value = app.company || "";
  document.getElementById("role").value = app.role || "";
  document.getElementById("employmentType").value = app.employmentType || "Primary Job";
  document.getElementById("status").value = app.status || "In Review";
  document.getElementById("interviewStatus").value =
    app.interviewStatus || "No interview";
  syncApplicationStatusWithInterview();

  document.getElementById("formContainer").classList.remove("hidden");
}

function hideForm() {
  const formContainer = document.getElementById("formContainer");
  const applicationForm = document.getElementById("applicationForm");

  if (formContainer) formContainer.classList.add("hidden");
  if (applicationForm) applicationForm.reset();
}

function editApp(index) {
  showForm("Edit Application", trackerTableState.applications[index]);
}

function saveApplicationFromForm() {
  const id = document.getElementById("editId").value;
  const company = document.getElementById("company").value;
  const role = document.getElementById("role").value;
  const employmentType = document.getElementById("employmentType").value;
  const interviewStatus = document.getElementById("interviewStatus").value;
  let status = document.getElementById("status").value;

  // Auto-update status if interview status is Rejected
  if (interviewStatus === "Rejected") {
    status = "Rejected";
  } else if (interviewStatus === "Scheduled") {
    status = "In Review";
  }

  if (id) {
    const index = trackerTableState.applications.findIndex((app) => app.id == id);
    trackerTableState.applications[index] = {
      id,
      company,
      role,
      employmentType,
      interviewStatus,
      status,
    };
  } else {
    trackerTableState.applications.push({
      id: Date.now().toString(),
      company,
      role,
      employmentType,
      interviewStatus,
      status,
    });
  }

  saveApplications();
}

function syncApplicationStatusWithInterview() {
  const interviewStatus = document.getElementById("interviewStatus");
  const status = document.getElementById("status");

  if (!interviewStatus || !status) return;

  if (interviewStatus.value === "Rejected") {
    status.value = "Rejected";
  } else if (interviewStatus.value === "Scheduled") {
    status.value = "In Review";
  }
}
