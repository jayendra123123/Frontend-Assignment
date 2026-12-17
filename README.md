# All Work — Production Studio Triage Redesign

A redesign of the **All work** screen (50 jobs across 5 clients and 7 team members) built with zero-build HTML, CSS, and ES Modules. Designed so a producer or studio lead opening the page at **10:00 AM** can answer the three critical morning questions in **under 5 seconds** on both laptop and phone, in light and dark themes.

---

## 1. The 3 Questions at 10:00 AM (Answered in < 5 Seconds)

1. **What needs my attention right now — what is late, blocked, or due today?**
   - **How it's answered:** The top **Triage KPI Strip** surfaces exact counts for **Needs action now** (overdue + blocked) and **Due today** as one-click filters. Below it, the default **By Urgency** grouping pins **Needs attention** (`WRD-128` blocked + 4d overdue first) and **Due today** at the top with day-delta labels (`4d overdue`, `Due today`) and distinct crimson `Blocked` badges—replacing the starter table where `blocked` shared the exact same orange icon as `in_progress`.

2. **Who is stalling or overloaded (client bottlenecks vs. internal team)?**
   - **How it's answered:** A dedicated **Waiting on client** KPI card calls out how many `client_review` jobs are overdue for follow-up. The sidebar enriches `data/people-and-clients.json` with live **attention badges** (blocked/overdue count per client and per person), and a single click switches grouping to **Client** or **Owner** so bottlenecks stand out immediately.

3. **What is the overall workload pulse — what's moving vs. already done?**
   - **How it's answered:** The **Active workload** KPI card displays active vs. completed progress (`% done`), while the **Completed** section is collapsed by default at the bottom—removing finished noise without dropping any data.

---

## 2. What Was Removed, Grouped, Hidden, and Reordered (and Why)

| Action | Change | Why |
|---|---|---|
| **Removed** | Dead placeholder sidebar links (`Shoots`, `Post`, `Deliveries`, `Admin`, `Hiring`) | Replaced dead `#` anchors with working **Triage views**, **Clients** filters, and **Team** filters backed by live counts. |
| **Removed** | Noisy `normal` priority text in every row | Showing `—` for normal priority makes **Urgent** and **High** items immediately scannable. |
| **Grouped** | Rows grouped into **Needs attention → Due today → Upcoming & active → Completed** | Stops late and blocked work from hiding in an ID-sorted 50-row table; switchable to **Client**, **Owner**, **Status**, or **Flat list**. |
| **Grouped** | `Client` + `Brand` paired into one stacked cell | Keeps both fields visible while cutting horizontal column clutter from 9 columns to 6 on desktop and crisp cards on phone. |
| **Hidden behind a click** | **Completed (`Done`)** bucket collapsed by default | Eliminates ~18% visual clutter during morning triage while keeping completed jobs one click (or status filter) away. |
| **Hidden behind a click** | **Job Detail Drawer** (slide-over on desktop, bottom sheet on phone) | Reveals full owner names & roles from `people-and-clients.json`, exact ISO due dates, and 1-click client/owner/type filters without crowding rows. |
| **Reordered** | Default sort puts `Blocked + Overdue` → `Overdue (days late desc)` → `Blocked` → `Due Today` → `Upcoming` | Answers "What do I do first?" at the very top of the viewport without scrolling or manual sorting. |

---

## 3. Built Features & States

- **Real data + composable filters:** Reads both `data/work-items.json` and `data/people-and-clients.json`. Filter by search (`/` shortcut), quick triage views, status, client, owner (initials or full name), priority, and work type, or change grouping and sorting on the fly.
- **Three required states (top segmented switcher or `?state=`):**
  - **Normal (`50`)**: Real studio dataset from `data/work-items.json`.
  - **Empty (`0`)**: Clean zero-data empty state (distinct from the "No matching jobs" filtered empty state).
  - **5x Overloaded (`250`)**: Deterministic 5x expansion (`WRD-101`–`WRD-350`) with collapsible groups, per-group 25-row progressive caps (`Show all`), and a floating `↑ Top` button.
- **Light & Dark themes:** Warm editorial paper light theme and charcoal-espresso dark theme with `prefers-color-scheme` detection, `localStorage` persistence, and zero-flash startup.
- **Laptop & Phone responsive:** Desktop sidebar + 6-column grid transitions smoothly to a slide-over nav drawer, 2×2 triage KPI grid, collapsible filter panel, and zero-horizontal-scroll mobile cards below `768px`.

---

## 4. Run Locally & Verify

No build step or package install required:

```bash
python3 -m http.server 8000
# or: npx serve .
```

Then open `http://localhost:8000` (or test states directly via `?state=empty` and `?state=overloaded`).

Run unit tests for urgency scoring, 5x dataset generation, and filtering (Node 20+):

```bash
node --test tests/data.test.mjs
```

---

## 5. Note on AI Tool Usage

AI assistance (Antigravity / Gemini) was used during this assignment to:
- Analyze `data/work-items.json` and `styles.css` to identify why `blocked` and overdue items were visually lost in the starter screen.
- Structure the modular vanilla ES architecture (`src/data.js`, `src/state.js`, `src/render.js`), light/dark theme CSS tokens, responsive card layout, and unit tests (`tests/data.test.mjs`).
- Verify behavior across desktop and mobile viewports in both themes and all three dataset states. All design decisions, triage hierarchy, and final code were reviewed and tested directly.
