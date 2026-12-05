# PrepPlatform — System Architecture (`v1.2.0`)

PrepPlatform is a **Voice-First Vernacular AI Exam Copilot, Citizen-Workflow Agent & Assessment Operating System** built with Next.js 16 (App Router), React 19, TypeScript, PostgreSQL (Supabase), and Prisma ORM — grounded in **262,559 official Indian PYQs across 39 competitive & board examinations**.

> **Hack Uttar Pradesh 2026 Component Boundary:** Per written confirmation from the Organizing Team (CTO, RIWA Creatives), our pre-existing foundation covers the core Next.js/Prisma/Supabase assessment schema (`262,559` PYQs, CBT simulator `/exam`, `/library`, `/revision`, base SQL analytics, and `.gov.in` notice poller), while all AI, 13-language vernacular NLP, split voice (`🎙️` Dictation + `((•))` Live Voice Call Orb), grounded PYQ tutor (`/tutor`), citizen exam guide (`/exam-guide`), conversational study mentor (`/study-plan`), and live evals (`/ai-evals`) live modularly under `src/lib/ai/*`, `src/app/api/ai/*`, and `src/components/ai/*` (with plug-in dialect scalability to **Awadhi** and **Urdu** alongside live **Bhojpuri**, **Hindi**, and **Hinglish**).

---

## 1. End-to-End Architecture Diagram

```mermaid
flowchart TB
    subgraph Client["Mobile (360px PWA) & Desktop Workspace"]
        Wake["₹0 Wake-Word Standby<br/>(useWakeWordStandby.ts)"]
        TwoWay["Split Voice UX: 🎙️ Dictation + ((•)) Live Voice Orb<br/>(useVoiceDictation.ts • LiveVoiceOrbOverlay.tsx)"]
        Bilingual["TCS iON Bilingual Paper Hook<br/>(useBilingualPaper.ts + Next-Q Prefetch)"]
        Surfaces["Tutor • Exam Guide • Study Mentor<br/>Practice • Analytics • Citizen Notice Copilot"]
    end

    subgraph API["Next.js 16 Serverless Layer (Vercel Mumbai bom1)"]
        IndicNLP["13-Language Indic NLP & Math-to-Speech<br/>(indicLanguages.ts • mathToSpeech.ts • Awadhi/Urdu Scalable)"]
        Gateway["Vendor-Agnostic Model Gateway<br/>(modelGateway.ts)"]
        SpeechRoutes["3-Tier Speech Cascade<br/>(/api/ai/speech/stt & /tts + 60-Item LRU)"]
        AgentRoutes["Agent & Mentor Endpoints<br/>(/tutor • /exam-guide • /study-plan/chat • /voice-turn)"]
        VernacularRoute["On-Demand Vernacular Engine<br/>(/api/ai/vernacular + 120-Item LRU)"]
        QuotaGuard["Rolling 24h Quota & Fail-Closed Auth<br/>(usageGuard.ts • auth.ts)"]
    end

    subgraph Data["PostgreSQL Knowledge Graph (Supabase • <420 MB / 500 MB)"]
        PYQ["262,559 Official PYQs<br/>(39 Exams • Subject • Chapter • Shift)"]
        SolCache["Generate-Once Solution & Hint Cache<br/>(Question.aiExplanation JSON)"]
        Telemetry["Attempts, Question Pacing,<br/>Bookmarks & StudyPlan Tasks"]
        Sentinel["Live Govt Circulars<br/>(ExamUpdate • Cutoffs • Roll Check)"]
    end

    subgraph Providers["Model-Agnostic Speech & AI Providers"]
        Sarvam["Sarvam AI (Saaras v4 STT + Bulbul v3 TTS)"]
        Models["Tiered Fast / Standard Reasoning & Neural Audio Fallback"]
        WebSpeech["₹0 On-Device Browser Speech Fallback"]
    end

    Wake --> TwoWay --> Surfaces
    Bilingual --> Surfaces
    Surfaces --> SpeechRoutes & AgentRoutes & VernacularRoute
    SpeechRoutes --> IndicNLP --> Sarvam
    SpeechRoutes -.-> Models & WebSpeech
    AgentRoutes & VernacularRoute --> QuotaGuard --> Gateway --> Models
    AgentRoutes --> PYQ & Telemetry & Sentinel & SolCache
```

---

## 2. Core Engineering Subsystems

1. **Vendor-Agnostic Model Gateway (`src/lib/ai/modelGateway.ts`):**
   - Decouples all product features (`tutorAgent.ts`, `studyPlannerEngine.ts`, `pyqSearch.ts`, `vernacular/route.ts`, `voice-turn/route.ts`) from underlying model vendor SDKs with automatic multi-model fallback chains and inline LaTeX boundary sanitization.
2. **Universal 2-Way Vernacular Speech & Wake-Word Standby (`src/lib/ai/useTwoWayVoice.ts`, `src/lib/ai/useWakeWordStandby.ts`):**
   - **Sarvam HD Tier-1 Speech:** `Saaras v4` (`language_code: "unknown"` auto-detect) + `Bulbul v3` (`~1.7s` synthesis across 11 scheduled BCP-47 locales, plus Devanagari phonetic bridging for Purvanchal Bhojpuri), backed by neural 24kHz WAV and ₹0 browser fallbacks.
   - **Guardrailed 2-Way VAD:** Auto-submits after `1.35s` of silence, supports instant barge-in, and auto-sleeps after `5.0s` of inactivity so open tabs consume `0` API credits.
   - **₹0 Multilingual Wake Word:** Opt-in local `SpeechRecognition` standby matching *"Hello Teacher"*, *"Hey Tutor"*, *"Namaste Guruji"*, *"Pranam Sir"*, and native Indic greetings.
3. **Zero-Storage 13-Language Bilingual Exam Engine (`src/lib/ai/useBilingualPaper.ts`, `src/app/api/ai/vernacular/route.ts`):**
   - Renders `262,559` PYQs and solutions bilingually across 13 Bharat languages at `0 bytes` extra PostgreSQL footprint using a 120-entry server RAM LRU cache and background next-question prefetching, keeping Timed CBT Mocks strictly silent while providing inline 2-Way Voice Doubt in Chapter Practice.
4. **Structured Syllabus + 13-Language Lexical RAG (`src/lib/ai/pyqSearch.ts`, `src/lib/ai/tutorAgent.ts`):**
   - Maps regional exam vocabulary across Hindi, Bhojpuri, Marathi, Bengali, Tamil, Telugu, Gujarati, Kannada, Malayalam, Odia, Punjabi, and Hinglish directly to canonical syllabus chapters in `0ms`.
5. **Telemetry-Aware Conversational Study Mentor (`src/app/api/ai/study-plan/chat/route.ts`, `src/lib/ai/studyPlannerEngine.ts`):**
   - Opens autonomously with the student's real weak-chapter telemetry, extracts multiple constraints in natural speech/text, and builds closed-loop 7-day study schedules.
6. **Citizen Exam Guide & Official Circular Automation (`src/app/(student)/exam-guide/`, `src/lib/ai/examKnowledgeBase.ts`, `src/lib/ai/liveExamPulse.ts`, `src/components/VernacularNoticeCopilot.tsx`):**
   - Strictly-scoped citizen workflow agent combining verified national exam dossiers, ₹0 cached live RSS + auto-published `.gov.in` circulars (`ExamUpdate`), interactive document checklists, and 13-language voice Q&A.

---

## 3. Repository Layout

```text
prep-platform/
├── .github/workflows/ci.yml   # Automated Prisma & TypeScript CI gate
├── SECURITY.md                # Public vulnerability disclosure & security controls
├── docs/                      # Architecture, Design System, Production Safety & Roadmap
├── prisma/schema.prisma       # 22-table RLS-protected PostgreSQL schema
├── public/                    # PWA manifest, service worker & static assets
├── __tests__/                 # Grading & sanitization test suites
└── src/
    ├── actions/               # Server Actions (Exam, Library, Analytics, Bookmarks, ErrorLog)
    ├── app/                   # Next.js 16 App Router (61 static & dynamic routes)
    ├── components/            # UI primitives, Exam Hall, TwoWayVoiceSheet & Citizen Copilot
    ├── context/               # User, Guest UUID & Theme providers
    ├── lib/                   # Model Gateway, Indic NLP, 2-Way Voice, Bilingual Paper & Agent
    └── utils/                 # Supabase SSR clients & fail-closed Admin Auth
```
