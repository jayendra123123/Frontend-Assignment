# All work

Redesign of the **All work** screen (`50` jobs across `5` clients and `7` team members) using plain HTML, CSS, and ES modules.

In the starter screen, `blocked` used the same orange diamond style as `in_progress`, overdue items only turned the far-right date red, `people-and-clients.json` wasn't loaded, and all 50 rows sat in one flat ID-sorted table.

## The 3 questions at 10 am

1. **What needs attention right now (late, blocked, or due today)?**
   The top summary strip shows exact counts for **Needs action now** (overdue + blocked) and **Due today** as clickable filters. Below it, **Needs attention** and **Due today** are pinned at the top with day-delta labels (`4d overdue`, `Due today`) and a distinct crimson `Blocked` badge.

2. **Who is stalling or overloaded (clients vs. team)?**
   The **Waiting on client** card calls out overdue `client_review` items. The sidebar enriches `data/people-and-clients.json` with active and urgent counts per client and per person, and the **Group** selector switches to `Client` or `Owner` views in one click.

3. **What's actively moving vs. already done?**
   **Active workload** shows active vs. completed progress, while **Completed** jobs are collapsed at the bottom by default so finished work stops cluttering the morning scan.

## What I changed and why

- **Removed:** Dead placeholder sidebar links (`Shoots`, `Post`, `Deliveries`, `Admin`, `Hiring`) were replaced with working triage views, client filters, and team filters. Repeated `normal` priority text in rows was replaced with `—` so `Urgent` and `High` stand out.
- **Grouped:** Jobs are grouped by urgency (`Needs attention`, `Due today`, `Upcoming & active`, `Completed`), with options to regroup by `Client`, `Owner`, `Status`, or `Flat list`. `Client` and `Brand` are paired into one stacked cell to keep the table readable without dropping either field.
- **Hidden behind a click:** Completed items stay collapsed under `Completed` until expanded or filtered. Full owner names/roles, exact due dates, and quick filter shortcuts live in a click-to-open detail drawer (slide-over on laptop, bottom sheet on phone).
- **Reordered:** Default sorting puts `Blocked + Overdue` first, followed by days overdue descending, `Blocked`, `Due today`, and upcoming deadlines chronologically.

## States, themes, and responsive layout

- **Three states:** Switch between **Normal (50)**, **Empty (0)**, and **5x (250)** from the top-right `Data` toggle (or `?state=empty` / `?state=overloaded`). The 5x state caps each group at 25 visible rows with a `Show all` button and a back-to-top control.
- **Themes:** Supports light and dark themes (`prefers-color-scheme` on load, manual toggle saved in `localStorage`).
- **Phone & laptop:** On screens under `768px`, the sidebar turns into a slide-out menu, the summary cards stack 2×2, and rows switch to compact cards with no horizontal scroll.

## Run locally

```bash
python -m http.server 8000
# or: npx serve .
```

Open `http://localhost:8000`.

Run the unit tests (Node 20+):

```bash
node --test tests/data.test.mjs
```

## AI usage note

I used an AI coding assistant to help inspect the starter data breakdown, draft the responsive CSS/dark theme tokens, build the 5x dataset generator, and write the unit tests in `tests/data.test.mjs`. I chose the 3 morning questions, the urgency grouping and drawer layout, and verified the behavior across desktop and mobile viewports myself.
