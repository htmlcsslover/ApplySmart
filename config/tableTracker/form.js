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
  document.getElementById("status").value = normalizeApplicationStatus(app.status) || "In Review";
  document.getElementById("interviewStatus").value =
    normalizeInterviewStatus(app.interviewStatus) || "No Interview";
  document.getElementById("description").value = app.description || "";
  document.getElementById("description").dataset.expanded = app.description ? "true" : "";
  setApplicationDateValue(app.applicationDate || app.hiredDate || "");
  syncApplicationStatusWithInterview();
  updateApplicationFormVisibility();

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
  const description = document.getElementById("description").value;
  const applicationDate = getApplicationDateValue();
  const interviewStatus = document.getElementById("interviewStatus").value;
  let status = document.getElementById("status").value;

  status = getStatusForInterview(interviewStatus, status);

  const isHiredOrResigned = status === "Hired" || status === "Resigned";

  const savedApplication = {
    id: id || Date.now().toString(),
    company,
    role,
    employmentType: isHiredOrResigned ? employmentType : "",
    interviewStatus,
    status,
    description: isHiredOrResigned ? description.trim() : "",
    applicationDate,
    hiredDate: status === "Hired" ? applicationDate : "",
  };

  if (id) {
    const index = trackerTableState.applications.findIndex((app) => app.id == id);
    if (index !== -1) {
      trackerTableState.applications[index] = savedApplication;
    }
  } else {
    trackerTableState.applications.push(savedApplication);
  }

  saveApplications();
}

function syncApplicationStatusWithInterview() {
  const interviewStatus = document.getElementById("interviewStatus");
  const status = document.getElementById("status");

  if (!interviewStatus || !status) return;

  status.value = getStatusForInterview(interviewStatus.value, status.value);
  updateApplicationFormVisibility();
}

function getStatusForInterview(interviewStatus, currentStatus) {
  switch (interviewStatus) {
    case "Passed":
      return "Hired";
    case "Scheduled":
      return "In Review";
    case "Rejected":
      return "Failed";
    case "No Interview":
      return currentStatus || "In Review";
    default:
      return currentStatus || "In Review";
  }
}

function updateApplicationFormVisibility() {
  const status = document.getElementById("status");
  const dateLabel = document.getElementById("applicationDateLabel");
  const employmentContainer = document.getElementById("employmentTypeContainer");
  const employmentType = document.getElementById("employmentType");
  const descriptionContainer = document.getElementById("descriptionContainer");
  const description = document.getElementById("description");
  const descriptionEmpty = document.getElementById("descriptionEmptyContainer");
  const isHired = status?.value === "Hired";
  const isResigned = status?.value === "Resigned";
  const showJobFields = isHired || isResigned;

  if (dateLabel) {
    dateLabel.textContent = isHired ? "Hired Date" : isResigned ? "Date of Resignation" : "Date of Application";
  }

  if (employmentContainer) {
    employmentContainer.classList.toggle("hidden", !showJobFields);
  }
  if (employmentType) {
    employmentType.disabled = !showJobFields;
    employmentType.required = showJobFields;
  }

  if (descriptionContainer) {
    descriptionContainer.classList.toggle("hidden", !showJobFields);
  }
  if (description) {
    description.disabled = !showJobFields;
  }

  syncDescriptionEmptyState();
}

function syncDescriptionEmptyState() {
  const status = document.getElementById("status");
  const description = document.getElementById("description");
  const descriptionEmpty = document.getElementById("descriptionEmptyContainer");
  if (!description || !descriptionEmpty) return;

  const showJobFields = status?.value === "Hired" || status?.value === "Resigned";
  const hasDescription = description.value.trim().length > 0;
  const isEditingDescription = description.dataset.expanded === "true";

  if (!showJobFields || hasDescription || isEditingDescription) {
    descriptionEmpty.classList.add("hidden");
    description.classList.remove("hidden");
    return;
  }

  descriptionEmpty.classList.remove("hidden");
  description.classList.add("hidden");
}

function expandDescriptionInput() {
  const description = document.getElementById("description");
  if (!description) return;

  description.dataset.expanded = "true";
  syncDescriptionEmptyState();
  description.focus();
}

function setApplicationDateValue(value) {
  const savedValue = String(value || "");
  const hidden = document.getElementById("applicationDate");
  const picker = document.getElementById("applicationDatePicker");
  const manual = document.getElementById("applicationDateManual");

  if (hidden) hidden.value = savedValue;
  if (picker) picker.value = /^\d{4}-\d{2}-\d{2}$/.test(savedValue) ? savedValue : "";
  if (manual) manual.value = /^\d{4}-\d{2}-\d{2}$/.test(savedValue) ? "" : savedValue;
}

function getApplicationDateValue() {
  const hidden = document.getElementById("applicationDate");
  const picker = document.getElementById("applicationDatePicker");
  const manual = document.getElementById("applicationDateManual");
  const manualValue = manual?.value.trim() || "";
  const pickerValue = picker?.value || "";
  const value = manualValue || pickerValue;

  if (hidden) hidden.value = value;
  return value;
}

function normalizeInterviewStatus(value) {
  if (value === "Pending" || value === "No interview") return "No Interview";
  if (value === "Completed") return "Passed";
  return value;
}

function normalizeApplicationStatus(value) {
  if (value === "Rejected") return "Failed";
  return value;
}
