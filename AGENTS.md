# PrepPlatform Master Project Agent Charter

Every AI agent working on this codebase MUST strictly follow these 5 core engineering standards:

---

## 1. Apple Design System & Progressive Disclosure
* **No Cockpits:** Never cram multiple dense feature sections into a single screen.
* **Progressive Disclosure:** Ask only **one question per screen** (e.g. Choose Stream → Choose Exam → Instant Launch).
* **Use Primitives:** Always import and consume UI components from `@/components/ui` (`AppleButton`, `AppleCard`, `AppleBadge`, `AppleModal`, `AppleSegmentedControl`).
* **Distraction-Free Focus:** Background `#060813`, cards `#12131A`, soft emerald accents, SF Pro typography.

---

## 2. Practice vs Simulation Separation
* **Official Full Mock CBT (`type === "full"`):** 1:1 authentic TCS iON / NTA layout, strict countdown timers, and question palette.
* **Daily Chapter Practice (`type !== "full"`):** Apple Practice Workspace with bite-sized sprints (15, 25, 50 questions), instant derivation cards, Paper Canvas toggle, and 0ms continuous resume ledger (`pp_ch_progress_${chapterId}`).

---

## 3. Repository Hygiene & Zero Root Clutter
* **Never create loose scripts in the root directory.**
* All automation, batch processing, and test scripts belong in `scripts/`.
* Deprecated or one-off scratch scripts must be moved to `scripts/archive/`.
* Keep the git working tree clean and committed.

---

## 4. Database Safety & Quota Protection
* Database is hosted on Supabase PostgreSQL with a strict **500 MB quota**.
* Never run destructive commands (`DROP`, `TRUNCATE`, bulk deletes without `WHERE`).
* Deduplicate questions by `(examPhaseId, year, shift, questionText)`.

---

## 5. Mandatory Pre-Flight Verification Gate
Before declaring any task complete or committing changes, you MUST run:
1. `npx tsc --noEmit` -> Must return **0 errors**.
2. `./node_modules/.bin/tsx scripts/smoke_test.ts` -> All **26 automated smoke tests** must pass (HTTP 200 OK).

---

## 6. Phase 3: The 5-Step Master Workflow (Mandatory on Every Server Start)
Whenever building or improving any feature, strictly execute this 5-step cadence:

* **Step 1 — Brief:** The user gives the requirement (e.g., *"Redesign the Results & Error Analysis page"*).
* **Step 2 — Spec First:** The agent writes a 1-page spec defining the exact steps/cards and waits for user approval.
* **Step 3 — Clean Build:** The `ui-architect` builds using centralized `@/components/ui` primitives (`AppleCard`, `AppleButton`, `AppleBadge`).
* **Step 4 — Automated Gate:** The `sentinel-qa` executes the 26-route automated smoke test gate (`npm run agent:qa-gate`).
* **Step 5 — Git Commit:** Changes are committed with an atomic commit message (e.g., `feat(results): apply apple progressive analysis`).

> **Rule:** Every time the dev server is launched or a new session begins, the agent MUST present this 5-step protocol and ask the user for their **Step 1 Brief**.

---


<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
