# PrepPlatform — System Architecture

PrepPlatform is a **Voice-First Vernacular AI Exam Copilot & Assessment Operating System** built with Next.js 16 (App Router), TypeScript, PostgreSQL (Supabase), and Prisma ORM — grounded in **262,559 official Indian PYQs across 39 competitive & board examinations**.

---

## 1. End-to-End Architecture Diagram

```mermaid
flowchart TB
    subgraph Client["Mobile & Desktop Web / PWA (Next.js 16 + React 19)"]
        VoiceUI["Hands-Free Voice UI<br/>(Web Audio VAD • Auto Silence Send)"]
        TutorUI["Vernacular AI Tutor & Solutions<br/>(13 Bharat Languages + KaTeX)"]
        CBT["TCS iON CBT Simulator &<br/>Apple Focus Practice Canvas"]
        PlannerUI["7-Day Study Mentor &<br/>Cutoff Analytics"]
    end

    subgraph API["Next.js Serverless & Edge Layer (Vercel bom1)"]
        FastRouter["Deterministic Intent Router<br/>(tutorAgent.ts • 0ms Fast-Path)"]
        IndicNLP["Indic NLP & Math-to-Speech<br/>(indicLanguages.ts • mathToSpeech.ts)"]
        SpeechAPI["Hybrid Speech Engine<br/>(/api/ai/speech/stt & /tts + LRU Cache)"]
        PlannerEngine["Zero-LLM Study Scheduler<br/>(conversationalMentorFlow + studyPlannerEngine)"]
        AnalyticsEngine["Official Cutoff & Pacing Engine<br/>(deepAnalyticsEngine + examBenchmarks)"]
        QuotaGuard["Rolling 24h Usage & Auth Guard<br/>(usageGuard.ts + middleware.ts)"]
    end

    subgraph Data["Knowledge Graph & Persistence (PostgreSQL)"]
        PYQ["262,559 Official PYQs<br/>(39 Exams • Subject • Chapter • Shift)"]
        SolCache["Generate-Once Solution & Hint Cache<br/>(Question.aiExplanation JSON)"]
        Telemetry["Attempt, Question Telemetry,<br/>Bookmarks & StudyPlan Tasks"]
        Sentinel["Live Govt Exam Updates<br/>(ExamUpdate • Cutoffs • Roll Check)"]
    end

    subgraph Providers["Model-Agnostic AI & Speech Providers"]
        Gemini["Gemini Flash / Flash-Lite<br/>(Grounded PYQ Synthesis)"]
        Sarvam["Sarvam Saaras STT / Bulbul TTS<br/>(+ ₹0 Browser Web Speech Fallback)"]
    end

    VoiceUI --> SpeechAPI
    TutorUI --> FastRouter
    CBT --> AnalyticsEngine
    PlannerUI --> PlannerEngine

    FastRouter --> IndicNLP
    FastRouter --> QuotaGuard
    FastRouter --> PYQ
    FastRouter --> Gemini
    SpeechAPI --> IndicNLP
    SpeechAPI --> Sarvam

    PlannerEngine --> Telemetry
    PlannerEngine --> PYQ
    AnalyticsEngine --> Telemetry
    CBT --> SolCache
```

---

## 2. Core Engineering Subsystems

1. **Structured Syllabus + Indic-Lexical RAG (`src/lib/ai/pyqSearch.ts`, `src/lib/ai/tutorAgent.ts`):**
   - Maps Devanagari, Bengali, Tamil, Marathi, Bhojpuri, and Hinglish academic terms (*लाभ-हानि → Profit & Loss*, *त्रिकोणमिति → Trigonometry*) directly to canonical syllabus chapters at `0ms`, retrieving verified PYQs and official answer keys without vector-embedding overhead or cross-exam hallucination.
2. **Hands-Free Regional Speech-to-Speech (`src/lib/ai/speechClient.ts`, `src/lib/ai/mathToSpeech.ts`):**
   - Web Audio RMS Voice Activity Detection (~1.35s silence auto-submit), 2-layer spoken language & explicit switch-intent detection, LaTeX-safe first-sentence TTS pipelining, localized math verbalization (`\frac{3}{4}` → *"तीन बटा चार"*), and automatic ₹0 on-device OS speech fallback.
3. **Generate-Once, Serve-Forever Economics (`src/actions/autoExplanation.ts`, `src/lib/ai/studyPlannerEngine.ts`):**
   - First-time AI solutions and hints are permanently cached in `Question.aiExplanation` so subsequent students receive instant `0ms` derivations at `₹0` API cost.
   - The 7-step diagnostic mentor interview and 7-day block scheduler run deterministically in TypeScript + SQL (`0` LLM calls required).
4. **Dual Exam Workspaces (`src/app/(student)/exam/page.tsx`, `src/components/exam/ApplePracticeWorkspace.tsx`):**
   - **Full Shift Simulation:** Authentic TCS iON / NTA CBT palette, section tabs, official negative marking (`+4/-1`, `+2/-0.5`, `+2.5/-0.83`), and `00:00` countdown auto-submission.
   - **Daily Chapter Practice:** Distraction-free progressive disclosure, board subjective step-rubric self-evaluation, and session-scoped DB sync.

---

## 3. Repository Layout

```text
prep-platform/
├── .github/workflows/ci.yml   # Automated Prisma & TypeScript CI gate
├── docs/                      # System Architecture, Design System, Safety & Roadmap
├── prisma/schema.prisma       # 22-table PostgreSQL schema
├── public/                    # PWA manifest, service worker & static assets
├── __tests__/                 # Unit & grading engine test suites
└── src/
    ├── actions/               # Server Actions (Exam, Library, Analytics, Bookmarks, ErrorLog)
    ├── app/                   # Next.js 16 App Router (58 static & dynamic routes)
    ├── components/            # Centralized UI primitives, Exam Hall & AI Widgets
    ├── context/               # User, Guest UUID & Theme providers
    ├── lib/                   # AI Tutor Agent, Indic NLP, Speech, Study Planner & Benchmarks
    └── utils/                 # Supabase SSR clients & fail-closed Admin Auth
```
