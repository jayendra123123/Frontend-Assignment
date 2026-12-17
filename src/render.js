import { PRIORITY_META, STATUS_META, formatDueShort } from "./data.js";

const GROUP_ROW_CAP = 25;

const SUN_SVG = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><line x1="12" y1="2" x2="12" y2="5"/><line x1="12" y1="19" x2="12" y2="22"/><line x1="4.93" y1="4.93" x2="7.05" y2="7.05"/><line x1="16.95" y1="16.95" x2="19.07" y2="19.07"/><line x1="2" y1="12" x2="5" y2="12"/><line x1="19" y1="12" x2="22" y2="12"/><line x1="4.93" y1="19.07" x2="7.05" y2="16.95"/><line x1="16.95" y1="7.05" x2="19.07" y2="4.93"/></svg>`;
const MOON_SVG = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>`;
const CHEVRON_SVG = `<svg class="group-chevron" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><polyline points="6 9 12 15 18 9"/></svg>`;

export function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => {
    switch (char) {
      case "&":
        return "&amp;";
      case "<":
        return "&lt;";
      case ">":
        return "&gt;";
      case '"':
        return "&quot;";
      case "'":
        return "&#39;";
      default:
        return char;
    }
  });
}

function renderStatusPill(item) {
  return `<span class="status-pill is-${escapeHtml(item.status)}"><span class="status-glyph" aria-hidden="true"></span>${escapeHtml(item.statusLabel)}</span>`;
}

function renderPriorityCell(priority) {
  if (priority === "normal") {
    return `<span class="priority-normal-dash" title="Normal priority">—</span>`;
  }
  const label = PRIORITY_META[priority]?.label || priority;
  return `<span class="priority-pill is-${escapeHtml(priority)}">${escapeHtml(label)}</span>`;
}

function renderRow(item, selectedItemId) {
  const rowClasses = [
    "work-row",
    item.isBlocked ? "is-blocked" : "",
    item.isOverdue ? "is-overdue" : "",
    item.isDueToday ? "is-today" : "",
    item.isDone ? "is-done" : "",
    item.id === selectedItemId ? "is-selected" : "",
  ]
    .filter(Boolean)
    .join(" ");

  const dueRelClasses = [
    "due-relative",
    item.isOverdue ? "is-overdue" : "",
    item.isDueToday ? "is-today" : "",
    item.isDone ? "is-done" : "",
  ]
    .filter(Boolean)
    .join(" ");

  const ownerChips = item.ownerDetails
    .map(
      (o) =>
        `<span class="owner-chip" title="${escapeHtml(`${o.name} · ${o.role}`)}">${escapeHtml(o.initials)}</span>`
    )
    .join("");

  const showBrandLine = item.brand && item.brand !== item.client;

  return `
    <button type="button" class="${rowClasses}" data-item-id="${escapeHtml(item.id)}" aria-label="${escapeHtml(`${item.id}: ${item.title}, ${item.statusLabel}, ${item.dueRelative}`)}">
      <div class="cell-status">${renderStatusPill(item)}</div>
      <div class="cell-job">
        <div class="job-title">${escapeHtml(item.title)}</div>
        <div class="job-meta">
          <span class="job-id">${escapeHtml(item.id)}</span>
          <span>·</span>
          <span>${escapeHtml(item.type)}</span>
        </div>
      </div>
      <div class="cell-client">
        <div class="client-name">${escapeHtml(item.client)}</div>
        ${showBrandLine ? `<div class="brand-name">${escapeHtml(item.brand)}</div>` : ""}
      </div>
      <div class="cell-owners">${ownerChips}</div>
      <div class="cell-priority">${renderPriorityCell(item.priority)}</div>
      <div class="cell-due">
        <span class="${dueRelClasses}">${escapeHtml(item.dueRelative)}</span>
        <span class="due-date">${escapeHtml(item.dueShort)}</span>
      </div>
    </button>
  `;
}

export function renderThemeControls(theme) {
  const isDark = theme === "dark";
  document.querySelectorAll(".theme-icon").forEach((el) => {
    el.innerHTML = isDark ? SUN_SVG : MOON_SVG;
  });
  document.querySelectorAll(".theme-label").forEach((el) => {
    el.textContent = isDark ? "Light" : "Dark";
  });
}

export function renderDatasetControls(datasetMode) {
  document.querySelectorAll("[data-dataset]").forEach((btn) => {
    const active = btn.dataset.dataset === datasetMode;
    btn.classList.toggle("is-active", active);
    btn.setAttribute("aria-pressed", String(active));
  });
}

export function renderSidebar(state, summary) {
  const { filters, today } = state;
  const todayPill = document.getElementById("today-pill");
  if (todayPill) {
    todayPill.textContent = today ? `Today · ${formatDueShort(today)}, ${today.slice(0, 4)}` : "Today";
  }

  const viewsEl = document.getElementById("nav-views");
  const views = [
    { id: "all", label: "All work", count: summary.total, alert: 0, alertKind: "" },
    { id: "attention", label: "Needs attention", count: summary.attention, alert: summary.attention, alertKind: "attention" },
    { id: "today", label: "Due today", count: summary.dueToday, alert: summary.dueToday, alertKind: "today" },
    { id: "waiting_client", label: "Waiting on client", count: summary.waitingClient, alert: summary.waitingClientOverdue, alertKind: "review" },
  ];

  viewsEl.innerHTML = views
    .map((v) => {
      const isActive = filters.quickView === v.id && !filters.client && !filters.owner;
      const badgeHtml =
        v.alert > 0 && v.id !== "all"
          ? `<span class="nav-alert ${v.alertKind === "today" ? "is-today" : v.alertKind === "review" ? "is-review" : ""}">${v.alert}</span>`
          : `<span class="nav-count">${v.count}</span>`;
      return `
        <button type="button" class="nav-item ${isActive ? "is-active" : ""}" data-quick-view="${v.id}">
          <span class="nav-item-main"><span class="nav-item-label">${escapeHtml(v.label)}</span></span>
          <span class="nav-badges">${badgeHtml}</span>
        </button>
      `;
    })
    .join("");

  const clientsEl = document.getElementById("client-links");
  clientsEl.innerHTML = [...summary.byClient.values()]
    .map((c) => {
      const isActive = filters.client === c.name;
      return `
        <button type="button" class="nav-item ${isActive ? "is-active" : ""}" data-nav-client="${escapeHtml(c.name)}">
          <span class="nav-item-main"><span class="nav-item-label">${escapeHtml(c.name)}</span></span>
          <span class="nav-badges">
            ${c.attention > 0 ? `<span class="nav-alert" title="${c.attention} blocked or overdue">${c.attention}</span>` : ""}
            <span class="nav-count">${c.active}</span>
          </span>
        </button>
      `;
    })
    .join("");

  const ownersEl = document.getElementById("owner-links");
  ownersEl.innerHTML = [...summary.byOwner.values()]
    .map((o) => {
      const isActive = filters.owner === o.initials;
      return `
        <button type="button" class="nav-item ${isActive ? "is-active" : ""}" data-nav-owner="${escapeHtml(o.initials)}" title="${escapeHtml(`${o.name} · ${o.role}`)}">
          <span class="nav-item-main">
            <span class="nav-avatar">${escapeHtml(o.initials)}</span>
            <span class="nav-item-label">${escapeHtml(o.name)}</span>
          </span>
          <span class="nav-badges">
            ${o.attention > 0 ? `<span class="nav-alert" title="${o.attention} blocked or overdue">${o.attention}</span>` : ""}
            <span class="nav-count">${o.active}</span>
          </span>
        </button>
      `;
    })
    .join("");
}

export function renderTriageStrip(state, summary) {
  const { filters } = state;
  const donePct = summary.total > 0 ? Math.round((summary.done / summary.total) * 100) : 0;

  const cards = [
    {
      view: "attention",
      cls: `is-attention ${summary.attention > 0 ? "has-alerts" : ""}`,
      title: "Needs action now",
      value: summary.attention,
      sub:
        summary.total === 0
          ? "No overdue or blocked jobs"
          : `${summary.overdue} overdue · ${summary.blocked} blocked`,
      hint: filters.quickView === "attention" ? "Filtered" : "Click to focus",
    },
    {
      view: "today",
      cls: `is-today ${summary.dueToday > 0 ? "has-alerts" : ""}`,
      title: "Due today",
      value: summary.dueToday,
      sub:
        summary.dueToday > 0
          ? `${summary.dueTodayUrgentOrHigh} urgent/high priority`
          : "Nothing due today",
      hint: filters.quickView === "today" ? "Filtered" : "Click to focus",
    },
    {
      view: "waiting_client",
      cls: `is-review ${summary.waitingClient > 0 ? "has-alerts" : ""}`,
      title: "Waiting on client",
      value: summary.waitingClient,
      sub:
        summary.waitingClientOverdue > 0
          ? `${summary.waitingClientOverdue} overdue for follow-up`
          : "All client reviews on track",
      hint: filters.quickView === "waiting_client" ? "Filtered" : "Click to focus",
    },
    {
      view: "active",
      cls: "is-pulse",
      title: "Active workload",
      value: summary.active,
      sub: `${summary.done} of ${summary.total} done (${donePct}%)`,
      hint: filters.quickView === "active" ? "Hiding done" : "Click for active",
      progress: donePct,
    },
  ];

  const stripEl = document.getElementById("triage-strip");
  stripEl.innerHTML = cards
    .map((c) => {
      const isPressed = filters.quickView === c.view;
      return `
        <button type="button" class="kpi-card ${c.cls} ${isPressed ? "is-active" : ""}" data-kpi-view="${c.view}" aria-pressed="${isPressed}">
          <div class="kpi-top">
            <span class="kpi-title">${escapeHtml(c.title)}</span>
            <span class="kpi-filter-hint">${escapeHtml(c.hint)}</span>
          </div>
          <div class="kpi-value">${c.value}</div>
          <div class="kpi-sub">${escapeHtml(c.sub)}</div>
          ${typeof c.progress === "number" ? `<div class="kpi-progress" aria-hidden="true"><div class="kpi-progress-bar" style="width:${c.progress}%"></div></div>` : ""}
        </button>
      `;
    })
    .join("");
}

export function syncFilterControls(state, summary) {
  const { filters, groupBy, sortBy, mobileFiltersOpen } = state;

  const searchInput = document.getElementById("search-input");
  if (searchInput && searchInput.value !== filters.search) {
    searchInput.value = filters.search;
  }

  document.getElementById("group-by-select").value = groupBy;
  document.getElementById("sort-by-select").value = sortBy;
  document.getElementById("filter-status").value = filters.status;
  document.getElementById("filter-priority").value = filters.priority;

  const clientSelect = document.getElementById("filter-client");
  const clientOptions = [...summary.byClient.keys()];
  clientSelect.innerHTML =
    `<option value="">All clients</option>` +
    clientOptions
      .map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`)
      .join("");
  clientSelect.value = filters.client;

  const ownerSelect = document.getElementById("filter-owner");
  const ownerOptions = [...summary.byOwner.values()];
  ownerSelect.innerHTML =
    `<option value="">All owners</option>` +
    ownerOptions
      .map((o) => `<option value="${escapeHtml(o.initials)}">${escapeHtml(`${o.name} (${o.initials})`)}</option>`)
      .join("");
  ownerSelect.value = filters.owner;

  const typeSelect = document.getElementById("filter-type");
  typeSelect.innerHTML =
    `<option value="">All types</option>` +
    summary.types.map((t) => `<option value="${escapeHtml(t)}">${escapeHtml(t)}</option>`).join("");
  typeSelect.value = filters.type;

  // Mobile filter drawer visibility & badge
  const filtersDrawer = document.getElementById("toolbar-filters");
  filtersDrawer.classList.toggle("is-open", mobileFiltersOpen);
  const toggleBtn = document.getElementById("mobile-filters-toggle");
  toggleBtn.setAttribute("aria-expanded", String(mobileFiltersOpen));

  const activeSelectCount = ["status", "client", "owner", "priority", "type"].filter((k) => Boolean(filters[k])).length;
  const badge = document.getElementById("mobile-filter-badge");
  badge.hidden = activeSelectCount === 0;
  badge.textContent = String(activeSelectCount);

  // Active chips bar
  const chips = [];
  const quickLabels = {
    attention: "View: Needs attention",
    today: "View: Due today",
    waiting_client: "View: Waiting on client",
    active: "View: Active only",
  };
  if (filters.quickView !== "all" && quickLabels[filters.quickView]) {
    chips.push({ key: "quickView", label: quickLabels[filters.quickView] });
  }
  if (filters.search.trim()) chips.push({ key: "search", label: `Search: "${filters.search.trim()}"` });
  if (filters.status) chips.push({ key: "status", label: `Status: ${STATUS_META[filters.status]?.label || filters.status}` });
  if (filters.client) chips.push({ key: "client", label: `Client: ${filters.client}` });
  if (filters.owner) {
    const person = summary.byOwner.get(filters.owner);
    chips.push({ key: "owner", label: `Owner: ${person ? person.name : filters.owner}` });
  }
  if (filters.priority) chips.push({ key: "priority", label: `Priority: ${PRIORITY_META[filters.priority]?.label || filters.priority}` });
  if (filters.type) chips.push({ key: "type", label: `Type: ${filters.type}` });

  const activeEl = document.getElementById("active-filters");
  if (chips.length === 0) {
    activeEl.hidden = true;
    activeEl.innerHTML = "";
  } else {
    activeEl.hidden = false;
    activeEl.innerHTML =
      chips
        .map(
          (ch) =>
            `<button type="button" class="filter-chip" data-clear-filter="${ch.key}">${escapeHtml(ch.label)} <span aria-hidden="true">×</span></button>`
        )
        .join("") +
      `<button type="button" class="clear-filters-btn" data-action="clear-filters">Clear all</button>`;
  }
}

export function renderHeaderSubtitle(state, summary, filteredCount) {
  const subtitleEl = document.getElementById("subtitle");
  if (state.loadError) {
    subtitleEl.textContent = "Unable to load studio work data.";
    return;
  }
  if (summary.total === 0) {
    subtitleEl.textContent = "Workspace is clear · 0 work items loaded";
    return;
  }
  const baseLine = `${summary.attention} need action · ${summary.dueToday} due today · ${summary.total} total across ${summary.byClient.size} clients`;
  if (filteredCount !== summary.total) {
    subtitleEl.textContent = `Showing ${filteredCount} of ${summary.total} items · ${summary.attention} need action`;
  } else {
    subtitleEl.textContent = baseLine;
  }
}

export function renderWorkBoard(state, summary, groups, filteredCount) {
  const boardEl = document.getElementById("work-board");

  if (state.loadError) {
    boardEl.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">!</div>
        <h2 class="empty-title">Could not load work items</h2>
        <p class="empty-desc">${escapeHtml(state.loadError)}. Make sure you are serving this folder over HTTP (for example <code>python3 -m http.server 8000</code>).</p>
      </div>
    `;
    return;
  }

  if (summary.total === 0) {
    boardEl.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon" aria-hidden="true">✓</div>
        <h2 class="empty-title">No work items yet</h2>
        <p class="empty-desc">All caught up — there are zero active or completed jobs in this dataset state. Switch back to the studio dataset to inspect the 50 live jobs.</p>
        <button type="button" class="primary-btn" data-dataset="normal">Load normal dataset (50)</button>
      </div>
    `;
    return;
  }

  if (filteredCount === 0) {
    boardEl.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon" aria-hidden="true">⌕</div>
        <h2 class="empty-title">No matching jobs</h2>
        <p class="empty-desc">None of the ${summary.total} jobs match your current filters or search query.</p>
        <button type="button" class="primary-btn" data-action="clear-filters">Clear all filters</button>
      </div>
    `;
    return;
  }

  boardEl.innerHTML = groups
    .map((group) => {
      const isCollapsed = state.collapsedGroups.has(group.id);
      const isExpandedLimit = state.expandedGroups.has(group.id);
      const visibleItems =
        isExpandedLimit || group.items.length <= GROUP_ROW_CAP
          ? group.items
          : group.items.slice(0, GROUP_ROW_CAP);
      const hiddenCount = group.items.length - visibleItems.length;

      const groupClasses = [
        "work-group",
        group.id === "attention" ? "is-attention-group" : "",
        group.id === "today" ? "is-today-group" : "",
        isCollapsed ? "is-collapsed" : "",
      ]
        .filter(Boolean)
        .join(" ");

      const alertBadge =
        group.attentionCount > 0 && group.id !== "attention"
          ? `<span class="group-alert-pill">${group.attentionCount} urgent</span>`
          : "";

      return `
        <section class="${groupClasses}" aria-label="${escapeHtml(group.label)}">
          <button type="button" class="group-header" data-toggle-group="${escapeHtml(group.id)}" aria-expanded="${!isCollapsed}">
            <div class="group-header-left">
              ${CHEVRON_SVG}
              <span class="group-title">${escapeHtml(group.label)}</span>
              ${group.description ? `<span class="group-desc">${escapeHtml(group.description)}</span>` : ""}
            </div>
            <div class="group-header-right">
              ${alertBadge}
              <span class="group-count">${group.items.length}</span>
            </div>
          </button>
          ${
            isCollapsed
              ? ""
              : `
            <div class="group-columns" aria-hidden="true">
              <span>Status</span>
              <span>Job</span>
              <span>Client / Brand</span>
              <span>Owners</span>
              <span>Priority</span>
              <span class="col-due">Due</span>
            </div>
            <div class="work-list">
              ${visibleItems.map((item) => renderRow(item, state.selectedItemId)).join("")}
            </div>
            ${
              hiddenCount > 0
                ? `
              <div class="group-more">
                <span class="muted">Showing ${visibleItems.length} of ${group.items.length} items</span>
                <button type="button" class="group-more-btn" data-expand-group="${escapeHtml(group.id)}">Show all ${group.items.length}</button>
              </div>
            `
                : ""
            }
          `
          }
        </section>
      `;
    })
    .join("");
}

export function renderDetailDrawer(state, enrichedItems) {
  const drawer = document.getElementById("detail-drawer");
  const backdrop = document.getElementById("drawer-backdrop");
  const content = document.getElementById("drawer-content");

  const item = state.selectedItemId ? enrichedItems.find((i) => i.id === state.selectedItemId) : null;

  if (!item) {
    drawer.hidden = true;
    backdrop.hidden = true;
    content.innerHTML = "";
    return;
  }

  let calloutHtml = "";
  if (item.isBlocked || item.isOverdue) {
    const parts = [];
    if (item.isBlocked) parts.push("Blocked — requires unblocking");
    if (item.isOverdue) parts.push(`${Math.abs(item.daysDelta)} day(s) past due (${item.dueShort})`);
    calloutHtml = `<div class="drawer-callout is-overdue">${escapeHtml(parts.join(" · "))}</div>`;
  } else if (item.isDueToday) {
    calloutHtml = `<div class="drawer-callout is-today">Due today (${escapeHtml(item.dueShort)})</div>`;
  }

  const ownersHtml = item.ownerDetails
    .map(
      (o) => `
      <div class="drawer-owner-card">
        <div class="drawer-owner-left">
          <span class="owner-chip">${escapeHtml(o.initials)}</span>
          <div>
            <div class="drawer-owner-name">${escapeHtml(o.name)}</div>
            <div class="drawer-owner-role">${escapeHtml(o.role)}</div>
          </div>
        </div>
        <button type="button" class="drawer-link-btn" data-filter-owner="${escapeHtml(o.initials)}">Filter jobs</button>
      </div>
    `
    )
    .join("");

  content.innerHTML = `
    <div class="drawer-top">
      <span class="drawer-id">${escapeHtml(item.id)}</span>
      <button type="button" class="icon-btn" data-action="close-drawer" aria-label="Close job details">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
      </button>
    </div>

    <div>${renderStatusPill(item)}</div>
    <h2 class="drawer-title" id="drawer-title">${escapeHtml(item.title)}</h2>
    ${calloutHtml}

    <div class="drawer-grid">
      <div>
        <div class="drawer-field-label">Client</div>
        <div class="drawer-field-value">
          <button type="button" class="drawer-link-btn" data-filter-client="${escapeHtml(item.client)}">${escapeHtml(item.client)}</button>
        </div>
      </div>
      <div>
        <div class="drawer-field-label">Brand</div>
        <div class="drawer-field-value">${escapeHtml(item.brand)}</div>
      </div>
      <div>
        <div class="drawer-field-label">Work type</div>
        <div class="drawer-field-value">
          <button type="button" class="drawer-link-btn" data-filter-type="${escapeHtml(item.type)}">${escapeHtml(item.type)}</button>
        </div>
      </div>
      <div>
        <div class="drawer-field-label">Priority</div>
        <div class="drawer-field-value">${escapeHtml(PRIORITY_META[item.priority]?.label || item.priority)}</div>
      </div>
      <div>
        <div class="drawer-field-label">Due date</div>
        <div class="drawer-field-value">${escapeHtml(item.due)} (${escapeHtml(item.dueRelative)})</div>
      </div>
      <div>
        <div class="drawer-field-label">Status</div>
        <div class="drawer-field-value">${escapeHtml(item.statusLabel)}</div>
      </div>
    </div>

    <div class="drawer-owners">
      <div class="drawer-field-label">Assigned owners (${item.ownerDetails.length})</div>
      ${ownersHtml}
    </div>
  `;

  drawer.hidden = false;
  backdrop.hidden = false;
}

export function renderMobileNav(isOpen) {
  const sidebar = document.getElementById("sidebar");
  const backdrop = document.getElementById("sidebar-backdrop");
  sidebar.classList.toggle("is-open", isOpen);
  backdrop.hidden = !isOpen;
}
