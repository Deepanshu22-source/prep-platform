# PrepPlatform — Autonomous Agent Team Orchestration Guide

This document defines how specialized AI agents operate within the PrepPlatform Master Project.

---

## 1. The Autonomous Team Structure

```
                         [ USER / Founder ]
                                 │
                                 ▼
                     [ Antigravity Lead Agent ]
                                 │
         ┌───────────────────────┼───────────────────────┐
         ▼                       ▼                       ▼
    ui-architect          question-engine           sentinel-qa
(Apple HIG & Primitives)  (Prisma & KaTeX Math)  (Smoke Tests & Health)
```

---

## 2. Specialized Agent Roles & Capabilities

### 🎨 `ui-architect`
* **Purpose:** Builds world-class, serene user interfaces following Apple Human Interface Guidelines.
* **Workspace Skill:** `.agents/skills/ui-architect/SKILL.md`
* **Automated Audit Script:** `scripts/agent_ui_audit.ts` (`npm run agent:ui-check`)
* **When to invoke:** When creating or redesigning pages, modals, or practice canvases.
* **Rules:**
  * Must follow Progressive Disclosure (1 decision per screen).
  * Must use `@/components/ui` primitives (`AppleCard`, `AppleButton`, `AppleBadge`, `AppleModal`, `AppleSegmentedControl`).
  * Midnight Obsidian palette (`#060813` background, `#12131A` cards).

### ⚙️ `question-engine`
* **Purpose:** Ingests official government exam shifts and maintains question bank integrity.
* **Workspace Skill:** `.agents/skills/question-engine/SKILL.md`
* **Automated Audit Script:** `scripts/agent_question_audit.ts` (`npm run agent:db-check`)
* **When to invoke:** When adding PYQ shifts, rationalizing NCERT syllabi, or formatting math.
* **Rules:**
  * Strictly monitors the Supabase 500 MB database quota (current usage: ~349 MB, 151 MB headroom).
  * Validates KaTeX math syntax via `<MathText />`.
  * Deduplicates questions by `(examPhaseId, year, shift, text)`.

### 🛡️ `sentinel-qa`
* **Purpose:** The gatekeeper of production stability and zero regressions.
* **Workspace Skill:** `.agents/skills/sentinel-qa/SKILL.md`
* **Automated Audit Script:** `scripts/agent_qa_gate.ts` (`npm run agent:qa-gate`)
* **When to invoke:** Before every milestone release, git commit, or after multi-file refactors.
* **Rules:**
  * Executes `npx tsc --noEmit` (0 errors required).
  * Executes `scripts/smoke_test.ts` (all 26 automated smoke tests must pass with HTTP 200 OK).
  * Audits 0ms RAM caching and localStorage progress ledgers.

---

## 3. Dedicated Agent CLI Commands

You can run individual agent audits from the terminal or have the Lead Agent invoke them:

```bash
# 1. UI Architect Check (Verifies component primitives and token usage)
npm run agent:ui-check

# 2. Question Engine Check (Verifies Supabase quota, question schema, and math syntax)
npm run agent:db-check

# 3. Sentinel QA Master Gate (Combines tsc, UI audit, DB audit, and all 26 smoke tests)
npm run agent:qa-gate
```

---

## 4. How to Trigger Workflows in Chat

You can command the team naturally:

* **To build or redesign UI:** 
  > *"Have the UI Architect redesign the Results Analysis page using Apple cards."*
* **To audit or add questions:** 
  > *"Have the Question Engine verify KaTeX formulas for Class 12 Electrostatics."*
* **To run quality audit:** 
  > *"Run Sentinel QA to verify all routes and ensure zero regressions."*

---

## 5. Phase 3: The 5-Step Master Workflow (Mandatory Day-to-Day Cadence)

Whenever building or improving any feature, strictly execute this 5-step lifecycle:

* **Step 1 — Brief:** You give the requirement (e.g. *"Redesign the Results & Error Analysis page"*).
* **Step 2 — Spec First:** The agent writes a 1-page spec defining the exact 3 steps/cards and gets your approval.
* **Step 3 — Clean Build:** The UI Architect builds using the `<AppleCard>` and `@/components/ui` primitives.
* **Step 4 — Automated Gate:** The Sentinel QA runs the 26 automated smoke tests (`npm run agent:qa-gate`).
* **Step 5 — Git Commit:** Changes are committed with an atomic commit message (e.g. `feat(results): apply apple progressive analysis`).

> **Operational Directive:** Every time the server starts or a work session begins, the agent MUST prompt the user with this 5-step workflow protocol and ask for the current **Step 1 Brief**.
