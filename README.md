# PrepPlatform — Vernacular Agentic Exam & Citizen-Workflow Copilot for Bharat

[![Live Production](https://img.shields.io/badge/Live_App-prep--platform--gray.vercel.app-10B981?style=for-the-badge)](https://prep-platform-gray.vercel.app)
[![CI Status](https://img.shields.io/github/actions/workflow/status/Deepanshu22-source/prep-platform/ci.yml?branch=main&style=for-the-badge&label=CI_Typecheck)](https://github.com/Deepanshu22-source/prep-platform/actions/workflows/ci.yml)
[![Live AI Evals](https://img.shields.io/badge/Live_Telemetry-%2Fai--evals-0EA5E9?style=for-the-badge)](https://prep-platform-gray.vercel.app/ai-evals)
[![Verified PYQs](https://img.shields.io/badge/Official_PYQs-2%2C62%2C559-F59E0B?style=for-the-badge)](https://prep-platform-gray.vercel.app/library)
[![Languages](https://img.shields.io/badge/Vernacular_Voice-13_Bharat_Languages-8B5CF6?style=for-the-badge)](https://prep-platform-gray.vercel.app/tutor)

**PrepPlatform** is an open-access, mobile-first (`360px` PWA + unified desktop workspace) **Agentic AI Education & Citizen-Workflow Platform** built for India's 6+ crore competitive and board exam aspirants across **SSC, Railways (RRB), Banking (IBPS/SBI), UPSC/NDA, JEE Main, NEET UG, and CBSE/ICSE**.

Unlike generic English-first chatbots that hallucinate answers in negative-marking exams, PrepPlatform combines **auto-detecting vernacular speech-to-speech tutoring**, a **bounded 5-tool self-correcting agent** grounded in **2,62,559 verified official Previous Year Questions (PYQs)**, and **proactive government exam workflow automation**—at `₹0` cost to students.

---

## Quick Judge & Reviewer Links (No Login Required)

| Surface | Live URL | What to Inspect |
| :--- | :--- | :--- |
| **Unified Dashboard** | [prep-platform-gray.vercel.app/dashboard](https://prep-platform-gray.vercel.app/dashboard) | Daily target focus card, 1-tap `Listen Brief` vernacular voice coach, instant exam switcher (39 populated exams) |
| **Voice & PYQ Agent (`/tutor`)** | [prep-platform-gray.vercel.app/tutor](https://prep-platform-gray.vercel.app/tutor) | Tap `🎙️` & speak in any of **13 Bharat languages & dialects** (live word preview, auto-detects language, auto-submits on speech pause, & speaks back in Neural HD); bilingual PYQ quizzes |
| **Live AI Evals (`/ai-evals`)** | [prep-platform-gray.vercel.app/ai-evals](https://prep-platform-gray.vercel.app/ai-evals) | Real-time PostgreSQL KPIs (`2,62,559` PYQs, grounding %, avg latency ms, `₹` unit cost/turn) + 13-language Neural Math-to-Speech test bench |
| **Govt Exam Pulse (`/updates`)** | [prep-platform-gray.vercel.app/updates](https://prep-platform-gray.vercel.app/updates) | Live official admit cards, exam dates, answer keys, **13-Language Citizen Notice Copilot + Audio Briefing**, & roll-number PDF checker |
| **Adaptive Planner (`/study-plan`)** | [prep-platform-gray.vercel.app/study-plan](https://prep-platform-gray.vercel.app/study-plan) | 1-by-1 conversational mentor + `Official Exam Countdown Mode` (`?replan=1&workflow=1`) with auto-completing daily blocks |
| **Pacing & Score Analytics** | [prep-platform-gray.vercel.app/analytics](https://prep-platform-gray.vercel.app/analytics) | Deterministic SQL Pacing Quadrant (`Rushed <=10s` vs `Overtime Traps`) + cached AI Performance Analyst |

---

## System Architecture

```mermaid
flowchart TB
    subgraph Client["Unified Client PWA (360px Mobile & Centered Desktop)"]
        VAD["Web Audio VAD (1.35s Silence Auto-Stop + Live Equalizer)"]
        TutorUI["/tutor Voice & Generative UI Workspace"]
        DashBrief["/dashboard 1-Tap Vernacular Voice Brief"]
        EvalsUI["/ai-evals Real-Time Judge Observatory"]
    end

    subgraph Server["Next.js 16 App Router API Layer (Mumbai bom1)"]
        LangDetect["2-Layer Auto Language & Intent Detector (13 Bharat Languages)"]
        STT["POST /api/ai/speech/stt"]
        Agent["POST /api/ai/tutor (Bounded 5-Tool Agent)"]
        VernacularAPI["POST /api/ai/vernacular (Solutions • PYQ Quiz • Citizen Notices)"]
        M2S["mathToSpeech.ts (KaTeX -> Indic Spoken Summary <=460 chars)"]
        TTS["POST /api/ai/speech/tts + 60-Item RAM LRU Cache"]
    end

    subgraph AI["Speech & Model Providers (Hybrid Zero-Downtime)"]
        Sarvam["Sarvam AI (Saaras v4 Auto-STT + Bulbul Neural Indic TTS)"]
        Gemini["Gemini 3.5 Flash-Lite (Planner) + 3.8 Flash (Educator)"]
        LocalFallback["Browser Web Speech / Multimodal Fallback (₹0)"]
    end

    subgraph DB["Supabase PostgreSQL (22 RLS-Protected Tables)"]
        PYQs["2,62,559 Official PYQs + Verified Answer Keys"]
        Telemetry["Student Attempts, Pacing & Revision Bookmarks"]
        Circulars["ExamUpdate (Live Govt Admit Cards & Schedules)"]
        Audit["AiUsageLog + AiMessage Feedback"]
    end

    VAD --> TutorUI -->|"Audio Blob"| STT
    STT --> Sarvam
    STT -.->|"Auto-Fallback"| Gemini
    STT --> LangDetect --> Agent
    Agent --> Gemini
    Agent --> PYQs & Telemetry & Circulars & Audit
    TutorUI & DashBrief -->|"Pipelined Sentences"| TTS
    TTS --> M2S --> Sarvam
    TTS -.->|"No Key / Saver Mode"| LocalFallback
    EvalsUI --> Audit & PYQs & Circulars
```

---

## Core Capabilities

### 1. Platform-Wide Vernacular Speech-to-Speech (`13 Bharat Languages & Regional Dialects`)
Supports `English`, `हिंदी`, `Hinglish`, `भोजपुरी (Purvanchal)`, `मराठी`, `বাংলা`, `தமிழ்`, `తెలుగు`, `ગુજરાતી`, `ಕನ್ನಡ`, `മലയാളം`, `ଓଡ଼ିଆ`, and `ਪੰਜਾਬੀ`:
- **3-Tier Neural Audio TTS Cascade:** `Sarvam Bulbul` → `Gemini 2.5 Flash Native Neural Audio (24kHz WAV)` → `Web Speech` so every regional script speaks with warm neural prosody out of the box.
- **Zero-Click Voice Turn-Taking + Live Preview:** Web Audio `AnalyserNode` Voice Activity Detection (VAD) streams live spoken words while listening and **automatically submits after ~1.35s of silence**—no manual Stop or Enter key needed.
- **Platform-Wide Vernacular Reach:** Beyond `/tutor`, students get **1-tap 13-language solution explainers + audio** across Practice, Results, and Revision (`UnifiedSolutionView`), **bilingual `EN ⇄ Vernacular` PYQ quiz cards** (`AgentWidgets`), and a **13-Language Citizen Notice Copilot** on `/updates/[id]`.
- **Localized Math-to-Speech (`src/lib/ai/mathToSpeech.ts`):** Deterministically converts LaTeX (`\frac{a}{b}`, `x^2`, `\sqrt{x}`, `\%`, `\rightarrow`) into natural spoken Indic phrasing across all 13 languages with parallel first-sentence TTS pipelining.

### 2. Bounded 5-Tool Agentic Core with Glass-Box Trace (`src/lib/ai/tutorAgent.ts`)
Stage 1 (`gemini-3.5-flash-lite`) plans 1–3 parallel tool calls, Stage 2 executes with **autonomous self-correction** if narrow filters return `0` matches, and Stage 3 (`gemini-3.8-flash`) synthesizes strictly against verified official answer keys:
1. `search_pyq_archive` — Cross-lingual PYQ retrieval enhanced with a 0ms **Indic Topic Synonym Map** (`चक्रवृद्धि ब्याज`, `शेकडेवारी`, `শতকরা`, `சதவீதம்`, `labh hani` → canonical syllabus chapters).
2. `inspect_student_telemetry` — Deterministic SQL aggregation enforcing a `>= 3` question minimum-sample rule for weak chapters, rushed guesses (`<= 10s`), and overtime traps.
3. `launch_inline_pyq_quiz` — Renders playable official MCQ cards directly inside chat (`InlinePyqQuizWidget`) that sync attempt telemetry back to PostgreSQL.
4. `save_to_revision_vault` — Bookmarks tricky PYQs directly into the student's Revision Hub (`/revision?tab=saved`) with smart mistake tags.
5. `check_official_exam_workflow` — Queries live government circulars (`ExamUpdate`) and renders an actionable `WorkflowBriefWidget` with verified portal links and 1-tap **Countdown Study-Plan Recalibration**.

### 3. Lean Bharat Unit Economics & Security Guardrails
- **`~₹0.03 – ₹0.12` Average Cost per Student Turn:** Achieved via tiered `flash-lite` / `flash` routing, `₹0` client-side intent handoffs, `₹0` preloaded PYQ doubt contexts (`?questionId=`), a 460-character TTS summary cap, and an in-memory **50-entry RAM LRU audio cache** (`₹0` on replays).
- **Zero Audio Persistence & Public-Repo Security:** Voice clips are processed ephemerally in memory (`0` audio bytes written to Supabase, preserving `< 500 MB` database footprint); Row-Level Security (RLS) protects all 22 tables; all API keys remain strictly server-side.

---

## Tech Stack

- **Frontend & PWA:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, KaTeX, Framer Motion, Web Audio API
- **AI & Vernacular Speech:** Sarvam AI (`Saaras v4` STT + `Bulbul` Neural TTS), Google Gemini (`@google/genai`), Browser Web Speech Fallback
- **Database & Auth:** Supabase PostgreSQL, Prisma ORM, Supabase Auth + Isolated Guest UUID Continuity (`x-guest-uid`)
- **Deployment:** Vercel (`bom1` Mumbai Region)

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
   Fill in your credentials in `.env`:
   - `DATABASE_URL` & `DIRECT_URL` — Supabase PostgreSQL connection strings
   - `NEXT_PUBLIC_SUPABASE_URL` & `NEXT_PUBLIC_SUPABASE_ANON_KEY` — Supabase project keys
   - `GEMINI_API_KEY` — Google Gemini API key (powers bounded 5-tool agent & fallback STT)
   - `SARVAM_API_KEY` — *(Optional for local dev; recommended for HD Indian neural voices)* Claim free credits at [dashboard.sarvam.ai](https://dashboard.sarvam.ai). Without it, the app automatically falls back to browser Web Speech + Gemini STT with zero errors.

3. **Generate Prisma client & start dev server**
   ```bash
   npx prisma generate
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000).

4. **Typecheck & production build**
   ```bash
   npx next typegen && npx tsc --noEmit
   npm run build
   ```

---

## Key Repository Paths

```text
src/
├── app/
│   ├── (student)/
│   │   ├── dashboard/        # Unified Cupertino Focus Card + Daily Voice Brief
│   │   ├── tutor/            # Auto-detect 7-language Voice & PYQ Agent workspace
│   │   ├── study-plan/       # 1-by-1 Mentor + Official Exam Countdown Mode
│   │   ├── library/          # 4-Mode PYQ Bank (Chapters, Full, Sectional, Custom)
│   │   ├── revision/         # Auto-logged Mistakes, Saved Bookmarks & Flashcards
│   │   ├── analytics/        # Pacing Quadrant & Cached AI Performance Analyst
│   │   └── ai-evals/         # Live Judge Telemetry & 7-Language Math-to-Speech Bench
│   ├── updates/              # Government Exam Sentinel & Roll-Number PDF Checker
│   └── api/ai/
│       ├── tutor/            # Bounded 5-tool agent endpoint
│       ├── speech/stt/       # Sarvam Saaras v4 auto-detect STT + Gemini fallback
│       ├── speech/tts/       # Sarvam Bulbul TTS + RAM LRU cache + local fallback
│       └── evals/            # 60s-cached live PostgreSQL telemetry & INR cost API
└── lib/ai/
    ├── indicLanguages.ts     # 7-language registry & 2-layer auto language detector
    ├── mathToSpeech.ts       # Localized KaTeX/Markdown -> Indic speech preprocessor
    ├── speechClient.ts       # Parallel first-sentence pipelined TTS audio player
    ├── pyqSearch.ts          # Indic topic synonym map + indexed 262K PYQ retrieval
    └── tutorAgent.ts         # 2-stage planner, parallel tools & self-correction loop
```
