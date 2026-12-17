// Pure data loading, urgency classification, filtering, grouping, and 3-state dataset helpers.

export const STATUS_META = {
  blocked: { label: "Blocked", order: 0 },
  client_review: { label: "Client review", order: 1 },
  in_progress: { label: "In progress", order: 2 },
  todo: { label: "To do", order: 3 },
  done: { label: "Done", order: 4 },
};

export const PRIORITY_META = {
  urgent: { label: "Urgent", rank: 3 },
  high: { label: "High", rank: 2 },
  normal: { label: "Normal", rank: 1 },
  low: { label: "Low", rank: 0 },
};

export const URGENCY_BUCKETS = [
  {
    id: "attention",
    label: "Needs attention",
    description: "Blocked or overdue jobs requiring action now",
  },
  {
    id: "today",
    label: "Due today",
    description: "Active jobs with deadlines today",
  },
  {
    id: "upcoming",
    label: "Upcoming & active",
    description: "On-track jobs scheduled after today",
  },
  {
    id: "done",
    label: "Completed",
    description: "Finished jobs",
  },
];

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const OVERLOAD_TAGS = ["Social 9:16", "Paid Ads", "Retail Cut", "Regional Pass"];
const OVERLOAD_DAY_SHIFTS = [-2, 1, 3, -1];
const OVERLOAD_STATUS_CYCLE = ["in_progress", "todo", "client_review", "blocked", "done"];

function parseUtcDay(iso) {
  const [year, month, day] = iso.split("-").map(Number);
  return Date.UTC(year, month - 1, day);
}

/** Return signed integer day difference: (isoTarget - isoToday). */
export function diffDays(isoTarget, isoToday) {
  const msPerDay = 86_400_000;
  return Math.round((parseUtcDay(isoTarget) - parseUtcDay(isoToday)) / msPerDay);
}

export function shiftIsoDate(iso, deltaDays) {
  const d = new Date(parseUtcDay(iso) + deltaDays * 86_400_000);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function formatDueShort(iso) {
  const [, month, day] = iso.split("-").map(Number);
  return `${MONTHS[month - 1]} ${day}`;
}

export function formatDueRelative(daysDelta, isDone) {
  if (isDone) return "Completed";
  if (daysDelta < 0) return `${Math.abs(daysDelta)}d overdue`;
  if (daysDelta === 0) return "Due today";
  if (daysDelta === 1) return "Tomorrow";
  return `In ${daysDelta}d`;
}

export function buildPeopleMap(people = []) {
  const map = new Map();
  for (const person of people) {
    map.set(person.initials, person);
  }
  return map;
}

/**
 * Derive urgency classification, owner metadata, and search index for each work item.
 */
export function enrichItems(items, today, peopleMap) {
  return items.map((item) => {
    const isDone = item.status === "done";
    const isBlocked = item.status === "blocked";
    const daysDelta = diffDays(item.due, today);
    const isOverdue = !isDone && daysDelta < 0;
    const isDueToday = !isDone && daysDelta === 0;
    const isWaitingClient = !isDone && item.status === "client_review";
    const needsAttention = !isDone && (isBlocked || isOverdue);
    const priorityRank = PRIORITY_META[item.priority]?.rank ?? 1;
    const statusOrder = STATUS_META[item.status]?.order ?? 9;

    let urgencyBucket = "upcoming";
    if (isDone) {
      urgencyBucket = "done";
    } else if (needsAttention) {
      urgencyBucket = "attention";
    } else if (isDueToday) {
      urgencyBucket = "today";
    }

    // Higher score = surfaces earlier in default triage ordering.
    let urgencyScore = 0;
    if (isDone) {
      urgencyScore = -10_000 + priorityRank;
    } else if (isBlocked && isOverdue) {
      urgencyScore = 40_000 + Math.abs(daysDelta) * 100 + priorityRank * 10;
    } else if (isOverdue) {
      urgencyScore = 30_000 + Math.abs(daysDelta) * 100 + priorityRank * 10;
    } else if (isBlocked) {
      urgencyScore = 20_000 + Math.max(0, 60 - daysDelta) * 10 + priorityRank;
    } else if (isDueToday) {
      urgencyScore = 10_000 + priorityRank * 10 + (isWaitingClient ? 2 : 0);
    } else {
      urgencyScore = Math.max(0, 5_000 - daysDelta * 10) + priorityRank;
    }

    const ownerDetails = (item.owners || []).map(
      (initials) => peopleMap.get(initials) || { initials, name: initials, role: "Team member" }
    );

    const statusLabel = STATUS_META[item.status]?.label || item.status;
    const searchText = [
      item.id,
      item.title,
      item.client,
      item.brand,
      item.type,
      statusLabel,
      item.priority,
      ...ownerDetails.flatMap((o) => [o.initials, o.name, o.role]),
    ]
      .join(" ")
      .toLowerCase();

    return {
      ...item,
      isDone,
      isBlocked,
      daysDelta,
      isOverdue,
      isDueToday,
      isWaitingClient,
      needsAttention,
      priorityRank,
      statusOrder,
      urgencyBucket,
      urgencyScore,
      dueShort: formatDueShort(item.due),
      dueRelative: formatDueRelative(daysDelta, isDone),
      ownerDetails,
      statusLabel,
      searchText,
    };
  });
}

/**
 * Deterministically generate Normal (50), Empty (0), or Overloaded (5x = 250) item arrays.
 */
export function buildItemsForDatasetMode(baseItems, mode) {
  if (mode === "empty") return [];
  if (mode !== "overloaded") return baseItems;

  const expanded = [...baseItems];
  const baseCount = baseItems.length;

  for (let wave = 1; wave <= 4; wave += 1) {
    const tag = OVERLOAD_TAGS[wave - 1];
    const dayShift = OVERLOAD_DAY_SHIFTS[wave - 1];

    baseItems.forEach((item, index) => {
      const nextNum = 101 + wave * baseCount + index;
      const rotateIdx = (index + wave) % OVERLOAD_STATUS_CYCLE.length;
      const rotatedStatus = index % 4 === 0 ? OVERLOAD_STATUS_CYCLE[rotateIdx] : item.status;
      expanded.push({
        ...item,
        id: `WRD-${nextNum}`,
        title: `${item.title} (${tag})`,
        status: rotatedStatus,
        due: shiftIsoDate(item.due, dayShift),
      });
    });
  }

  return expanded;
}

export function computeSummary(enrichedItems, clientsList = [], peopleList = []) {
  const summary = {
    total: enrichedItems.length,
    active: 0,
    done: 0,
    attention: 0,
    overdue: 0,
    blocked: 0,
    dueToday: 0,
    dueTodayUrgentOrHigh: 0,
    waitingClient: 0,
    waitingClientOverdue: 0,
    byClient: new Map(),
    byOwner: new Map(),
    types: [],
  };

  for (const c of clientsList) {
    summary.byClient.set(c.name, {
      name: c.name,
      brands: c.brands || [],
      total: 0,
      active: 0,
      attention: 0,
      overdue: 0,
      blocked: 0,
      waitingClient: 0,
      done: 0,
    });
  }

  for (const p of peopleList) {
    summary.byOwner.set(p.initials, {
      ...p,
      total: 0,
      active: 0,
      attention: 0,
      overdue: 0,
      blocked: 0,
    });
  }

  const typeSet = new Set();

  for (const item of enrichedItems) {
    typeSet.add(item.type);

    if (item.isDone) {
      summary.done += 1;
    } else {
      summary.active += 1;
    }

    if (item.needsAttention) summary.attention += 1;
    if (item.isOverdue) summary.overdue += 1;
    if (item.isBlocked && !item.isDone) summary.blocked += 1;
    if (item.isDueToday) {
      summary.dueToday += 1;
      if (item.priority === "urgent" || item.priority === "high") {
        summary.dueTodayUrgentOrHigh += 1;
      }
    }
    if (item.isWaitingClient) {
      summary.waitingClient += 1;
      if (item.isOverdue) summary.waitingClientOverdue += 1;
    }

    if (!summary.byClient.has(item.client)) {
      summary.byClient.set(item.client, {
        name: item.client,
        brands: [item.brand],
        total: 0,
        active: 0,
        attention: 0,
        overdue: 0,
        blocked: 0,
        waitingClient: 0,
        done: 0,
      });
    }
    const cStats = summary.byClient.get(item.client);
    cStats.total += 1;
    if (item.isDone) cStats.done += 1;
    else cStats.active += 1;
    if (item.needsAttention) cStats.attention += 1;
    if (item.isOverdue) cStats.overdue += 1;
    if (item.isBlocked) cStats.blocked += 1;
    if (item.isWaitingClient) cStats.waitingClient += 1;

    for (const initials of item.owners) {
      if (!summary.byOwner.has(initials)) {
        summary.byOwner.set(initials, {
          initials,
          name: initials,
          role: "Team member",
          total: 0,
          active: 0,
          attention: 0,
          overdue: 0,
          blocked: 0,
        });
      }
      const oStats = summary.byOwner.get(initials);
      oStats.total += 1;
      if (!item.isDone) oStats.active += 1;
      if (item.needsAttention) oStats.attention += 1;
      if (item.isOverdue) oStats.overdue += 1;
      if (item.isBlocked) oStats.blocked += 1;
    }
  }

  summary.types = [...typeSet].sort((a, b) => a.localeCompare(b));
  return summary;
}

export function filterItems(items, filters) {
  const query = (filters.search || "").trim().toLowerCase();

  return items.filter((item) => {
    if (filters.quickView === "attention" && !item.needsAttention) return false;
    if (filters.quickView === "today" && !item.isDueToday) return false;
    if (filters.quickView === "waiting_client" && !item.isWaitingClient) return false;
    if (filters.quickView === "active" && item.isDone) return false;

    if (filters.client && item.client !== filters.client) return false;
    if (filters.status && item.status !== filters.status) return false;
    if (filters.priority && item.priority !== filters.priority) return false;
    if (filters.owner && !item.owners.includes(filters.owner)) return false;
    if (filters.type && item.type !== filters.type) return false;

    if (query && !item.searchText.includes(query)) return false;
    return true;
  });
}

export function sortItems(items, sortBy = "urgency") {
  const copy = [...items];
  copy.sort((a, b) => {
    if (sortBy === "due") {
      if (a.isDone !== b.isDone) return a.isDone ? 1 : -1;
      if (a.due !== b.due) return a.due.localeCompare(b.due);
      return b.priorityRank - a.priorityRank || a.id.localeCompare(b.id);
    }
    if (sortBy === "priority") {
      if (a.isDone !== b.isDone) return a.isDone ? 1 : -1;
      if (b.priorityRank !== a.priorityRank) return b.priorityRank - a.priorityRank;
      return a.daysDelta - b.daysDelta || a.id.localeCompare(b.id);
    }
    if (sortBy === "client") {
      const cmp = a.client.localeCompare(b.client);
      if (cmp !== 0) return cmp;
      return b.urgencyScore - a.urgencyScore || a.id.localeCompare(b.id);
    }
    // Default: "urgency"
    if (b.urgencyScore !== a.urgencyScore) return b.urgencyScore - a.urgencyScore;
    if (a.due !== b.due) return a.due.localeCompare(b.due);
    return a.id.localeCompare(b.id);
  });
  return copy;
}

export function groupItems(sortedItems, groupBy = "urgency", peopleMap = new Map()) {
  if (groupBy === "flat") {
    return [
      {
        id: "all",
        label: "All matching work",
        description: "",
        items: sortedItems,
        attentionCount: sortedItems.filter((i) => i.needsAttention).length,
      },
    ];
  }

  if (groupBy === "urgency") {
    const bucketMap = new Map(URGENCY_BUCKETS.map((b) => [b.id, { ...b, items: [] }]));
    for (const item of sortedItems) {
      bucketMap.get(item.urgencyBucket).items.push(item);
    }
    return [...bucketMap.values()]
      .filter((g) => g.items.length > 0)
      .map((g) => ({
        ...g,
        attentionCount: g.items.filter((i) => i.needsAttention).length,
      }));
  }

  if (groupBy === "client") {
    const map = new Map();
    for (const item of sortedItems) {
      if (!map.has(item.client)) {
        map.set(item.client, {
          id: `client:${item.client}`,
          label: item.client,
          description: "",
          items: [],
        });
      }
      map.get(item.client).items.push(item);
    }
    return [...map.values()]
      .map((g) => ({
        ...g,
        attentionCount: g.items.filter((i) => i.needsAttention).length,
      }))
      .sort((a, b) => b.attentionCount - a.attentionCount || a.label.localeCompare(b.label));
  }

  if (groupBy === "status") {
    const order = ["blocked", "client_review", "in_progress", "todo", "done"];
    const map = new Map(
      order.map((status) => [
        status,
        {
          id: `status:${status}`,
          label: STATUS_META[status].label,
          description: "",
          items: [],
        },
      ])
    );
    for (const item of sortedItems) {
      map.get(item.status)?.items.push(item);
    }
    return [...map.values()]
      .filter((g) => g.items.length > 0)
      .map((g) => ({
        ...g,
        attentionCount: g.items.filter((i) => i.needsAttention).length,
      }));
  }

  if (groupBy === "owner") {
    const map = new Map();
    for (const item of sortedItems) {
      const primaryInitials = item.owners[0] || "Unassigned";
      const person = peopleMap.get(primaryInitials);
      const label = person ? `${person.name} (${person.initials})` : primaryInitials;
      if (!map.has(primaryInitials)) {
        map.set(primaryInitials, {
          id: `owner:${primaryInitials}`,
          label,
          description: person?.role || "",
          items: [],
        });
      }
      map.get(primaryInitials).items.push(item);
    }
    return [...map.values()]
      .map((g) => ({
        ...g,
        attentionCount: g.items.filter((i) => i.needsAttention).length,
      }))
      .sort((a, b) => b.attentionCount - a.attentionCount || b.items.length - a.items.length);
  }

  return [];
}

export async function loadWorkspaceData() {
  const [workRes, metaRes] = await Promise.all([
    fetch("data/work-items.json"),
    fetch("data/people-and-clients.json"),
  ]);

  if (!workRes.ok) {
    throw new Error(`Failed to load work-items.json (${workRes.status})`);
  }
  if (!metaRes.ok) {
    throw new Error(`Failed to load people-and-clients.json (${metaRes.status})`);
  }

  const [workData, metaData] = await Promise.all([workRes.json(), metaRes.json()]);
  return {
    today: workData.today,
    baseItems: workData.items || [],
    people: metaData.people || [],
    clients: metaData.clients || [],
  };
}
