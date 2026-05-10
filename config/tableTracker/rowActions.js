function selectRow(row, index) {
  closeActionRow();

  row.classList.add("bg-blue-50", "ring-2", "ring-blue-200", "dark:bg-blue-950/40", "dark:ring-blue-800");
  trackerTableState.selectedActionRow = row;

  const actionRow = document.createElement("tr");
  actionRow.className = "border-b border-blue-100 bg-blue-50 dark:border-blue-900 dark:bg-blue-950/40";

  actionRow.innerHTML = `
    <td colspan="4">
      <div class="flex flex-col gap-2 px-4 py-4 sm:flex-row sm:px-6">
        <button
          type="button"
          class="min-h-10 rounded-xl bg-blue-600 px-4 py-2 text-sm font-bold text-white transition hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-400"
          data-action="edit"
        >
          Edit
        </button>

        <button
          type="button"
          class="min-h-10 rounded-xl bg-red-600 px-4 py-2 text-sm font-bold text-white transition hover:bg-red-700"
          data-action="delete"
        >
          Delete
        </button>
      </div>
    </td>
  `;

  actionRow.addEventListener("click", (event) => {
    event.stopPropagation();
  });

  actionRow.querySelector('[data-action="edit"]').addEventListener("click", () => {
    editApp(index);
  });

  actionRow
    .querySelector('[data-action="delete"]')
    .addEventListener("click", () => {
      openDeleteModal(index);
    });

  row.insertAdjacentElement("afterend", actionRow);
  trackerTableState.currentActionRowElement = actionRow;
}

function closeActionRow() {
  if (trackerTableState.selectedActionRow) {
    trackerTableState.selectedActionRow.classList.remove(
      "bg-blue-50",
      "ring-2",
      "ring-blue-200",
      "dark:bg-blue-950/40",
      "dark:ring-blue-800",
    );
    trackerTableState.selectedActionRow = null;
  }

  if (trackerTableState.currentActionRowElement) {
    trackerTableState.currentActionRowElement.remove();
    trackerTableState.currentActionRowElement = null;
  }
}

function toggleMultiSelectRow(index) {
  closeActionRow();

  if (trackerTableState.selectedRows.includes(index)) {
    trackerTableState.selectedRows = trackerTableState.selectedRows.filter(
      (item) => item !== index,
    );
  } else {
    trackerTableState.selectedRows.push(index);
  }

  renderTable();
}

function resetMultiSelectButton() {
  const multiSelectBtn = document.getElementById("multiSelectBtn");
  if (!multiSelectBtn) return;

  multiSelectBtn.classList.remove("bg-blue-100", "text-blue-700");
  multiSelectBtn.classList.add("bg-white", "text-blue-500");
  multiSelectBtn.setAttribute("aria-pressed", "false");
  multiSelectBtn.setAttribute("title", "Select multiple rows");
}

function activateMultiSelectButton() {
  const multiSelectBtn = document.getElementById("multiSelectBtn");
  if (!multiSelectBtn) return;

  multiSelectBtn.classList.remove("bg-white", "text-blue-500");
  multiSelectBtn.classList.add("bg-blue-100", "text-blue-700");
  multiSelectBtn.setAttribute("aria-pressed", "true");
  multiSelectBtn.setAttribute("title", "Stop selecting rows");
}

function closeMultiSelectMode() {
  trackerTableState.multiSelectMode = false;
  trackerTableState.selectedRows = [];
  resetMultiSelectButton();
  renderTable();
}
