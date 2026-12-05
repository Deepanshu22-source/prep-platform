# PrepPlatform — Vernacular 2-Way Voice & Agentic Exam OS for Bharat

[![Live Production](https://img.shields.io/badge/Live_App-prep--platform--gray.vercel.app-10B981?style=for-the-badge)](https://prep-platform-gray.vercel.app)
[![CI Status](https://img.shields.io/github/actions/workflow/status/Deepanshu22-source/prep-platform/ci.yml?branch=main&style=for-the-badge&label=CI_Typecheck)](https://github.com/Deepanshu22-source/prep-platform/actions/workflows/ci.yml)
[![Live AI Evals](https://img.shields.io/badge/Live_Telemetry-%2Fai--evals-0EA5E9?style=for-the-badge)](https://prep-platform-gray.vercel.app/ai-evals)
[![Verified PYQs](https://img.shields.io/badge/Official_PYQs-2%2C62%2C559-F59E0B?style=for-the-badge)](https://prep-platform-gray.vercel.app/library)
[![Languages](https://img.shields.io/badge/2--Way_Voice-13_Bharat_Languages-8B5CF6?style=for-the-badge)](https://prep-platform-gray.vercel.app/tutor)

**PrepPlatform** is an open-access, mobile-first (`360px` PWA + unified desktop workspace) **Voice-First Vernacular AI Education & Citizen-Workflow Operating System** built for India's 6+ crore competitive and board exam aspirants across **SSC, Railways (RRB), Banking (IBPS/SBI), UPSC/NDA, JEE Main, NEET UG, and CBSE/ICSE**.

Unlike generic English-first chatbots that hallucinate answers in negative-marking exams, PrepPlatform combines **hands-free 2-way vernacular speech-to-speech agents** (powered by **Sarvam AI `Saaras v4` + `Bulbul v3`** with neural & local fallbacks), **on-device wake-word activation** (*"Hello Teacher" / "Namaste Guruji"*), **13-language TCS iON bilingual exam papers** across **2,62,559 verified official PYQs**, and **proactive government circular automation**—at `₹0` cost to students.

---

## Hack Uttar Pradesh 2026 — Originality & Component Attribution

*In accordance with the **Hack Uttar Pradesh 2026** originality policy and written confirmation from **Abhinav Kumar Dixit (CTO, RIWA Creatives — Organizing Team, Hack Uttar Pradesh 2026)**, this documentation explicitly labels and separates our pre-existing assessment foundation from the AI & vernacular voice modules built for the **AI for Bharat & Vernacular Tech** track:*

| Component Tier | Exact Scope & Repository Paths |
| :--- | :--- |
| **1. Pre-Existing Platform Foundation**<br>*(Base Exam & Database Infrastructure)* | • **Core Web & Database Scaffolding:** Next.js App Router + Supabase PostgreSQL + Prisma schema (`prisma/schema.prisma`), authentication (`src/utils/supabase/`), and admin CMS (`src/app/admin/`)<br>• **Structured Indic Exam Corpus:** `2,62,559` verified official multi-shift PYQs across 39 Indian exams (`Exam`, `Subject`, `Chapter`, `Question`, `Attempt`)<br>• **Base Practice Surfaces:** Timed CBT simulator (`src/app/(student)/exam/`), chapter library (`src/app/(student)/library/`), bookmark vault (`src/app/(student)/revision/`), base SQL pacing metrics (`src/actions/analytics.ts`), and `.gov.in` portal poller (`src/lib/sentinel/sentinel-engine.ts`) |
| **2. AI & Vernacular Modules**<br>*(Track: **AI for Bharat & Vernacular Tech** — `src/lib/ai/*`, `src/app/api/ai/*`, `src/components/ai/*`)* | • **13-Language Bharat Vernacular & Indic NLP Engine:** `src/lib/ai/indicLanguages.ts`, `src/lib/ai/mathToSpeech.ts`, `src/lib/ai/useBilingualPaper.ts`, `src/app/api/ai/vernacular/route.ts` (includes live **Hindi**, **Hinglish**, & Purvanchal **Bhojpuri**)<br>• **Split 2-Button Voice UX (`🎙️` Dictation + `((•))` Live Voice Call Orb):** `src/lib/ai/useVoiceDictation.ts`, `src/components/ai/LiveVoiceOrbOverlay.tsx`, `src/lib/ai/useTwoWayVoice.ts`, `src/lib/ai/useWakeWordStandby.ts`, `src/app/api/ai/voice-turn/route.ts`, `src/app/api/ai/speech/stt/` & `tts/` (Sarvam AI `Saaras v4` + `Bulbul v3` 3-tier cascade + acoustic barge-in)<br>• **Multilingual AI Tutor & Cross-Lingual PYQ Retrieval (`/tutor`):** `src/lib/ai/tutorAgent.ts`, `src/lib/ai/pyqSearch.ts`, `src/components/ai/AgentWidgets.tsx`, `src/app/(student)/tutor/`<br>• **Citizen Document Simplifier & Exam Form Guide (`/exam-guide`, `/updates/[id]`):** `src/lib/ai/examKnowledgeBase.ts`, `src/lib/ai/liveExamPulse.ts`, `src/app/api/ai/exam-guide/route.ts`, `src/app/(student)/exam-guide/`, `src/components/VernacularNoticeCopilot.tsx`<br>• **Personalised Telemetry-Driven AI Learning & Live Evals:** `src/lib/ai/studyPlannerEngine.ts`, `src/app/api/ai/study-plan/chat/route.ts`, `src/components/ai/AiPerformanceAnalystCard.tsx`, `src/app/(student)/ai-evals/`, `src/lib/ai/modelGateway.ts` |
| **3. Hackathon Coding-Sprint Roadmap**<br>*(Incremental Git Commits During Official Event Window)* | • **Full Uttar Pradesh Linguistic Pack (`Awadhi` & `Urdu`):** Extending `indicLanguages.ts` & `mathToSpeech.ts` to Purvi-Hindi **Awadhi** and RTL Nastaliq **Urdu (`ur-IN`)** alongside live **Bhojpuri**, **Hindi**, and **Hinglish**<br>• **UP State Recruitment & Citizen Dossiers:** Verified eligibility, reservation, OTR, and document checklists for **UPPSC PCS**, **UPSSSC PET**, **UPPRPB (UP Police)**, and **UPTET**<br>• **Sentence-1 Streaming Voice Synthesis:** Sub-second first-audio chunking to reduce vernacular voice latency and TTS character usage on rural 4G networks |

### Track Alignment: *AI for Bharat & Vernacular Tech*
1. **Indic Linguistic Dataset & Grounded Retrieval:** Harnesses a structured **`2,62,559`-question bilingual Indian exam corpus**, a **13-language syllabus synonym lexicon** (`pyqSearch.ts`), and **localized spoken-math rules** (`mathToSpeech.ts`) so regional-language students retrieve exact official questions without LLM hallucination.
2. **Multilingual Voice Assistants & Heartland Dialect Scalability (`Hindi`, `Hinglish`, `Bhojpuri` → `Awadhi` & `Urdu`):** Our modular language registry (`IndicLanguageConfig`) decouples script normalization, localized math verbalization, and phonetic TTS bridging from agent logic. **Purvanchal Bhojpuri** is already live via Devanagari phonetic bridging over neural `hi-IN` prosody; the exact same plug-in architecture scales directly to **Awadhi** (Purvi-Hindi Devanagari lexical & phonetic rules) and **Urdu** (`ur-IN` Perso-Arabic Nastaliq RTL UI + Hindustani neural speech synthesis).
3. **Citizen Document Simplifiers & Personalised Triage:** Simplifies dense `.gov.in` recruitment PDFs and multi-step form workflows into regional-language checklists (`/exam-guide`, `/updates/[id]`), and triages each student's real attempt telemetry into personalized 7-day study blocks (`/study-plan`).

---

## Quick Judge & Reviewer Links (No Login Required)

| Surface | Live URL | What to Inspect |
| :--- | :--- | :--- |
| **Unified Dashboard** | [prep-platform-gray.vercel.app/dashboard](https://prep-platform-gray.vercel.app/dashboard) | Centered 4-pillar **AI Copilot** (`AI Tutor`, `Exam Guide`, `Study Plan`, `Mistake Audit`), 13-language voice brief, exam switcher |
| **Voice PYQ Tutor (`/tutor`)** | [prep-platform-gray.vercel.app/tutor](https://prep-platform-gray.vercel.app/tutor) | **ChatGPT/Gemini-style Voice UX**: `🎙️` silent voice-to-text dictation + `((•))` **Full-Screen Live Voice Orb** (`Sarvam Bulbul v3 HD` + acoustic barge-in) + `Wake ON` (*"Hello Teacher"*); 262k PYQ grounding & bilingual quizzes |
| **Citizen Exam Guide (`/exam-guide`)** | [prep-platform-gray.vercel.app/exam-guide](https://prep-platform-gray.vercel.app/exam-guide) | Strictly-scoped **Official Eligibility, Documents & Form Agent** (`RRB NTPC`, `SSC`, `UPSC`, `Banking`, `JEE`, `NEET`, `UP Police`, `BPSC` via ₹0 live RSS + `.gov.in` circulars), checkable document checklists, & `((•))` Live Voice Orb |
| **Conversational Study Mentor (`/study-plan`)** | [prep-platform-gray.vercel.app/study-plan](https://prep-platform-gray.vercel.app/study-plan) | Borderless telemetry-aware AI Mentor with multi-slot natural understanding, `🎙️` dictation + `((•))` Live Voice Orb, & closed-loop 7-day blocks |
| **Bilingual Exam & Practice (`/library`)** | [prep-platform-gray.vercel.app/library](https://prep-platform-gray.vercel.app/library) | **13-Language TCS iON Bilingual Paper Switcher** (next-question prefetching), Live Voice Doubt Orb in Practice, & silent exam-hall discipline in Timed CBT Mocks |
| **Live AI Evals (`/ai-evals`)** | [prep-platform-gray.vercel.app/ai-evals](https://prep-platform-gray.vercel.app/ai-evals) | Live `SARVAM HD` telemetry (`2,62,559` PYQs, grounding %, latency ms, `₹` unit cost/turn) + **13-Language Math-to-Speech Test Bench** |
| **Govt Exam Pulse (`/updates`)** | [prep-platform-gray.vercel.app/updates](https://prep-platform-gray.vercel.app/updates) | Live auto-published `.gov.in` / `.ac.in` circulars (`upsc.gov.in`, `ssc.gov.in`, `nta.ac.in`, `ibps.in`, `sbi.co.in`) with 13-language Notice Summary & Voice Q&A |
| **Pacing & Score Analytics (`/analytics`)** | [prep-platform-gray.vercel.app/analytics](https://prep-platform-gray.vercel.app/analytics) | SQL Pacing Quadrant + AI Performance Analyst with 13-language audio briefing & Live Voice Score Coach |

---

## System Architecture

```mermaid
flowchart TB
    subgraph Client["Unified Client PWA (360px Mobile & Centered Desktop)"]
        Wake["₹0 On-Device Wake-Word Standby ('Hello Teacher' / 'Namaste Guruji')"]
        VoiceUX["Split Voice UX: 🎙️ Silent Dictation + ((•)) Full-Screen Live Voice Orb (Barge-In • 6s Idle Standby)"]
        Workspaces["/tutor • /exam-guide • /study-plan • /exam (Bilingual + Voice Doubt) • /analytics • /updates"]
        EvalsUI["/ai-evals Real-Time Judge Observatory"]
    end

    subgraph Server["Next.js 16 Serverless Layer (Vercel Mumbai bom1)"]
        LangDetect["2-Layer Auto Language & Dialect Detector (13 Languages • Scalable to Awadhi & Urdu)"]
        Gateway["Model-Agnostic Gateway (modelGateway.ts)"]
        Agent["5-Tool PYQ Tutor + Citizen Exam Guide + Study Mentor + Voice Turn API"]
        VernacularAPI["POST /api/ai/vernacular (120-Item LRU • Solutions • Bilingual PYQs • Notices)"]
        SpeechAPI["POST /api/ai/speech/stt & /tts + mathToSpeech.ts + 60-Item Audio LRU"]
    end

    subgraph Providers["3-Tier Speech & Reasoning Cascade (Zero-Downtime)"]
        Sarvam["Tier 1 Speech: Sarvam AI (Saaras v4 Auto-STT + Bulbul v3 Neural TTS)"]
        NeuralFallback["Tier 2 Speech & Reasoning: Multimodal Frontier & Flash-Lite Models"]
        LocalFallback["Tier 3 Saver: On-Device Browser Web Speech (₹0)"]
    end

    subgraph DB["Supabase PostgreSQL (22 RLS-Protected Tables • <420 MB)"]
        PYQs["2,62,559 Official PYQs + Verified Answer Keys (39 Exams)"]
        Telemetry["Attempts, Question Pacing, Revision Vault & 7-Day StudyPlan Tasks"]
        Circulars["ExamUpdate (Official Govt Notices, Cutoffs & Roll Check)"]
        Audit["AiUsageLog + AiMessage Grounding & Feedback"]
    end

    Wake --> VoiceUX --> Workspaces
    Workspaces --> SpeechAPI & Agent & VernacularAPI
    SpeechAPI --> Sarvam
    SpeechAPI -.->|"Auto-Fallback"| NeuralFallback
    SpeechAPI -.->|"Saver Mode"| LocalFallback
    Agent & VernacularAPI --> LangDetect --> Gateway --> NeuralFallback
    Agent --> PYQs & Telemetry & Circulars & Audit
    EvalsUI --> Audit & PYQs & Circulars
```

---

## Core Capabilities

### 1. Split 2-Button Vernacular Voice UX & Wake-Word Standby (`13 Bharat Languages`)
Supports `English`, `हिंदी`, `Hinglish`, `भोजपुरी (Purvanchal)`, `मराठी`, `বাংলা`, `தமிழ்`, `తెలుగు`, `ગુજરાતી`, `ಕನ್ನಡ`, `മലയാളം`, `ଓଡ଼ିଆ`, and `ਪੰਜਾਬੀ` (with modular plug-in scalability to **Awadhi** and **Urdu**):
- **Live `Sarvam HD` 3-Tier Cascade:** `Sarvam Bulbul v3` (`~1.7s` native Indian prosody) → `Neural 24kHz WAV Audio` → `₹0 Web Speech`, paired with `Sarvam Saaras v4` auto-language STT.
- **ChatGPT / Gemini-Style Split Controls (`useVoiceDictation.ts` + `LiveVoiceOrbOverlay.tsx`):** `🎙️` transcribes speech quietly into the text box for review/editing before send, while `((•))` launches a dedicated full-screen **Live Voice Call Orb** with acoustic echo-cancelled barge-in, concise `<55-word` spoken replies, and `6s` idle auto-standby.
- **Opt-In Multilingual Wake Word (`src/lib/ai/useWakeWordStandby.ts`):** Toggle `Wake ON` at `₹0` API standby cost and say *"Hello Teacher"*, *"Hey Tutor"*, *"Namaste Guruji"*, *"Pranam Sir"*, or *"Vanakkam Sir"*—either standalone or in one continuous breath with your doubt.
- **Heartland Dialect Bridging (`Bhojpuri` Live → `Awadhi` & `Urdu` Ready):** Preserves authentic Purvanchal Bhojpuri grammar and vocabulary (`बा`, `बानी`, `रउआ`, `देखीं`, `बुझाईं`) on STT/LLM and synthesizes naturally over `hi-IN` neural prosody; designed to extend identically to **Awadhi** (Devanagari Purvi-Hindi) and **Urdu** (`ur-IN` Nastaliq script + Hindustani prosody).

### 2. TCS iON 13-Language Bilingual Exam Mode & Inline Voice Doubt
- **On-Demand Bilingual Papers (`src/lib/ai/useBilingualPaper.ts`):** Serves `2,62,559 × 13 = 34+ lakh` bilingual question variants at `0 MB` extra database storage using RAM LRU caching and silent next-question prefetching (`currentIndex + 1`).
- **Exam-Hall Discipline:** Chapter Practice includes `🔊` read-aloud, 13-language step-by-step solution adaptation (`UnifiedSolutionView`), and an inline **2-Way Voice Doubt Sheet** (`TwoWayVoiceSheet`), while Timed Full Mock CBT simulations stay strictly silent with only the TCS iON `🌐 View In` paper switcher.

### 3. Bounded 5-Tool PYQ Agent, Telemetry-Aware Study Mentor & Citizen Workflows
- **5-Tool PYQ Agent (`src/lib/ai/tutorAgent.ts`):** Cross-lingual `search_pyq_archive` (13-language syllabus synonym map), `inspect_student_telemetry`, `launch_inline_pyq_quiz` (bilingual MCQ cards), `save_to_revision_vault`, and `check_official_exam_workflow`.
- **Conversational AI Study Mentor (`/study-plan`):** Opens autonomously using real PostgreSQL attempt telemetry, extracts multiple prep constraints in a single natural message, and generates closed-loop 7-day schedules.
- **Citizen Exam Guide (`/exam-guide`) & Notice Simplifier (`/updates/[id]`):** Strictly-scoped official eligibility, age-limit, reservation, interactive document checklists (`examKnowledgeBase.ts` + ₹0 cached live RSS `liveExamPulse.ts`), and 13-language `.gov.in` circular summaries with Live Voice Q&A.

---

## Open-Source Frameworks, Packages & Public API Citations

In compliance with Hack Uttar Pradesh 2026 rules (*"Open-source frameworks, packages, boilerplate scaffolding, and public APIs are allowed, provided they are cited in the project README.md"*), every dependency in `package.json` and external public API is cited below:

| Layer | Cited Open-Source Packages, Scaffolding & Public APIs |
| :--- | :--- |
| **Core Web Framework & Styling** | [Next.js 16](https://nextjs.org) (`create-next-app` App Router scaffolding), [React 19 & React DOM](https://react.dev), [TypeScript 5](https://www.typescriptlang.org), [Tailwind CSS v4 (`@tailwindcss/postcss`)](https://tailwindcss.com), [ESLint 9](https://eslint.org) |
| **UI, Markdown & Math Rendering** | [Framer Motion](https://www.framer.com/motion/), [Lucide React](https://lucide.dev), [KaTeX](https://katex.org), [`react-markdown`](https://github.com/remarkjs/react-markdown), [`remark-gfm`](https://github.com/remarkjs/remark-gfm), [`remark-math`](https://github.com/remarkjs/remark-math), [`rehype-katex`](https://github.com/remarkjs/remark-math), [`rehype-raw`](https://github.com/rehypejs/rehype-raw), [`qrcode`](https://github.com/soldair/node-qrcode), [`canvas-confetti`](https://github.com/catdad/canvas-confetti) |
| **Database, Auth, Parsing & Push** | [Prisma ORM (`prisma`, `@prisma/client`)](https://www.prisma.io), [Supabase (`@supabase/supabase-js`, `@supabase/ssr`)](https://supabase.com), [`cheerio`](https://cheerio.js.org) (official notice HTML parsing), [`pdf-parse`](https://www.npmjs.com/package/pdf-parse) & [`pdf-lib`](https://pdf-lib.js.org) (government circular PDF parsing/export), [`web-push`](https://github.com/web-push-libs/web-push) (VAPID exam alerts), [`glob`](https://github.com/isaacs/node-glob), [`tsx`](https://tsx.is) |
| **Public AI & Speech APIs** | [Google Gemini API (`@google/genai`)](https://ai.google.dev) (grounded reasoning, structured JSON, bilingual adaptation & neural audio fallback), [Sarvam AI API](https://www.sarvam.ai) (`Saaras v4` Indic STT & `Bulbul v3` Indic TTS), W3C Browser Web Audio & Web Speech APIs |
| **Hosting & Official Public Data** | [Vercel](https://vercel.com) (`bom1` Mumbai serverless deployment), GitHub Actions CI, official public government notice portals (`upsc.gov.in`, `ssc.gov.in`, `nta.ac.in`, `rrbcdg.gov.in`, `ibps.in`, `sbi.co.in`, `rbi.org.in`, `cbse.gov.in`, `cisce.org`) + Google News RSS (`news.google.com/rss` cached live exam pulse) |

---

## Local Development Setup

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

4. **Typecheck & production build**
   ```bash
   npx next typegen && npx tsc --noEmit
   npx next build --webpack
   ```

---

## Key Repository Paths

```text
src/
├── app/
│   ├── (student)/
│   │   ├── dashboard/           # Centered 4-Pillar AI Copilot + 13-Language Voice Brief
│   │   ├── tutor/               # Split Voice (🎙️ + Live Voice Orb) + Wake-Word + 5-Tool PYQ Agent
│   │   ├── exam-guide/          # Official Eligibility, Interactive Checklists & Form Guide Agent
│   │   ├── study-plan/          # Telemetry-aware Conversational AI Mentor + 7-Day Schedule
│   │   ├── exam/                # Silent TCS iON Bilingual CBT Simulator + Practice Canvas
│   │   ├── library/             # 4-Mode PYQ Bank (Chapters, Full, Sectional, Custom)
│   │   ├── revision/            # Auto-logged Mistakes, Saved Bookmarks & Bilingual Solutions
│   │   ├── analytics/           # Pacing Quadrant + Live Voice Performance Coach
│   │   └── ai-evals/            # Live Sarvam HD Telemetry & 13-Language Math-to-Speech Bench
│   ├── updates/                 # Auto-Published .gov.in Sentinel, 13-Language Copilot & Roll Checker
│   └── api/ai/
│       ├── tutor/               # Bounded 5-tool PYQ agent endpoint
│       ├── exam-guide/          # Strictly-scoped citizen exam eligibility & form workflow API
│       ├── study-plan/chat/     # Multi-slot stateful AI Study Mentor turn engine
│       ├── vernacular/          # 120-item LRU translation/adaptation API (PYQs, Solutions, Notices)
│       ├── voice-turn/          # Low-latency <55w spoken turn API (Tutor, Exam Guide, Mentor, Coach)
│       ├── speech/stt/ & tts/   # Sarvam Saaras v4 + Bulbul v3 + 3-tier neural/local cascade
│       └── evals/               # Live PostgreSQL telemetry & INR unit-cost observatory
├── components/
│   ├── ai/LiveVoiceOrbOverlay.tsx # Full-Screen Reactive Live Voice Call Orb (barge-in + 6s standby)
│   ├── ai/TwoWayVoiceSheet.tsx  # Contextual Practice / Analytics / Notice Voice Sheet
│   ├── exam/UnifiedSolutionView.tsx # 13-language solution adapter + HD voice reader
│   └── VernacularNoticeCopilot.tsx  # 13-language Govt Circular explainer + Live Voice Q&A
└── lib/ai/
    ├── modelGateway.ts          # Vendor-agnostic LLM text/JSON gateway & math sanitizer
    ├── indicLanguages.ts        # 13-language registry (Bhojpuri live; scalable to Awadhi & Urdu)
    ├── mathToSpeech.ts          # Localized KaTeX -> 13-language spoken math preprocessor
    ├── useVoiceDictation.ts     # Silent speech-to-textarea dictation hook (Sarvam STT + fallback)
    ├── useTwoWayVoice.ts        # Web Audio VAD + echo-cancelled acoustic barge-in engine
    ├── useWakeWordStandby.ts    # ₹0 on-device multilingual wake-word standby hook
    ├── useBilingualPaper.ts     # On-demand bilingual paper state + next-question prefetcher
    ├── examKnowledgeBase.ts     # Verified official eligibility, age, fee & checklist dossiers
    ├── liveExamPulse.ts         # ₹0 1-hour cached live exam RSS + .gov.in notice grounder
    ├── pyqSearch.ts             # 13-language syllabus synonym map + 262K PYQ retrieval
    └── tutorAgent.ts            # Fast-router, parallel tools & self-correction loop
```
