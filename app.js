import {
  buildItemsForDatasetMode,
  buildPeopleMap,
  computeSummary,
  enrichItems,
  filterItems,
  groupItems,
  loadWorkspaceData,
  sortItems,
} from "./src/data.js";
import {
  renderDatasetControls,
  renderDetailDrawer,
  renderHeaderSubtitle,
  renderMobileNav,
  renderSidebar,
  renderThemeControls,
  renderTriageStrip,
  renderWorkBoard,
  syncFilterControls,
} from "./src/render.js";
import { createStore } from "./src/state.js";

const store = createStore();

let cachedMode = null;
let cachedBaseRef = null;
let cachedEnriched = [];

function getEnrichedItems(state) {
  if (cachedMode === state.datasetMode && cachedBaseRef === state.baseItems) {
    return cachedEnriched;
  }
  const rawItems = buildItemsForDatasetMode(state.baseItems, state.datasetMode);
  cachedEnriched = enrichItems(rawItems, state.today, state.peopleMap);
  cachedMode = state.datasetMode;
  cachedBaseRef = state.baseItems;
  return cachedEnriched;
}

function renderAll(state) {
  const enriched = getEnrichedItems(state);
  const summary = computeSummary(enriched, state.clients, state.people);
  const filtered = filterItems(enriched, state.filters);
  const sorted = sortItems(filtered, state.sortBy);
  const groups = groupItems(sorted, state.groupBy, state.peopleMap);

  renderThemeControls(state.theme);
  renderDatasetControls(state.datasetMode);
  renderMobileNav(state.mobileNavOpen);
  renderHeaderSubtitle(state, summary, filtered.length);
  renderSidebar(state, summary);
  renderTriageStrip(state, summary);
  syncFilterControls(state, summary);
  renderWorkBoard(state, summary, groups, filtered.length);
  renderDetailDrawer(state, enriched);
}

function wireEvents() {
  // Delegated click handler for interactive UI elements
  document.addEventListener("click", (event) => {
    const target = event.target.closest("button");
    if (!target) return;

    if (target.dataset.action === "toggle-theme") {
      store.toggleTheme();
      return;
    }

    if (target.dataset.dataset) {
      store.setDatasetMode(target.dataset.dataset);
      return;
    }

    if (target.dataset.quickView) {
      store.updateFilter("client", "");
      store.updateFilter("owner", "");
      store.toggleQuickView(target.dataset.quickView);
      store.setMobileNavOpen(false);
      return;
    }

    if (target.dataset.kpiView) {
      store.toggleQuickView(target.dataset.kpiView);
      return;
    }

    if (target.dataset.navClient) {
      const next = store.getState().filters.client === target.dataset.navClient ? "" : target.dataset.navClient;
      store.updateFilter("client", next);
      store.setMobileNavOpen(false);
      return;
    }

    if (target.dataset.navOwner) {
      const next = store.getState().filters.owner === target.dataset.navOwner ? "" : target.dataset.navOwner;
      store.updateFilter("owner", next);
      store.setMobileNavOpen(false);
      return;
    }

    if (target.dataset.clearFilter) {
      const key = target.dataset.clearFilter;
      store.updateFilter(key, key === "quickView" ? "all" : "");
      return;
    }

    if (target.dataset.action === "clear-filters") {
      store.clearFilters();
      return;
    }

    if (target.dataset.toggleGroup) {
      store.toggleGroupCollapse(target.dataset.toggleGroup);
      return;
    }

    if (target.dataset.expandGroup) {
      store.expandGroupLimit(target.dataset.expandGroup);
      return;
    }

    if (target.dataset.itemId) {
      store.selectItem(target.dataset.itemId);
      return;
    }

    if (target.dataset.action === "close-drawer") {
      store.selectItem(null);
      return;
    }

    if (target.dataset.filterOwner) {
      store.updateFilter("owner", target.dataset.filterOwner);
      store.selectItem(null);
      return;
    }

    if (target.dataset.filterClient) {
      store.updateFilter("client", target.dataset.filterClient);
      store.selectItem(null);
      return;
    }

    if (target.dataset.filterType) {
      store.updateFilter("type", target.dataset.filterType);
      store.selectItem(null);
    }
  });

  // Backdrops & mobile drawers
  document.getElementById("drawer-backdrop").addEventListener("click", () => store.selectItem(null));
  document.getElementById("sidebar-backdrop").addEventListener("click", () => store.setMobileNavOpen(false));
  document.getElementById("mobile-nav-open").addEventListener("click", () => store.setMobileNavOpen(true));
  document.getElementById("mobile-nav-close").addEventListener("click", () => store.setMobileNavOpen(false));

  document.getElementById("mobile-filters-toggle").addEventListener("click", () => {
    store.setMobileFiltersOpen(!store.getState().mobileFiltersOpen);
  });

  // Search & Select controls
  document.getElementById("search-input").addEventListener("input", (event) => {
    store.updateFilter("search", event.target.value);
  });

  document.getElementById("group-by-select").addEventListener("change", (event) => {
    store.setGroupBy(event.target.value);
  });

  document.getElementById("sort-by-select").addEventListener("change", (event) => {
    store.setSortBy(event.target.value);
  });

  document.getElementById("filter-status").addEventListener("change", (event) => {
    store.updateFilter("status", event.target.value);
  });

  document.getElementById("filter-client").addEventListener("change", (event) => {
    store.updateFilter("client", event.target.value);
  });

  document.getElementById("filter-owner").addEventListener("change", (event) => {
    store.updateFilter("owner", event.target.value);
  });

  document.getElementById("filter-priority").addEventListener("change", (event) => {
    store.updateFilter("priority", event.target.value);
  });

  document.getElementById("filter-type").addEventListener("change", (event) => {
    store.updateFilter("type", event.target.value);
  });

  // Keyboard shortcuts: "/" focuses search, "Escape" closes drawers
  document.addEventListener("keydown", (event) => {
    if (event.key === "/" && document.activeElement?.tagName !== "INPUT" && document.activeElement?.tagName !== "SELECT") {
      event.preventDefault();
      document.getElementById("search-input").focus();
      return;
    }
    if (event.key === "Escape") {
      const state = store.getState();
      if (state.selectedItemId) {
        store.selectItem(null);
      } else if (state.mobileNavOpen) {
        store.setMobileNavOpen(false);
      }
    }
  });

  // Back-to-top visibility on scroll (useful in 5x overloaded state)
  const backToTopBtn = document.getElementById("back-to-top");
  window.addEventListener(
    "scroll",
    () => {
      backToTopBtn.hidden = window.scrollY < 480;
    },
    { passive: true }
  );
  backToTopBtn.addEventListener("click", () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  });
}

async function init() {
  document.documentElement.dataset.theme = store.getState().theme;
  store.subscribe(renderAll);
  wireEvents();

  try {
    const { today, baseItems, people, clients } = await loadWorkspaceData();
    const peopleMap = buildPeopleMap(people);
    store.setData({ today, baseItems, people, clients, peopleMap });
  } catch (err) {
    store.setError(err instanceof Error ? err.message : String(err));
  }
}

init();
