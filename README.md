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

*In accordance with Hack Uttar Pradesh 2026 originality guidelines and written confirmation from the Organizing Team (CTO, RIWA Creatives), this repository transparently separates our pre-existing exam-practice foundation from the AI & vernacular voice modules authored for the hackathon:*

| Category | Components Included |
| :--- | :--- |
| **Pre-Existing Platform Foundation** | Next.js App Router + Supabase PostgreSQL + Prisma schema (`Exam`, `Subject`, `Chapter`, `Question`, `Attempt`), 2,62,559-PYQ official question bank, CBT mock simulator (`/exam`), chapter library (`/library`), revision bookmarks (`/revision`), and base analytics charts (`/analytics`). |
| **New AI & Vernacular Modules (Hackathon Track: *AI for Bharat & Vernacular Tech*)** | • **13-Language Bharat Vernacular Engine** (`indicLanguages.ts`, `mathToSpeech.ts`, `vernacular/route.ts`) including authentic Purvanchal **Bhojpuri** (scalable to **Awadhi** & **Urdu**)<br>• **Split Voice UX (`🎙️` Silent Dictation + `((•))` Full-Screen Live Voice Orb)** (`useVoiceDictation.ts`, `LiveVoiceOrbOverlay.tsx`, `useWakeWordStandby.ts`, `voice-turn/route.ts`, `speech/stt` & `tts`) with Sarvam AI `Saaras v4` + `Bulbul v3` 3-tier cascade & acoustic barge-in<br>• **Grounded 5-Tool PYQ Voice Tutor (`/tutor`)** (`tutorAgent.ts`, `pyqSearch.ts`, `AgentWidgets.tsx`)<br>• **Citizen Exam & Form Guide (`/exam-guide`)** (`examKnowledgeBase.ts`, `liveExamPulse.ts`, `exam-guide/route.ts`) with ₹0 live RSS + auto-published `.gov.in` Sentinel circulars & interactive document checklists<br>• **Telemetry-Aware Conversational Study Mentor (`/study-plan`)** & **Live AI Evals Observatory (`/ai-evals`)** |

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
        VAD["2-Way Web Audio VAD (1.35s Auto-Send • Barge-In • 5s Idle Auto-Sleep)"]
        Workspaces["/tutor • /study-plan • /exam (Bilingual + Voice Doubt) • /analytics • /updates"]
        EvalsUI["/ai-evals Real-Time Judge Observatory"]
    end

    subgraph Server["Next.js 16 Serverless Layer (Vercel Mumbai bom1)"]
        LangDetect["2-Layer Auto Language & Dialect Detector (13 Bharat Languages)"]
        Gateway["Model-Agnostic Gateway (modelGateway.ts)"]
        Agent["Bounded 5-Tool PYQ Agent + Live Study Mentor + Voice Turn API"]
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

    Wake --> VAD --> Workspaces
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

### 1. Universal 2-Way Vernacular Voice & Wake-Word Standby (`13 Bharat Languages`)
Supports `English`, `हिंदी`, `Hinglish`, `भोजपुरी (Purvanchal)`, `मराठी`, `বাংলা`, `தமிழ்`, `తెలుగు`, `ગુજરાતી`, `ಕನ್ನಡ`, `മലയാളം`, `ଓଡ଼ିଆ`, and `ਪੰਜਾਬੀ`:
- **Live `Sarvam HD` 3-Tier Cascade:** `Sarvam Bulbul v3` (`~1.7s` native Indian prosody) → `Neural 24kHz WAV Audio` → `₹0 Web Speech`, paired with `Sarvam Saaras v4` auto-language STT.
- **Continuous 2-Way Turn-Taking + 5s Auto-Sleep Guardrail (`src/lib/ai/useTwoWayVoice.ts`):** Speak naturally, pause `1.35s` to auto-send, hear the spoken reply, and continue hands-free (`420ms` mic re-open + instant barge-in), automatically parking to `Idle` after `5s` of silence so idle tabs never waste credits.
- **Opt-In Multilingual Wake Word (`src/lib/ai/useWakeWordStandby.ts`):** Toggle `Wake ON` at `₹0` API standby cost and say *"Hello Teacher"*, *"Hey Tutor"*, *"Namaste Guruji"*, *"Pranam Sir"*, or *"Vanakkam Sir"*—either standalone or in one continuous breath with your doubt.
- **Devanagari Phonetic Dialect Bridging for Bhojpuri:** Preserves authentic Purvanchal Bhojpuri grammar and vocabulary (`बा`, `बानी`, `रउआ`, `देखीं`, `बुझाईं`) on STT/LLM and synthesizes naturally over `hi-IN` neural prosody.

### 2. TCS iON 13-Language Bilingual Exam Mode & Inline Voice Doubt
- **On-Demand Bilingual Papers (`src/lib/ai/useBilingualPaper.ts`):** Serves `2,62,559 × 13 = 34+ lakh` bilingual question variants at `0 MB` extra database storage using RAM LRU caching and silent next-question prefetching (`currentIndex + 1`).
- **Exam-Hall Discipline:** Chapter Practice includes `🔊` read-aloud, 13-language step-by-step solution adaptation (`UnifiedSolutionView`), and an inline **2-Way Voice Doubt Sheet** (`TwoWayVoiceSheet`), while Timed Full Mock CBT simulations stay strictly silent with only the TCS iON `🌐 View In` paper switcher.

### 3. Bounded 5-Tool PYQ Agent, Telemetry-Aware Study Mentor & Citizen Workflows
- **5-Tool PYQ Agent (`src/lib/ai/tutorAgent.ts`):** Cross-lingual `search_pyq_archive` (13-language syllabus synonym map), `inspect_student_telemetry`, `launch_inline_pyq_quiz` (bilingual MCQ cards), `save_to_revision_vault`, and `check_official_exam_workflow`.
- **Conversational AI Study Mentor (`/study-plan`):** Opens autonomously using real PostgreSQL attempt telemetry, extracts multiple prep constraints in a single natural message, and generates closed-loop 7-day schedules.
- **Citizen Notice Copilot (`/updates/[id]`):** Converts dense official government PDFs/circulars into structured regional `Eligibility`, `Dates`, and `Action Checklists` with 2-way voice Q&A.

---

## Open-Source Frameworks, Packages & Public API Citations

In compliance with hackathon rules, all third-party open-source packages, infrastructure, and public APIs used in PrepPlatform are cited below:

| Layer | Cited Packages / Services / Public APIs |
| :--- | :--- |
| **Web Framework & UI** | [Next.js 16](https://nextjs.org) (App Router), [React 19](https://react.dev), [TypeScript](https://www.typescriptlang.org), [Tailwind CSS v4](https://tailwindcss.com), [Framer Motion](https://www.framer.com/motion/), [Lucide Icons](https://lucide.dev), [KaTeX](https://katex.org) (mathematical typesetting) |
| **Database & Hosting** | [Prisma ORM](https://www.prisma.io), [Supabase PostgreSQL](https://supabase.com) (22 RLS-protected tables), [Vercel](https://vercel.com) (`bom1` Mumbai region), GitHub Actions CI |
| **Public AI & Speech APIs** | [Google Gemini API (`@google/genai`)](https://ai.google.dev) (reasoning, structured JSON, bilingual adaptation & neural audio fallback), [Sarvam AI API](https://www.sarvam.ai) (`Saaras v4` Indic STT & `Bulbul v3` Indic TTS), Browser Web Audio & Web Speech APIs |
| **Official Exam Data Sources** | Public `.gov.in` / `.nic.in` / conducting-body notice boards (`upsc.gov.in`, `ssc.gov.in`, `nta.ac.in`, `rrbcdg.gov.in`, `ibps.in`, `sbi.co.in`, `cbse.gov.in`) + Google News RSS (₹0 cached live exam pulse) |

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
│   │   ├── dashboard/           # Unified Focus Card + 13-Language Daily Voice Brief
│   │   ├── tutor/               # 2-Way Voice + Wake-Word + 5-Tool PYQ Agent workspace
│   │   ├── study-plan/          # Telemetry-aware Conversational AI Mentor + 7-Day Schedule
│   │   ├── exam/                # Silent TCS iON Bilingual CBT Simulator + Practice Canvas
│   │   ├── library/             # 4-Mode PYQ Bank (Chapters, Full, Sectional, Custom)
│   │   ├── revision/            # Auto-logged Mistakes, Saved Bookmarks & Bilingual Solutions
│   │   ├── analytics/           # Pacing Quadrant + 2-Way Voice Performance Coach
│   │   └── ai-evals/            # Live Sarvam HD Telemetry & 13-Language Math-to-Speech Bench
│   ├── updates/                 # Govt Exam Sentinel, 13-Language Citizen Copilot & Roll Checker
│   └── api/ai/
│       ├── tutor/               # Bounded 5-tool PYQ agent endpoint
│       ├── study-plan/chat/     # Multi-slot stateful AI Study Mentor turn engine
│       ├── vernacular/          # 120-item LRU translation/adaptation API (PYQs, Solutions, Notices)
│       ├── voice-turn/          # Low-latency 2-way voice coaching turn API
│       ├── speech/stt/ & tts/   # Sarvam Saaras v4 + Bulbul v3 + 3-tier neural/local cascade
│       └── evals/               # Live PostgreSQL telemetry & INR unit-cost observatory
├── components/
│   ├── ai/TwoWayVoiceSheet.tsx  # Reusable 2-Way Hands-Free Voice Agent modal/drawer
│   ├── exam/UnifiedSolutionView.tsx # 13-language solution adapter + HD voice reader
│   └── VernacularNoticeCopilot.tsx  # 13-language Govt Circular explainer + 2-Way Voice Q&A
└── lib/ai/
    ├── modelGateway.ts          # Vendor-agnostic LLM text/JSON gateway & math sanitizer
    ├── indicLanguages.ts        # 13-language registry, Bhojpuri rules & 2-layer detector
    ├── mathToSpeech.ts          # Localized KaTeX -> 13-language spoken math preprocessor
    ├── useTwoWayVoice.ts        # Web Audio VAD (1.35s auto-send, barge-in, 5s auto-sleep)
    ├── useWakeWordStandby.ts    # ₹0 on-device multilingual wake-word standby hook
    ├── useBilingualPaper.ts     # On-demand bilingual paper state + next-question prefetcher
    ├── pyqSearch.ts             # 13-language syllabus synonym map + 262K PYQ retrieval
    └── tutorAgent.ts            # Fast-router, parallel tools & self-correction loop
```
