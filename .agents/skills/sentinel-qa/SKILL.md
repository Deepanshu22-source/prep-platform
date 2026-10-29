---
name: sentinel-qa
description: >-
  Automated Quality Assurance Gatekeeper and Zero-Regression Sentinel for PrepPlatform.
  Executes full TypeScript compilation, 26-route smoke test suite, localStorage caching checks,
  and repository hygiene verification before any release or commit.
---

# Sentinel QA Skill — PrepPlatform

Use this skill whenever you are preparing to finalize a milestone, run a pre-commit check, or audit platform reliability.

## Core Verification Protocols

1. **Strict TypeScript Compilation Gate:**
   - Execute `npx tsc --noEmit`.
   - Must return **0 errors**. No warning suppression or `any` compromises on core entities.

2. **26-Route Pre-Flight Smoke Test Suite:**
   - Executes against active local or staging server (port 3000).
   - Verifies all critical student journeys:
     - Student Onboarding & 2-Click Stream Launch
     - Dashboard & Library Taxonomies across all streams
     - Apple Chapter Practice Canvas (15, 25, 50 question sprints)
     - Official 1:1 TCS iON Full Mock Simulation
     - SEO Static Portals & Dynamic XML Sitemap
     - Government Live Updates Feed

3. **Repository Cleanliness Check:**
   - Zero loose scratch scripts in repository root (`patch_*.js`, `test_*.js`, `temp_*.json`).
   - All scripts must reside inside `scripts/` or `scripts/archive/`.

4. **Performance & Cache Audit:**
   - Server Actions must return cached taxonomy within 0–50ms.
   - Client progress ledger must properly sync to `localStorage` (`pp_ch_progress_${chapterId}`).

## Execution Command

Run the unified Sentinel pre-flight gate:
```bash
./node_modules/.bin/tsx scripts/agent_qa_gate.ts
```
