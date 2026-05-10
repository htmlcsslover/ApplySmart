window.siteStorage = (() => {
  const storageKey = "applySmart.websiteState";
  const legacyTrackerStorageKey = "applySmart.trackerView";
  const defaultState = {
    auth: {
      users: [],
      currentUser: null,
    },
  };

  function canUseLocalStorage() {
    try {
      const testKey = `${storageKey}.test`;
      window.localStorage.setItem(testKey, "1");
      window.localStorage.removeItem(testKey);
      return true;
    } catch (error) {
      return false;
    }
  }

  function getSavedState() {
    if (!canUseLocalStorage()) return null;

    try {
      const savedValue = window.localStorage.getItem(storageKey);
      if (savedValue) return JSON.parse(savedValue);

      const legacyTrackerValue = window.localStorage.getItem(
        legacyTrackerStorageKey,
      );
      if (!legacyTrackerValue) return null;

      return {
        tracker: JSON.parse(legacyTrackerValue),
      };
    } catch (error) {
      return null;
    }
  }

  function saveState(state) {
    if (!canUseLocalStorage()) return;

    window.localStorage.setItem(storageKey, JSON.stringify(state));
  }

  function loadPageState(pageName) {
    const savedState = getSavedState();
    return savedState && savedState[pageName] ? savedState[pageName] : null;
  }

  function savePageState(pageName, pageState) {
    const savedState = getSavedState() || defaultState;
    saveState({
      ...savedState,
      [pageName]: pageState,
    });
  }

  function loadAuthState() {
    return loadPageState("auth") || defaultState.auth;
  }

  function saveAuthState(authState) {
    savePageState("auth", authState);
  }

  return {
    loadPageState,
    savePageState,
    loadAuthState,
    saveAuthState,
  };
})();

window.trackerStorage = (() => {
  const pageName = "tracker";

  function load() {
    return window.siteStorage.loadPageState(pageName);
  }

  function save(state) {
    window.siteStorage.savePageState(pageName, {
      viewMode: state.viewMode,
      selectedMonth: state.selectedMonth,
      selectedYear: state.selectedYear,
    });
  }

  return {
    load,
    save,
  };
})();
