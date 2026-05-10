const paginationState = new Map();

export function createPaginatedRenderer({
  items,
  containerId,
  paginationContainerId,
  prevBtnId,
  nextBtnId,
  pageTextId,
  renderItem,
  itemsPerPage = 3,
}) {
  const normalizedItems = Array.isArray(items) ? items : [];
  const key = containerId;
  const current = paginationState.get(key) || 1;
  const totalPages = Math.max(1, Math.ceil(normalizedItems.length / itemsPerPage));
  const page = Math.min(Math.max(1, current), totalPages);

  paginationState.set(key, page);
  renderPage({
    items: normalizedItems,
    containerId,
    paginationContainerId,
    prevBtnId,
    nextBtnId,
    pageTextId,
    renderItem,
    itemsPerPage,
    page,
    totalPages,
  });

  wirePaginationButton(prevBtnId, key, -1, () =>
    createPaginatedRenderer({
      items: normalizedItems,
      containerId,
      paginationContainerId,
      prevBtnId,
      nextBtnId,
      pageTextId,
      renderItem,
      itemsPerPage,
    }),
  );
  wirePaginationButton(nextBtnId, key, 1, () =>
    createPaginatedRenderer({
      items: normalizedItems,
      containerId,
      paginationContainerId,
      prevBtnId,
      nextBtnId,
      pageTextId,
      renderItem,
      itemsPerPage,
    }),
  );
}

export function resetPagination(containerId = null) {
  if (containerId) {
    paginationState.delete(containerId);
    return;
  }
  paginationState.clear();
}

function renderPage(config) {
  const {
    items,
    containerId,
    paginationContainerId,
    prevBtnId,
    nextBtnId,
    pageTextId,
    renderItem,
    itemsPerPage,
    page,
    totalPages,
  } = config;
  const container = document.getElementById(containerId);
  if (!container) return;

  const start = (page - 1) * itemsPerPage;
  container.innerHTML = items.slice(start, start + itemsPerPage).map(renderItem).join("");

  const pagination = document.getElementById(paginationContainerId);
  if (!pagination) return;

  if (items.length <= itemsPerPage) {
    pagination.classList.add("hidden");
    return;
  }

  pagination.classList.remove("hidden");
  const text = document.getElementById(pageTextId);
  if (text) text.textContent = `Page ${page} of ${totalPages}`;

  const prev = document.getElementById(prevBtnId);
  const next = document.getElementById(nextBtnId);
  if (prev) prev.disabled = page <= 1;
  if (next) next.disabled = page >= totalPages;
}

function wirePaginationButton(id, key, direction, rerender) {
  const button = document.getElementById(id);
  if (!button || button.dataset.paginationWired === "true") return;

  button.dataset.paginationWired = "true";
  button.addEventListener("click", () => {
    paginationState.set(key, (paginationState.get(key) || 1) + direction);
    rerender();
  });
}
