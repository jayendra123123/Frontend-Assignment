import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import {
  buildItemsForDatasetMode,
  buildPeopleMap,
  computeSummary,
  enrichItems,
  filterItems,
  groupItems,
  sortItems,
} from "../src/data.js";

const workData = JSON.parse(await readFile(new URL("../data/work-items.json", import.meta.url), "utf8"));
const metaData = JSON.parse(await readFile(new URL("../data/people-and-clients.json", import.meta.url), "utf8"));
const peopleMap = buildPeopleMap(metaData.people);

test("enriches real 50 items and excludes done items from overdue/attention", () => {
  const enriched = enrichItems(workData.items, workData.today, peopleMap);
  assert.equal(enriched.length, 50);

  const summary = computeSummary(enriched, metaData.clients, metaData.people);
  assert.equal(summary.total, 50);
  assert.equal(summary.byClient.size, 5);
  assert.equal(summary.byOwner.size, 7);

  // Every done item must never be flagged overdue or needsAttention
  for (const item of enriched) {
    if (item.status === "done") {
      assert.equal(item.isOverdue, false);
      assert.equal(item.needsAttention, false);
      assert.equal(item.urgencyBucket, "done");
    }
  }

  // WRD-128 is both blocked and overdue (2026-11-16 vs 2026-11-20), so it leads urgency sort
  const sorted = sortItems(enriched, "urgency");
  assert.equal(sorted[0].id, "WRD-128");
  assert.equal(sorted[0].urgencyBucket, "attention");
});

test("dataset mode switcher builds empty (0) and 5x overloaded (250) datasets", () => {
  const emptyItems = buildItemsForDatasetMode(workData.items, "empty");
  assert.equal(emptyItems.length, 0);

  const overloaded = buildItemsForDatasetMode(workData.items, "overloaded");
  assert.equal(overloaded.length, 250);

  const uniqueIds = new Set(overloaded.map((i) => i.id));
  assert.equal(uniqueIds.size, 250);

  const enriched = enrichItems(overloaded, workData.today, peopleMap);
  const summary = computeSummary(enriched, metaData.clients, metaData.people);
  assert.equal(summary.total, 250);
  assert.ok(summary.attention > 0);
});

test("filters work by owner full name, client, status, and quickView", () => {
  const enriched = enrichItems(workData.items, workData.today, peopleMap);

  // Search by full name enriched from people-and-clients.json
  const riyaItems = filterItems(enriched, {
    search: "Riya Menon",
    quickView: "all",
    client: "",
    status: "",
    priority: "",
    owner: "",
    type: "",
  });
  assert.ok(riyaItems.length > 0);
  assert.ok(riyaItems.every((i) => i.owners.includes("RM")));

  // Filter by blocked status
  const blockedItems = filterItems(enriched, {
    search: "",
    quickView: "all",
    client: "",
    status: "blocked",
    priority: "",
    owner: "",
    type: "",
  });
  assert.equal(blockedItems.length, 4);

  // Group by urgency preserves expected bucket order
  const groups = groupItems(sortItems(enriched, "urgency"), "urgency", peopleMap);
  assert.deepEqual(
    groups.map((g) => g.id),
    ["attention", "today", "upcoming", "done"]
  );
});
