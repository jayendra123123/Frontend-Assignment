// Reactive client-side store for theme, dataset mode, filters, grouping, and UI drawers.

const THEME_STORAGE_KEY = "allwork_theme";

function detectInitialTheme() {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === "light" || saved === "dark") return saved;
  } catch {
    // Ignore storage access errors in restricted contexts.
  }
  if (typeof window !== "undefined" && window.matchMedia?.("(prefers-color-scheme: dark)").matches) {
    return "dark";
  }
  return "light";
}

function detectInitialDatasetMode() {
  if (typeof window === "undefined") return "normal";
  const param = new URLSearchParams(window.location.search).get("state");
  if (param === "empty" || param === "overloaded" || param === "normal") {
    return param;
  }
  return "normal";
}

export function createInitialFilters() {
  return {
    search: "",
    quickView: "all", // all | attention | today | waiting_client | active
    client: "",
    status: "",
    priority: "",
    owner: "",
    type: "",
  };
}

export function createStore() {
  const listeners = new Set();

  const state = {
    today: "",
    baseItems: [],
    people: [],
    clients: [],
    peopleMap: new Map(),
    datasetMode: detectInitialDatasetMode(),
    theme: detectInitialTheme(),
    filters: createInitialFilters(),
    groupBy: "urgency", // urgency | client | owner | status | flat
    sortBy: "urgency", // urgency | due | priority | client
    collapsedGroups: new Set(["done"]),
    expandedGroups: new Set(), // groups where >25 items are expanded in overloaded view
    selectedItemId: null,
    mobileNavOpen: false,
    mobileFiltersOpen: false,
    loadError: null,
  };

  function notify() {
    for (const fn of listeners) {
      fn(state);
    }
  }

  function setDatasetMode(mode) {
    if (mode !== "normal" && mode !== "empty" && mode !== "overloaded") return;
    state.datasetMode = mode;
    state.selectedItemId = null;
    state.expandedGroups = new Set();
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      if (mode === "normal") url.searchParams.delete("state");
      else url.searchParams.set("state", mode);
      window.history.replaceState({}, "", url);
    }
    notify();
  }

  function setTheme(theme) {
    state.theme = theme === "dark" ? "dark" : "light";
    if (typeof document !== "undefined") {
      document.documentElement.dataset.theme = state.theme;
    }
    try {
      localStorage.setItem(THEME_STORAGE_KEY, state.theme);
    } catch {
      // Ignore storage errors.
    }
    notify();
  }

  function toggleTheme() {
    setTheme(state.theme === "dark" ? "light" : "dark");
  }

  function updateFilter(key, value) {
    state.filters[key] = value;
    // When selecting status=done explicitly, expand the done bucket so results are visible.
    if (key === "status" && value === "done") {
      state.collapsedGroups.delete("done");
    }
    notify();
  }

  function toggleQuickView(view) {
    if (view === "all") {
      state.filters.quickView = "all";
    } else {
      state.filters.quickView = state.filters.quickView === view ? "all" : view;
    }
    notify();
  }

  function clearFilters() {
    state.filters = createInitialFilters();
    notify();
  }

  function setGroupBy(groupBy) {
    state.groupBy = groupBy;
    notify();
  }

  function setSortBy(sortBy) {
    state.sortBy = sortBy;
    notify();
  }

  function toggleGroupCollapse(groupId) {
    if (state.collapsedGroups.has(groupId)) {
      state.collapsedGroups.delete(groupId);
    } else {
      state.collapsedGroups.add(groupId);
    }
    notify();
  }

  function expandGroupLimit(groupId) {
    state.expandedGroups.add(groupId);
    notify();
  }

  function selectItem(itemId) {
    state.selectedItemId = itemId;
    notify();
  }

  function setMobileNavOpen(isOpen) {
    state.mobileNavOpen = Boolean(isOpen);
    notify();
  }

  function setMobileFiltersOpen(isOpen) {
    state.mobileFiltersOpen = Boolean(isOpen);
    notify();
  }

  function setData({ today, baseItems, people, clients, peopleMap }) {
    state.today = today;
    state.baseItems = baseItems;
    state.people = people;
    state.clients = clients;
    state.peopleMap = peopleMap;
    state.loadError = null;
    notify();
  }

  function setError(message) {
    state.loadError = message;
    notify();
  }

  function subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  return {
    getState: () => state,
    subscribe,
    setData,
    setError,
    setDatasetMode,
    setTheme,
    toggleTheme,
    updateFilter,
    toggleQuickView,
    clearFilters,
    setGroupBy,
    setSortBy,
    toggleGroupCollapse,
    expandGroupLimit,
    selectItem,
    setMobileNavOpen,
    setMobileFiltersOpen,
  };
}
