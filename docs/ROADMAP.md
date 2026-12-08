# PrepPlatform — Master Product Roadmap & Milestones

This document tracks the end-to-end engineering milestones of PrepPlatform from foundational exam assessment to a **15-Language Voice- & Vision-First Personal Exam Coach for Bharat**.

---

## Milestone 1: Core Student Practice Loop (Pre-24 Nov Foundation — COMPLETE ✅)
* [x] **Fast 2-Click Onboarding:** Stream selector → Exam selector → Instant launch.
* [x] **Universal Library Navigation:** `2,62,559` official PYQs across `39` competitive & board exams with subject and chapter taxonomies.
* [x] **Apple Chapter Sprint Launcher:** 15, 25, 50 question sprints with 1-click **Resume from Question X →**.
* [x] **Apple Focus Practice Canvas:** Distraction-free reading view, instant feedback, KaTeX math rendering, and 15-language live bilingual switcher (`0` bytes DB bloat).
* [x] **Continuous Chapter Progress Ledger:** `0ms` instant resume saved to `localStorage` (`pp_ch_progress_${chapterId}`).

---

## Milestone 2: Official Full Mock CBT Simulation (Pre-24 Nov Foundation — COMPLETE ✅)
* [x] **1:1 TCS iON & NTA Interface:** Authentic candidate header, countdown timers, palette sidebar (Answered, Not Answered, Marked for Review).
* [x] **Official Marking Schemes:** Accurate positive/negative formulas (`+1/-0.33` for RRB, `+4/-1` for NEET/JEE, `+2/-0.5` for SSC, zero negative marking for Boards).
* [x] **Offline PDF Paper Generator:** 1-click printable paper download with official marking keys.

---

## Milestone 3: Results, Behavioral Telemetry & Mentor Verdict (🆕 Upgraded Post-24 Nov — COMPLETE ✅)
* [x] **Apple Results Summary (`/results`):** Score card, accuracy gauge, and `[🆕 Post-24 Nov]` official category cutoff benchmarks (`UR / OBC / EWS / SC / ST`).
* [x] **Pacing Quadrant & Answer-Swap Analysis:** Time-spent vs accuracy matrix flagging panic swaps, overtime leaks (`≥90s`), and rushed guesses (`<7s`).
* [x] **`[🆕 Post-24 Nov]` Post-Test Personal Mentor Verdict:** `0ms` deterministic diagnosis of the `#1` score-leak chapter with 1-tap **`Learn with AI Teacher`** and **`Add 20m Fix to Today's Plan`** (`INJECT_REMEDIAL`).
* [x] **One-Click Error Re-attempt:** Retest failed or skipped questions immediately.

---

## Milestone 4: `1 → 3 → 7` Day Spaced Revision Vault & Oral Viva (🆕 Upgraded Post-24 Nov — COMPLETE ✅)
* [x] **Bookmarked Questions & Auto-Logged Mistakes (`/revision`):** Filter by subject, chapter, mistake tag, or custom bookmark tags + `[🆕 Post-24 Nov]` 15-language live bilingual switcher.
* [x] **`[🆕 Post-24 Nov]` `1 → 3 → 7` Day Leitner Spaced-Repetition Engine (`learningEngine.ts`):** `All Mistakes` | `🔔 Due Today` | `🏆 Mastered` memory queue (`pp_spaced_review_v1`) with pace-aware box graduation.
* [x] **`[🆕 Post-24 Nov]` Hands-Free 15-Language Oral Viva Examiner (`OralExaminerOverlay.tsx`):** Examiner-speaks-first 5-PYQ spoken rapid-fire viva targeting due mistakes & weak chapters with VAD turn-taking, barge-in, and official-key spoken grading.

---

## Milestone 5: Multimodal Rough-Sheet Forensics, Vernacular Voice & Stateful Mentor (🆕 Built 100% Post-24 Nov — COMPLETE ✅)
* [x] **15-Language Bharat & UP Heartland Voice Pack:** Live `Hindi`, `Hinglish`, `Bhojpuri`, `Awadhi`, `Urdu` (RTL Nastaliq + isolated LTR KaTeX) + 10 regional languages via Sarvam AI `Saaras v4` / `Bulbul v3` & Gemini 24kHz Neural Audio.
* [x] **Multimodal Rough-Sheet Error Forensics (`roughSheetForensics.ts`):** Snap handwritten notebook rough work (or printed book questions) in `/tutor` to isolate the exact first broken step (`CORRECT` / `ERROR_HERE` / `CASCADED`) + match real PYQs (`0` bytes raw image DB bloat).
* [x] **Stateful Personal Study Mentor (`/study-plan` & `/dashboard`):** Persistent Mentor Console with 4 atomic PostgreSQL schedule mutations (`REBALANCE_BACKLOG`, `CRUNCH_TODAY`, `INJECT_REMEDIAL`, `CONVERT_HARD_TO_LEARN`), Exam Readiness %, and Morning Mentor Brief.
* [x] **Repeatable `48/48 (100%)` AI Benchmark (`/ai-evals`):** Auditable accuracy, latency, and INR unit-cost observatory.

---

## Milestone 6: Next Roadmap Extensions (Status: IN PROGRESS 🟡)
* [ ] **Cutoff-Closing Digital Twin:** Year-wise historical cutoffs + automatic shift-difficulty normalization + interactive "What-If" score simulator on `/analytics`.
* [ ] **Expanded UP State Recruitment Dossiers & PYQs:** Curated `UPPSC`, `UPSSSC PET`, and `UPPRPB` dossiers and shift archives.
* [ ] **Optional Cross-Device Learning Profile Sync:** Lightweight `User` learning-state snapshot (`<4 KB/user`) syncing Leitner boxes across phone and laptop.
