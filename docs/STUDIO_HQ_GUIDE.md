# STUDIO HQ — Airtable Workspace, Views, Interface & Security Guide

This guide documents the complete internal workspace configuration that pairs with the `/api/join` backend integration.

---

## 1. Automated Schema Provisioning (Tables & Fields)

Once you create the **STUDIO HQ** base in Airtable (or supply `AIRTABLE_WORKSPACE_ID=wsp...`), run:

```bash
node scripts/setup-airtable.mjs
```

It provisions all 6 connected tables (`PEOPLE`, `PROJECTS`, `TASKS`, `NOTES`, `ACTIVITIES`, `FOLLOW-UPS`) with all fields, Single Select options, and bidirectional linked-record relationships.

---

## 2. Configure Workspace Views (Phase 4)

Airtable's Metadata API does not expose view-creation endpoints, so create these filtered views directly inside each table (no duplicated tables):

### `PEOPLE` Views (12)
1. **All People** — No filter, sorted by `Submission Date` (newest first).
2. **New Submissions** — Filter: `Relationship Status` is `New Submission`.
3. **Awaiting Review** — Filter: `Relationship Status` is any of `New Submission`, `Awaiting Review`.
4. **Interesting People** — Filter: `Relationship Status` is `Interesting`.
5. **Artists & Creators** — Filter: `Primary Discipline` or `Skills` contains `artist`, `designer`, `film`, `music`, `photo`, `writer`, or `creator`.
6. **Technology** — Filter: `Primary Discipline` or `Skills` contains `tech`, `code`, `software`, `engineer`, `ai`, `hardware`.
7. **Sports** — Filter: `Primary Discipline` or `Skills` contains `sport`, `athlete`, `performance`, `coach`, `movement`.
8. **Research & Knowledge** — Filter: `Primary Discipline` or `Skills` contains `research`, `science`, `scientist`, `philosophy`, `study`.
9. **Contacted** — Filter: `Relationship Status` is `Contacted`.
10. **Potential Collaborators** — Filter: `Relationship Status` is `Potential Collaborator`.
11. **Active Relationships** — Filter: `Relationship Status` is `Active Relationship`.
12. **Archived** — Filter: `Relationship Status` is `Archived`.

### `PROJECTS` Views (6)
1. **All Projects** — No filter, grouped by `Project Status`.
2. **Ideas** — Filter: `Project Status` is any of `Idea`, `Exploring`.
3. **In Development** — Filter: `Project Status` is any of `Planning`, `In Development`.
4. **Active Projects** — Filter: `Project Status` is `Active`.
5. **On Hold** — Filter: `Project Status` is `On Hold`.
6. **Completed Projects** — Filter: `Project Status` is `Completed`.

### `TASKS` Views (6)
1. **All Tasks** — Grouped by `Status`.
2. **My Tasks** — Filter: `Assigned Person` is current collaborator (or filter by person).
3. **Due Today** — Filter: `Due Date` is `today` AND `Status` is not `Completed`.
4. **Overdue** — Filter: `Due Date` is `before today` AND `Status` is not `Completed`.
5. **High Priority** — Filter: `Priority` is any of `High`, `Urgent` AND `Status` is not `Completed`.
6. **Completed** — Filter: `Status` is `Completed`.

### `FOLLOW-UPS` Views (3)
1. **Upcoming Follow-ups** — Filter: `Status` is `Upcoming` AND `Due Date` is `on or after today`.
2. **Overdue Follow-ups** — Filter: `Status` is `Upcoming` AND `Due Date` is `before today`.
3. **Completed Follow-ups** — Filter: `Status` is `Completed`.

---

## 3. Studio HQ Interface Designer Blueprint (Phase 5)

In Airtable → **Interfaces** → **Start building** → name it **STUDIO HQ**, and create 7 pages in the top/left navigation:

1. **Overview** (Dashboard layout)
   - Number cards:
     - Total People (`PEOPLE` count)
     - New Submissions (`PEOPLE` where `Relationship Status` = `New Submission`)
     - Awaiting Review (`PEOPLE` where `Relationship Status` is `New Submission` or `Awaiting Review`)
     - Active Projects (`PROJECTS` where `Project Status` = `Active`)
     - Tasks in Progress (`TASKS` where `Status` = `In Progress`)
     - Overdue Tasks (`TASKS` where `Due Date` < today & `Status` != `Completed`)
     - Upcoming Follow-ups (`FOLLOW-UPS` where `Status` = `Upcoming`)
   - Two filtered list elements: **New Submissions** (click to open profile drawer) and **Upcoming Tasks**.
2. **People** (List + Record Detail layout)
   - Source: `PEOPLE`. Enable inline editing for `Relationship Status`, `Internal Notes`, `Related Projects`, `Last Contacted`, `Follow-up Date`.
   - Include nested linked-record lists inside the detail panel so you can add `NOTES`, `FOLLOW-UPS`, and view `ACTIVITIES` directly on each person's profile.
3. **Projects** (Kanban / List + Record Detail layout)
   - Source: `PROJECTS`. Enable "+ Add project", link `People Involved`, and create/assign `Related Tasks` and `Notes` inline.
4. **Tasks** (List / Grid with top filter pills: `Related Project`, `Priority`, `Status`)
   - Enable "+ Add task", assignee selection, due dates, and inline status updates.
5. **Notes** (List + Detail layout sorted by `Created Date` descending)
   - Filterable by `Note Type`, `Related Person`, `Related Project`.
6. **Follow-ups** (List grouped by `Status` and sorted by `Due Date`)
   - Quick checkboxes/status updates and links to `Related Person` & `Related Project`.
7. **Activity** (Timeline / List sorted by `Date` descending)
   - Read-mostly chronological feed showing website submissions, duplicate flags, status changes, and outreach.

---

## 4. Security, Privacy & Data Handling (Phase 6)

- **Server-only credentials**: `AIRTABLE_ACCESS_TOKEN` and `AIRTABLE_BASE_ID` live only in `.env.local` (gitignored) or hosting environment secrets (e.g. Vercel Environment Variables). Never prefix them with `VITE_`.
- **Explicit Airtable Permissions**:
  - Keep **STUDIO HQ** base and Interface sharing set to **Invited collaborators only** (disable public share links on all tables, views, and Interface pages).
  - Scope your Airtable Personal Access Token strictly to `STUDIO HQ` with `data.records:read`, `data.records:write`, and (during initial setup only) `schema.bases:read` / `schema.bases:write`.
- **Data Minimization & Consent**:
  - The public form collects only `name`, `email`, `practice`, `explore`, and explicit storage consent.
  - `Internal Notes` are never returned by `/api/join` or exposed to the browser.
- **Export & Deletion**:
  - In Airtable (`PEOPLE` view → `...` → **Download CSV**), you can export any record or filtered view on demand.
  - To honor a deletion request, delete the person's record from `PEOPLE` and remove linked `NOTES`, `FOLLOW-UPS`, and `ACTIVITIES` records referencing them.
