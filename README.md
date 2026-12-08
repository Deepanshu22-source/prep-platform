# PrepPlatform — Vernacular 2-Way Voice & Agentic Exam OS for Bharat

[![Live Production](https://img.shields.io/badge/Live_App-prep--platform--gray.vercel.app-10B981?style=for-the-badge)](https://prep-platform-gray.vercel.app)
[![CI Status](https://img.shields.io/github/actions/workflow/status/Deepanshu22-source/prep-platform/ci.yml?branch=main&style=for-the-badge&label=CI_Typecheck)](https://github.com/Deepanshu22-source/prep-platform/actions/workflows/ci.yml)
[![AI Benchmark](https://img.shields.io/badge/AI_Benchmark-48%2F48_(100%25)-0EA5E9?style=for-the-badge)](https://prep-platform-gray.vercel.app/ai-evals)
[![Verified PYQs](https://img.shields.io/badge/Official_PYQs-2%2C62%2C559-F59E0B?style=for-the-badge)](https://prep-platform-gray.vercel.app/library)
[![Languages](https://img.shields.io/badge/2--Way_Voice-15_Bharat_Languages-8B5CF6?style=for-the-badge)](https://prep-platform-gray.vercel.app/tutor)

**PrepPlatform** is an open-access, mobile-first (`360px` PWA + unified desktop workspace) **Voice-First Vernacular AI Education & Citizen-Workflow Operating System** built for India's 6+ crore competitive and board exam aspirants across **SSC, Railways (RRB), Banking (IBPS/SBI), UPSC/NDA, State Exams, JEE Main, NEET UG, and CBSE/ICSE**.

Unlike generic English-first chatbots that hallucinate answers in negative-marking exams, PrepPlatform combines **Multimodal Rough-Sheet Error Forensics** (snap handwritten notebook work to pinpoint the exact broken algebra/arithmetic step + match real PYQs), a **Hands-Free 15-Language Vernacular Oral Viva Examiner** (AI examiner speaks first, grades spoken conceptual/option answers against official keys with **Sarvam AI `Saaras v4` + `Bulbul v3`** and **Gemini 24kHz Neural Audio**), **15-language TCS iON bilingual exam papers** (including live **Hindi**, **Hinglish**, **Bhojpuri**, **Awadhi**, and **Urdu**) across **2,62,559 verified official PYQs**, **1 → 3 → 7 day Leitner spaced-repetition & stateful PostgreSQL study-plan mutations**, and **proactive government circular automation**—at `₹0` cost to students.

> **Deep-Dive System Architecture & Data Flows:** See **[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)** for end-to-end Mermaid sequence diagrams, LaTeX/RTL bidi protection internals, Supabase `500 MB` zero-bloat caching math, INR unit economics, and technical Q&A notes.

---

## Hack Uttar Pradesh 2026 — Originality & Component Attribution

*In accordance with the **Hack Uttar Pradesh 2026** originality policy and written confirmation from **Abhinav Kumar Dixit (CTO, RIWA Creatives — Organizing Team, Hack Uttar Pradesh 2026)**, this documentation explicitly labels and separates our pre-existing assessment foundation from the AI, vernacular, and learning-intelligence modules built for the **AI for Bharat & Vernacular Tech** track:*

| Component Tier | Exact Scope & Repository Paths |
| :--- | :--- |
| **1. Pre-Existing Platform Foundation**<br>*(Built Before 24 Nov 2026 — Base Exam & Database Infrastructure)* | • **Core Web & Database Scaffolding:** Next.js App Router + Supabase PostgreSQL + Prisma schema (`prisma/schema.prisma`), authentication (`src/utils/supabase/`), and admin CMS (`src/app/admin/`)<br>• **Structured Indic Exam Corpus:** `2,62,559` verified official multi-shift PYQs across 39 Indian exams (`Exam`, `Subject`, `Chapter`, `Question`, `Attempt`)<br>• **Base Practice Surfaces:** Timed CBT simulator (`src/app/(student)/exam/`), chapter library (`src/app/(student)/library/`), base bookmark vault (`src/app/(student)/revision/`), base SQL pacing metrics (`src/actions/analytics.ts`), and `.gov.in` portal poller (`src/lib/sentinel/sentinel-engine.ts`) |
| **2. 🆕 NEW — Built & Upgraded Post-24 Nov (`Dec 1–8, 2026`)**<br>*(Track: **AI for Bharat & Vernacular Tech** — `src/lib/ai/*`, `src/lib/learningEngine.ts`, `src/app/api/ai/*`, `src/components/ai/*`)* | • **🆕 15-Language Bharat & UP Heartland NLP Engine (`Hindi`, `Hinglish`, `Bhojpuri`, `Awadhi`, `Urdu` + 10 Regional Languages):** `src/lib/ai/indicLanguages.ts`, `src/lib/ai/mathToSpeech.ts`, `src/lib/ai/useBilingualPaper.ts`, `src/app/api/ai/vernacular/route.ts`, RTL Urdu + LTR KaTeX math isolation (`src/components/MathText.tsx`, `src/app/globals.css`)<br>• **🆕 Multimodal Rough-Sheet Error Forensics (`0`-Byte DB Image Bloat):** `src/lib/ai/roughSheetForensics.ts`, `RoughSheetForensicsWidget` in `src/components/ai/AgentWidgets.tsx` (handwritten step transcription, root-cause `CORRECT` / `ERROR_HERE` / `CASCADED` isolation with `512`-token math reasoning verification, 262k PYQ trap matching, and 15-language spoken diagnosis)<br>• **🆕 Hands-Free 15-Language Oral Viva Examiner & Split Voice UX:** `src/app/api/ai/oral-examiner/route.ts`, `src/components/ai/OralExaminerOverlay.tsx`, `src/lib/ai/useVoiceDictation.ts`, `src/components/ai/LiveVoiceOrbOverlay.tsx`, `src/lib/ai/useTwoWayVoice.ts`, `src/lib/ai/useWakeWordStandby.ts`, `src/app/api/ai/voice-turn/route.ts`, `src/app/api/ai/speech/stt/` & `tts/` (Sarvam AI `Saaras v4` + `Bulbul v3` + Gemini `ur-IN` 24kHz WAV + ₹0 Web Speech cascade)<br>• **🆕 Mastery-Aware AI Tutor & Chapter-Specific PYQ RAG (`/tutor`):** `src/lib/ai/tutorAgent.ts`, `src/lib/ai/pyqSearch.ts`, `src/app/(student)/tutor/` (adaptive `BASICS_FIRST` vs `FAST_SHORTCUT` depth from student mastery profile, Socratic micro-checks, 1-tap follow-up pills, and `हिंदी / भोजपुरी / अवधी / اردو` starter pills)<br>• **🆕 Closed-Loop Learning & `1 → 3 → 7` Day Spaced-Repetition Engine:** `src/lib/learningEngine.ts` (₹0 mistake diagnosis, Laplace-smoothed Bayesian `Topic Mastery %`, `pp_spaced_review_v1` Leitner `1–3–7d` memory queue on `/revision`, post-test Mentor Verdict + 1-tap remedial injection on `/results`, and Dashboard Morning Mentor Brief in `src/components/dashboard/AiCopilotLoopCard.tsx`)<br>• **🆕 Citizen Document Simplifier & Exam Form Guide (`/exam-guide`, `/updates/[id]`):** `src/lib/ai/examKnowledgeBase.ts`, `src/lib/ai/liveExamPulse.ts`, `src/app/api/ai/exam-guide/route.ts`, `src/app/(student)/exam-guide/`, `src/components/VernacularNoticeCopilot.tsx`<br>• **🆕 Stateful Personal Study Mentor & Repeatable 48-Case Benchmark (`/study-plan`, `/ai-evals`):** `src/lib/ai/studyPlannerEngine.ts` (4 atomic PostgreSQL schedule mutations: `REBALANCE_BACKLOG`, `CRUNCH_TODAY`, `INJECT_REMEDIAL`, `CONVERT_HARD_TO_LEARN`), `src/app/api/ai/study-plan/chat/route.ts`, `src/app/(student)/ai-evals/`, `__tests__/run_ai_benchmark.ts`, `src/lib/ai/aiBenchmarkReport.json` (**`48/48 = 100%`** verified pass rate) |
| **3. Ongoing Sprint Extensions**<br>*(Incremental Additions)* | • **UP State Recruitment Dossiers & Curated State PYQs:** Manual verification & addition of Uttar Pradesh recruitment dossiers (`UPPSC`, `UPSSSC`, `UPPRPB`) and state-exam questions<br>• **Sentence-1 Streaming Voice Synthesis:** Sub-second first-audio chunking to reduce vernacular TTS latency on low-bandwidth rural 4G networks |

### Track Alignment: *AI for Bharat & Vernacular Tech*
1. **Indic Linguistic Dataset & Grounded Retrieval (`0` Hallucinated Answers):** Harnesses a structured **`2,62,559`-question official Indian exam corpus**, a **15-language syllabus synonym lexicon** (`pyqSearch.ts` with multi-token chapter-specificity pruning), and **localized spoken-math rules** (`mathToSpeech.ts`) so regional-language students retrieve exact shift-verified questions and official keys.
2. **Live Uttar Pradesh Heartland Linguistic Pack (`Hindi`, `Hinglish`, `Bhojpuri`, `Awadhi`, `Urdu` + 10 Bharat Languages):** Supports Purvanchal **Bhojpuri** and Central UP **Awadhi** via Unicode-safe Devanagari dialect rules + neural `hi-IN` prosody, and **Urdu (`اردو`)** via Perso-Arabic Nastaliq RTL layout (`dir="auto"` with isolated LTR KaTeX equations) + dedicated `ur-IN` 24kHz neural WAV synthesis.
3. **Multimodal Pen-and-Paper Forensics, Oral Viva & Closed-Loop Remediation:** Bridges offline notebook rough work (`roughSheetForensics.ts`) and commute-friendly spoken active recall (`OralExaminerOverlay.tsx`) directly into `1–3–7` day spaced repetition (`learningEngine.ts`), simplifies `.gov.in` recruitment circulars into regional checklists (`/exam-guide`, `/updates/[id]`), and executes atomic PostgreSQL schedule adjustments (`/study-plan`, `/results`, `/dashboard`).

---

## Quick Judge & Reviewer Links (No Login Required)

*Tags clearly distinguish modules **🆕 Built 100% Post-24 Nov** vs **🆕 AI-Upgraded Post-24 Nov** on top of our pre-existing PYQ base:*

| Surface | Post-24 Nov Status | Live URL | What to Inspect |
| :--- | :--- | :--- | :--- |
| **Live AI Evals (`48/48`)** | `🆕 NEW (Post-24 Nov)` | [prep-platform-gray.vercel.app/ai-evals](https://prep-platform-gray.vercel.app/ai-evals) | **Verified `48/48 (100%)` Repeatable AI Benchmark**, live PostgreSQL latency & `₹` unit cost/turn, + **15-Language Math-to-Speech Test Bench** (audition `अवधी`, `اردو`, `भोजपुरी`, `हिंदी` live) |
| **Voice & Vision PYQ Tutor (`/tutor`)** | `🆕 NEW (Post-24 Nov)` | [prep-platform-gray.vercel.app/tutor](https://prep-platform-gray.vercel.app/tutor) | **📸 Snap Handwritten Rough Sheet** (or tap **`Try Sample →`** for live step-by-step error forensics), **`🎙️ Oral Viva`** (5-PYQ spoken examiner), **Mastery-Aware Adaptive Depth**, 1-tap `हिंदी • भोजपुरी • अवधी • اردو` pills, & `((•))` Live Voice Orb |
| **Citizen Exam Guide (`/exam-guide`)** | `🆕 NEW (Post-24 Nov)` | [prep-platform-gray.vercel.app/exam-guide](https://prep-platform-gray.vercel.app/exam-guide) | Strictly-scoped **Official Eligibility, Documents & Form Agent** with 1-tap `हिंदी • भोजपुरी • अवधी • اردو` pills, checkable document checklists, scope abstention on math doubts, & `((•))` Live Voice Orb |
| **Stateful Personal Study Mentor (`/study-plan`)** | `🆕 NEW (Post-24 Nov)` | [prep-platform-gray.vercel.app/study-plan](https://prep-platform-gray.vercel.app/study-plan) | Persistent **Personal Mentor Console** (`Post-Test Debrief`, `Missed-Day Check-In`, 4 atomic PostgreSQL schedule mutations: `REBALANCE_BACKLOG`, `CRUNCH_TODAY`, `INJECT_REMEDIAL`, `CONVERT_HARD_TO_LEARN`) + Live Voice Call |
| **Spaced Revision & Oral Viva (`/revision`)** | `🆕 Upgraded (Post-24 Nov)` | [prep-platform-gray.vercel.app/revision](https://prep-platform-gray.vercel.app/revision) | **`1 → 3 → 7` Day Leitner Spaced Memory Queue** (`🔔 Due Today` \| `🏆 Mastered`), **`🎙️ Oral Viva`** hands-free spoken quiz on due mistakes, & 15-language Flashcards |
| **Post-Test Mentor Verdict (`/results`)** | `🆕 Upgraded (Post-24 Nov)` | [prep-platform-gray.vercel.app/results](https://prep-platform-gray.vercel.app/results) | Deterministic **Personal Mentor Verdict** calling out `#1` score-leak chapter, option swaps & overtime traps, with 1-tap **`Learn with AI Teacher`** & **`Add 20m Fix to Today's Plan`** |
| **Bilingual Practice & Recovery (`/library`)** | `🆕 Upgraded (Post-24 Nov)` | [prep-platform-gray.vercel.app/library](https://prep-platform-gray.vercel.app/library) | **15-Language Live Bilingual Switcher** (`0 bytes` DB bloat, `180`-item local cache), **Mistake Auto-Diagnosis** (`Silly Mistake` vs `Concept Gap`), **Bayesian Mastery %**, & **3-Q Recovery Drill** on pre-existing 262k PYQ base |
| **Govt Exam Pulse (`/updates`)** | `🆕 Upgraded (Post-24 Nov)` | [prep-platform-gray.vercel.app/updates](https://prep-platform-gray.vercel.app/updates) | **15-Language Citizen Notice Simplifier & Voice Q&A** layered onto pre-existing `.gov.in` / `.ac.in` circular poller |
| **Unified Dashboard (`/dashboard`)** | `🆕 Upgraded (Post-24 Nov)` | [prep-platform-gray.vercel.app/dashboard](https://prep-platform-gray.vercel.app/dashboard) | **AI Copilot** with live **Exam Readiness %**, contextual **Morning Mentor Strip** (1-tap `Rebalance Now` / `Review Due`), **`🎙️ Viva`** quick-start, & 15-language voice brief |

---

## High-Level System Architecture

*(For detailed step-by-step sequence diagrams, LaTeX/RTL protection rules, caching math, and Q&A walkthroughs, open **[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)**.)*

```mermaid
flowchart TB
    subgraph Client["Unified Client PWA (360px Mobile & Centered Desktop)"]
        Wake["₹0 Wake-Word Standby ('Hello Teacher' / 'Namaste Guruji')"]
        VoiceUX["Voice & Vision UX: 📸 Rough-Sheet Snap + 🎙️ Oral Viva + ((•)) Live Voice Orb"]
        BilingualCache["15-Language Bilingual Hook + Learning Engine (Bayesian Mastery % • 1-3-7d Leitner Queue)"]
        Workspaces["/dashboard • /tutor • /study-plan • /results • /revision • /exam-guide • /ai-evals"]
    end

    subgraph Server["Next.js 16 Serverless Layer (Vercel Mumbai bom1 • 64 Routes)"]
        LangDetect["Unicode-Safe 15-Language & Dialect Detector (Bhojpuri • Awadhi • RTL Urdu • Hinglish)"]
        Gateway["Model-Agnostic Gateway + LaTeX JSON Sanitizer (modelGateway.ts)"]
        VisionForensics["Rough-Sheet Vision Forensics (roughSheetForensics.ts • 512-Token Math Audit)"]
        OralVivaAPI["POST /api/ai/oral-examiner (5-PYQ Vernacular Viva + Official-Key Grader)"]
        Agent["Mastery-Aware PYQ Tutor + Citizen Exam Guide + Stateful Study Mentor Mutator"]
        VernacularAPI["POST /api/ai/vernacular (120-Item RAM LRU • Isolated 300/day PYQ Quota)"]
        SpeechAPI["POST /api/ai/speech/stt & /tts + mathToSpeech.ts (60-Item Audio LRU)"]
    end

    subgraph Providers["3-Tier Speech & Reasoning Cascade (Zero-Downtime)"]
        Sarvam["Tier 1 Indic Speech: Sarvam AI (Saaras v4 STT + Bulbul v3 TTS)"]
        NeuralFallback["Tier 2 Reasoning & Urdu ur-IN 24kHz WAV TTS: Gemini Flash / Flash-Lite"]
        LocalFallback["Tier 3 Saver: On-Device Browser Web Speech (₹0)"]
    end

    subgraph DB["Supabase PostgreSQL (22 RLS-Protected Tables • ~417 MB / 500 MB)"]
        PYQs["2,62,559 Official PYQs + Verified Answer Keys (39 Exams)"]
        Telemetry["Attempts, Question Pacing, Revision Vault & 7-Day StudyPlan Tasks"]
        Circulars["ExamUpdate (Official Govt Notices, Cutoffs & Roll Check)"]
        Audit["AiUsageLog + AiMessage Grounding + 48/48 Benchmark Report"]
    end

    Wake --> VoiceUX --> Workspaces
    BilingualCache --> Workspaces
    Workspaces --> SpeechAPI & Agent & VisionForensics & OralVivaAPI & VernacularAPI
    SpeechAPI --> Sarvam
    SpeechAPI -.->|"Urdu ur-IN & Auto-Fallback"| NeuralFallback
    SpeechAPI -.->|"₹0 Saver Mode"| LocalFallback
    Agent & VisionForensics & OralVivaAPI & VernacularAPI --> LangDetect --> Gateway --> NeuralFallback
    Agent & VisionForensics & OralVivaAPI --> PYQs & Telemetry & Circulars & Audit
```

---

## Open-Source Frameworks, Packages & Public API Citations

In compliance with Hack Uttar Pradesh 2026 rules (*"Open-source frameworks, packages, boilerplate scaffolding, and public APIs are allowed, provided they are cited in the project README.md"*), every dependency in `package.json` and external public API is cited below:

| Layer | Cited Open-Source Packages, Scaffolding & Public APIs |
| :--- | :--- |
| **Core Web Framework & Styling** | [Next.js 16](https://nextjs.org) (`create-next-app` App Router scaffolding), [React 19 & React DOM](https://react.dev), [TypeScript 5](https://www.typescriptlang.org), [Tailwind CSS v4 (`@tailwindcss/postcss`)](https://tailwindcss.com), [ESLint 9](https://eslint.org) |
| **UI, Markdown & Math Rendering** | [Framer Motion](https://www.framer.com/motion/), [Lucide React](https://lucide.dev), [KaTeX](https://katex.org), [`react-markdown`](https://github.com/remarkjs/react-markdown), [`remark-gfm`](https://github.com/remarkjs/remark-gfm), [`remark-math`](https://github.com/remarkjs/remark-math), [`rehype-katex`](https://github.com/remarkjs/remark-math), [`rehype-raw`](https://github.com/rehypejs/rehype-raw), [`qrcode`](https://github.com/soldair/node-qrcode), [`canvas-confetti`](https://github.com/catdad/canvas-confetti) |
| **Database, Auth, Parsing & Push** | [Prisma ORM (`prisma`, `@prisma/client`)](https://www.prisma.io), [Supabase (`@supabase/supabase-js`, `@supabase/ssr`)](https://supabase.com), [`cheerio`](https://cheerio.js.org) (official notice HTML parsing), [`pdf-parse`](https://www.npmjs.com/package/pdf-parse) & [`pdf-lib`](https://pdf-lib.js.org) (government circular PDF parsing/export), [`web-push`](https://github.com/web-push-libs/web-push) (VAPID exam alerts), [`glob`](https://github.com/isaacs/node-glob), [`tsx`](https://tsx.is) |
| **Public AI & Speech APIs** | [Google Gemini API (`@google/genai`)](https://ai.google.dev) (grounded reasoning, LaTeX-safe structured JSON, bilingual adaptation & `ur-IN` 24kHz neural WAV TTS), [Sarvam AI API](https://www.sarvam.ai) (`Saaras v4` Indic STT & `Bulbul v3` Indic TTS), W3C Browser Web Audio & Web Speech APIs |
| **Hosting & Official Public Data** | [Vercel](https://vercel.com) (`bom1` Mumbai serverless deployment), GitHub Actions CI, official public government notice portals (`upsc.gov.in`, `ssc.gov.in`, `nta.ac.in`, `rrbcdg.gov.in`, `ibps.in`, `sbi.co.in`, `rbi.org.in`, `cbse.gov.in`, `cisce.org`) + Google News RSS (`news.google.com/rss` cached live exam pulse) |

---

## Local Development & Reproducing the `48/48` Benchmark

1. **Clone & install dependencies**
   ```bash
   git clone https://github.com/Deepanshu22-source/prep-platform.git
   cd prep-platform
   npm install
   ```

2. **Configure environment variables**
   ```bash
   cp .env.example .env
   ```
   Fill in `.env` (`DATABASE_URL`, `DIRECT_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `GEMINI_API_KEY`, and `SARVAM_API_KEY`).

3. **Generate Prisma client & start dev server**
   ```bash
   npx prisma generate
   npm run dev
   ```

4. **Run the repeatable 48-case AI evaluation benchmark**
   ```bash
   npx tsx --env-file=.env __tests__/run_ai_benchmark.ts
   ```

5. **Typecheck & production build**
   ```bash
   npx next typegen && npx tsc --noEmit
   npx next build --webpack
   ```
