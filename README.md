# Bharat Vaani (PrepPlatform) — Vernacular AI Voice, Vision & Adaptive Exam Copilot

[![Live Production](https://img.shields.io/badge/Live_App-prep--platform--gray.vercel.app-E56B2B?style=for-the-badge)](https://prep-platform-gray.vercel.app/dashboard)
[![Pitch Deck](https://img.shields.io/badge/Live_Pitch_Deck-prep--platform--gray.vercel.app%2Fpitch-132043?style=for-the-badge)](https://prep-platform-gray.vercel.app/pitch)
[![CI Status](https://img.shields.io/github/actions/workflow/status/Deepanshu22-source/prep-platform/ci.yml?branch=main&style=for-the-badge&label=CI_Typecheck)](https://github.com/Deepanshu22-source/prep-platform/actions/workflows/ci.yml)
[![AI Benchmark](https://img.shields.io/badge/AI_Benchmark-48%2F48_(100%25)-0EA5E9?style=for-the-badge)](https://prep-platform-gray.vercel.app/ai-evals)
[![Verified PYQs](https://img.shields.io/badge/Official_PYQs-2%2C62%2C559-F59E0B?style=for-the-badge)](https://prep-platform-gray.vercel.app/library)
[![Languages](https://img.shields.io/badge/Live_Voice-15_Bharat_Languages-10B981?style=for-the-badge)](https://prep-platform-gray.vercel.app/tutor)

> **Hack Uttar Pradesh 2026 Submission**  
> **Track:** AI for Bharat & Vernacular Tech  
> **Team Name:** Team Bharat Vaani (`Deepanshu Gupta` · `Tarun Kumar` · `Devyansh Arya`)  
> **Live Demo (No Login Required):** [https://prep-platform-gray.vercel.app/dashboard](https://prep-platform-gray.vercel.app/dashboard) *(Click **`▶ Start Tutorial`** on the dashboard for a 60-second 1-click guided walkthrough of every AI feature!)*  
> **Official 5-Slide Pitch Deck:** **[Live Web Presentation (`/pitch`)](https://prep-platform-gray.vercel.app/pitch)** · **[Direct PDF](https://prep-platform-gray.vercel.app/Team_Bharat_Vaani_Hack_Uttar_Pradesh_2026.pdf)** · **[Download PPTX](https://prep-platform-gray.vercel.app/Team_Bharat_Vaani_Hack_Uttar_Pradesh_2026.pptx)** · **[GitHub PDF Viewer](docs/Team_Bharat_Vaani_Hack_Uttar_Pradesh_2026.pdf)**

![Bharat Vaani Live Dashboard Preview](docs/bharat_vaani_dashboard_preview.png)

**Bharat Vaani (Live on PrepPlatform)** is an open-access, mobile-first (`360px` installable PWA + unified desktop workspace) **Vernacular AI Voice, Vision & Adaptive Exam Preparation Workspace** built for India's competitive and board exam aspirants across **SSC, Railways (RRB), Banking (IBPS/SBI), UP Police / UPPSC / UPSSSC, UPSC/NDA, JEE Main, NEET UG, and CBSE/ICSE** (`39` exams covered).

Unlike generic English-first chatbots that hallucinate answers in negative-marking exams, Bharat Vaani grounds every interaction in **2,62,559 verified official PYQs** and live government data:
- **1-on-1 Real-Time Vernacular Voice Tutor (`15` Bharat Languages):** Talk naturally back-and-forth (interrupt mid-sentence like a real teacher via **Gemini Live WebSocket**) or take a **5-Q Hands-Free Spoken Oral Viva** powered by **Sarvam AI (`Saaras v4` STT + `Bulbul v3` TTS)** and **Gemini 24 kHz Neural Audio** across **Hindi, Hinglish, Awadhi, Bhojpuri, Urdu (`اردو`)**, and 10 more regional Indian languages.
- **Multimodal Handwritten Rough-Sheet Mistake Analysis:** Snap a photo of handwritten notebook rough work to isolate the exact first broken algebra/arithmetic step (`CORRECT` → `ERROR_HERE` → `CASCADED`), match similar PYQ traps, and hear how to fix it in your own language (`0` bytes of database image bloat).
- **Mastery-Adaptive `1–10` Question Custom PYQ Quiz (Text or Voice):** Ask by text or voice for a single-chapter or mixed-chapter quiz up to 10 questions — automatically matched to the student's target exam and live mastery level (`Easy → Medium → Hard`) with **`1 → 3 → 7` day** Leitner spaced-repetition lock.
- **Live Grounded Exam & Citizen Guidance:** Real-time Google Search grounding + verified exam dossiers for latest form dates, admit-card dates, exam schedules, **current total seats/vacancies**, UP Police/UPPSC document checklists, and state-quota backup exams.
- **Rural Network & Offline Resilience:** 3-tier voice fallback + `IndexedDB` offline saved chapter packs (`src/lib/offlineStorage.ts`) keep PYQ practice working smoothly even on weak village networks.

> **Deep-Dive System Architecture & Data Flows:** See **[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)** for end-to-end Mermaid sequence diagrams, LaTeX/RTL bidi protection internals, Supabase `500 MB` zero-bloat caching math, INR unit economics (`~₹0.07` per AI turn), and technical Q&A notes.

---

## Hack Uttar Pradesh 2026 — Originality & Component Attribution

*In accordance with the **Hack Uttar Pradesh 2026** originality policy and written confirmation from **Abhinav Kumar Dixit (CTO, RIWA Creatives — Organizing Team, Hack Uttar Pradesh 2026)**, this documentation explicitly labels and separates our pre-existing assessment foundation from the AI, vernacular, and learning-intelligence modules built for the **AI for Bharat & Vernacular Tech** track:*

| Component Tier | Exact Scope & Repository Paths |
| :--- | :--- |
| **1. Pre-Existing Platform Foundation**<br>*(Built Before 24 Nov 2026 — Base Exam & Database Infrastructure)* | • **Core Web & Database Scaffolding:** Next.js App Router + Supabase PostgreSQL + Prisma schema (`prisma/schema.prisma`), authentication (`src/utils/supabase/`), and admin CMS (`src/app/admin/`)<br>• **Structured Indic Exam Corpus:** `2,62,559` verified official multi-shift PYQs across 39 Indian exams (`Exam`, `Subject`, `Chapter`, `Question`, `Attempt`)<br>• **Base Practice Surfaces:** Timed CBT simulator (`src/app/(student)/exam/`), chapter library (`src/app/(student)/library/`), base bookmark vault (`src/app/(student)/revision/`), base SQL pacing metrics (`src/actions/analytics.ts`), and `.gov.in` portal poller (`src/lib/sentinel/sentinel-engine.ts`) |
| **2. 🆕 NEW — Built & Upgraded for Hack UP 2026**<br>*(Track: **AI for Bharat & Vernacular Tech** — `src/lib/ai/*`, `src/lib/learningEngine.ts`, `src/app/api/ai/*`, `src/components/ai/*`)* | • **🆕 1-on-1 Real-Time Vernacular Voice Call & 15-Language UP Heartland NLP (`Hindi`, `Hinglish`, `Awadhi`, `Bhojpuri`, `Urdu` + 10 Regional Languages):** `src/lib/ai/useGeminiLiveVoice.ts`, `src/app/api/ai/live-token/route.ts`, `src/components/ai/LiveVoiceOrbOverlay.tsx`, `src/lib/ai/indicLanguages.ts`, `src/lib/ai/mathToSpeech.ts`, `src/lib/ai/useBilingualPaper.ts`, `src/app/api/ai/vernacular/route.ts`, RTL Urdu + LTR KaTeX math isolation (`src/components/MathText.tsx`, `src/app/globals.css`)<br>• **🆕 Multimodal Rough-Sheet Error Forensics (`0`-Byte DB Image Bloat):** `src/lib/ai/roughSheetForensics.ts`, `RoughSheetForensicsWidget` in `src/components/ai/AgentWidgets.tsx` (handwritten step transcription, root-cause `CORRECT` / `ERROR_HERE` / `CASCADED` isolation with `512`-token math reasoning verification, 262k PYQ trap matching, and 15-language spoken diagnosis)<br>• **🆕 Mastery-Adaptive `1–10` Question Single & Mixed-Chapter PYQ Quiz Engine (Text & Voice):** `generateCustomPracticeQuiz` in `src/lib/ai/tutorAgent.ts`, `CustomPracticeQuizWidget` in `src/components/ai/AgentWidgets.tsx`, `src/app/api/exam/quick-drill/route.ts` (builds instant interactive PYQ quizzes matched to student exam goal & live Bayesian mastery)<br>• **🆕 Hands-Free 5-Q Spoken Oral Viva Examiner & 3-Tier Speech Cascade:** `src/app/api/ai/oral-examiner/route.ts`, `src/components/ai/OralExaminerOverlay.tsx`, `src/lib/ai/useVoiceDictation.ts`, `src/lib/ai/useTwoWayVoice.ts`, `src/lib/ai/useWakeWordStandby.ts`, `src/app/api/ai/voice-turn/route.ts`, `src/app/api/ai/speech/stt/` & `tts/` (browser 16 kHz WAV encoder + Sarvam AI `Saaras v4` + `Bulbul v3` + Gemini `ur-IN` 24 kHz WAV + ₹0 Web Speech fallback)<br>• **🆕 Live Search-Grounded Exam & Citizen Guide (`/exam-guide`, `/updates/[id]`):** `src/lib/ai/examKnowledgeBase.ts`, `src/lib/ai/liveExamPulse.ts`, `src/app/api/ai/exam-guide/route.ts`, `src/app/(student)/exam-guide/`, `src/components/VernacularNoticeCopilot.tsx` (Google Search grounding for latest form/admit-card/exam dates, current vacancies/seats, UP Police/UPPSC checklists, and state-quota backup exams)<br>• **🆕 Closed-Loop `1 → 3 → 7` Day Spaced-Repetition, Stateful Study Mentor & 60s Interactive AI Tutorial:** `src/lib/learningEngine.ts`, `src/lib/ai/studyPlannerEngine.ts`, `src/app/(student)/study-plan/`, `src/components/ai/BharatVaaniAiTour.tsx`, `src/lib/offlineStorage.ts` (`IndexedDB` offline chapter packs), and repeatable **`48/48 (100%)`** AI benchmark (`__tests__/run_ai_benchmark.ts`, `/ai-evals`) |

---

## Quick Judge & Reviewer Guide (No Login Required)

> **Fastest 60-Second Evaluation:** Open **[prep-platform-gray.vercel.app/dashboard](https://prep-platform-gray.vercel.app/dashboard)** and click **`▶ Start Tutorial`** on the **`Interactive AI Feature Tutorial (60s)`** bar (or **`✨ AI Tutorial`** in the top-right header) to spotlight and test every AI capability in 1 click.

| Surface | Status | Live URL | What to Test |
| :--- | :--- | :--- | :--- |
| **Bharat Vaani Dashboard (`/dashboard`)** | `🆕 Upgraded` | [prep-platform-gray.vercel.app/dashboard](https://prep-platform-gray.vercel.app/dashboard) | Clean Bharat Vaani workspace, **`Interactive AI Feature Tutorial (60s)`**, `Continue Learning`, `Today's Plan`, & 5-Q Spoken Oral Viva |
| **Voice & Vision AI Tutor (`/tutor`)** | `🆕 NEW` | [prep-platform-gray.vercel.app/tutor](https://prep-platform-gray.vercel.app/tutor) | **1-on-1 Live Voice Call** (Gemini Live WebSocket with interruption), **📸 Sample Handwritten Rough-Sheet Mistake Check**, **Custom 1–10 Q Mixed-Chapter PYQ Quiz**, & 15-language pills (`हिंदी • अवधी • भोजपुरी • اردو`) |
| **Exam & Citizen Guide (`/exam-guide`)** | `🆕 NEW` | [prep-platform-gray.vercel.app/exam-guide](https://prep-platform-gray.vercel.app/exam-guide) | Live Google Search-grounded **Exam Dates, Admit Cards, Current Seats/Vacancies**, UP Police/UPPSC document checklists, & state-quota backup exams |
| **Adaptive Study Plan (`/study-plan`)** | `🆕 NEW` | [prep-platform-gray.vercel.app/study-plan](https://prep-platform-gray.vercel.app/study-plan) | Stateful 7-day mentor console with 4 atomic PostgreSQL schedule mutations (`REBALANCE_BACKLOG`, `CRUNCH_TODAY`, `INJECT_REMEDIAL`, `CONVERT_HARD_TO_LEARN`) + Live Voice |
| **15-Language PYQ Practice (`/library`)** | `🆕 Upgraded` | [prep-platform-gray.vercel.app/library](https://prep-platform-gray.vercel.app/library) | `2,62,559` official PYQs across `39` exams, live 15-language bilingual switcher, non-spoiler AI hints, 2-way Voice Doubt, & `IndexedDB` offline chapter packs |
| **Spaced Revision & Oral Viva (`/revision`)** | `🆕 Upgraded` | [prep-platform-gray.vercel.app/revision](https://prep-platform-gray.vercel.app/revision) | **`1 → 3 → 7` Day Leitner Spaced Memory Queue** (`🔔 Due Today` \| `🏆 Mastered`), hands-free **`🎙️ Oral Viva`** on due mistakes, & 15-language Flashcards |
| **Live AI Evals (`48/48`) (`/ai-evals`)** | `🆕 NEW` | [prep-platform-gray.vercel.app/ai-evals](https://prep-platform-gray.vercel.app/ai-evals) | Verified **`48/48 (100%)`** repeatable AI benchmark, live telemetry & `~₹0.07/turn` unit economics, + **15-Language Math-to-Speech Test Bench** |

---

## High-Level System Architecture

*(For detailed step-by-step sequence diagrams, LaTeX/RTL protection rules, caching math, and Q&A walkthroughs, open **[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)**.)*

```mermaid
flowchart TB
    subgraph Client["Unified Client PWA (Mobile, Desktop & IndexedDB Offline Packs)"]
        Tour["60s Interactive Guided AI Feature Tutorial (BharatVaaniAiTour)"]
        VoiceUX["1-on-1 Gemini Live WebSocket Voice + 📸 Rough-Sheet Vision + 🎙️ 5-Q Oral Viva"]
        Learning["15-Language Bilingual PYQs + Adaptive 1-10 Q Quiz + 1-3-7d Spaced Revision"]
        Workspaces["/dashboard • /tutor • /exam-guide • /study-plan • /library • /revision • /ai-evals"]
    end

    subgraph Server["Next.js 16 Serverless Layer (Vercel • TypeScript)"]
        LangDetect["15-Language & UP Dialect Engine (Hindi • Awadhi • Bhojpuri • RTL Urdu • Hinglish)"]
        Gateway["Model Gateway + LaTeX JSON Sanitizer + Live Google Search Grounding"]
        VisionForensics["Rough-Sheet Vision Forensics (512-Token Step-by-Step Math Audit)"]
        OralVivaAPI["POST /api/ai/oral-examiner & GET /api/exam/quick-drill (Warm RAM Pool)"]
        Agent["Mastery-Aware PYQ Tutor + 1-10 Q Quiz Builder + Exam Guide + Study Plan Mutator"]
        SpeechAPI["POST /api/ai/speech/stt (16 kHz WAV) & /tts + mathToSpeech.ts (Audio LRU)"]
    end

    subgraph Providers["Real-Time Voice, Grounding & 3-Tier Speech Cascade"]
        GeminiLive["Gemini Live WebSocket (1-on-1 Real-Time Barge-In Voice Call)"]
        Sarvam["Tier 1 Indic Speech: Sarvam AI (Saaras v4 STT + Bulbul v3 TTS)"]
        GeminiAPI["Tier 2 Reasoning, Search Grounding & Urdu ur-IN 24 kHz WAV: Google Gemini API"]
        LocalFallback["Tier 3 Offline/Saver: Browser Web Speech & IndexedDB Chapter Packs (₹0)"]
    end

    subgraph DB["Supabase PostgreSQL (Prisma • ~418 MB / 500 MB Quota)"]
        PYQs["2,62,559 Official PYQs + Verified Answer Keys (39 Exams)"]
        Telemetry["Attempts, Question Pacing, Revision Vault & 7-Day StudyPlan Tasks"]
        Circulars["ExamUpdate (Official Govt Notices & Recruitment Alerts)"]
        Audit["AiUsageLog + 48/48 Repeatable AI Benchmark Report"]
    end

    Tour --> Workspaces
    VoiceUX & Learning --> Workspaces
    VoiceUX <-->|"Low-Latency Bidirectional Audio"| GeminiLive
    Workspaces --> SpeechAPI & Agent & VisionForensics & OralVivaAPI
    SpeechAPI --> Sarvam
    SpeechAPI -.->|"Urdu ur-IN & Auto-Fallback"| GeminiAPI
    SpeechAPI -.->|"₹0 Saver / Weak Network"| LocalFallback
    Agent & VisionForensics & OralVivaAPI --> LangDetect --> Gateway --> GeminiAPI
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
| **Public AI & Speech APIs** | [Google Gemini API (`@google/genai`)](https://ai.google.dev) (Gemini Live WebSocket real-time voice, Google Search grounding, LaTeX-safe structured JSON, rough-sheet vision forensics & `ur-IN` 24 kHz neural WAV TTS), [Sarvam AI API](https://www.sarvam.ai) (`Saaras v4` Indic STT & `Bulbul v3` Indic TTS), W3C Browser Web Audio, IndexedDB & Web Speech APIs |
| **Hosting & Official Public Data** | [Vercel](https://vercel.com) (`bom1` Mumbai serverless deployment), GitHub Actions CI, official public government notice portals (`upsc.gov.in`, `ssc.gov.in`, `nta.ac.in`, `rrbcdg.gov.in`, `ibps.in`, `sbi.co.in`, `rbi.org.in`, `uppbpb.gov.in`, `uppsc.up.nic.in`, `cbse.gov.in`, `cisce.org`) + Google News RSS (`news.google.com/rss` cached live exam pulse) |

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
