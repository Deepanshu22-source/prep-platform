# PrepPlatform — Deep-Dive System Architecture (`v1.4.0`)

PrepPlatform is a **Voice- & Vision-First Vernacular AI Exam Copilot, Citizen-Workflow Agent & 360° Closed-Loop Personal Teacher/Mentor Operating System** built with **Next.js 16 (App Router)**, **React 19**, **TypeScript**, **PostgreSQL (Supabase)**, and **Prisma ORM** — grounded in **`2,62,559` official Indian Previous Year Questions (PYQs) across `39` competitive and board examinations**.

> **Hack Uttar Pradesh 2026 Component Boundary (`Pre-24 Nov` vs `🆕 Post-24 Nov`):** Per written confirmation from the Organizing Team (CTO, RIWA Creatives), our pre-24-Nov foundation covers the base Next.js/Prisma/Supabase assessment schema (`2,62,559` PYQs, CBT simulator `/exam`, `/library`, base `/revision`, base SQL analytics, and `.gov.in` notice poller). Every AI, vernacular, and closed-loop learning module below was **🆕 built after 24 Nov 2026 (`Dec 1–8, 2026`)**: **15-language Bharat & UP Heartland vernacular NLP** (`Hindi`, `Hinglish`, `Bhojpuri`, `Awadhi`, `Urdu` + 10 regional languages), **Multimodal Rough-Sheet Error Forensics** (`src/lib/ai/roughSheetForensics.ts`), **Hands-Free 15-Language Oral Viva Examiner** (`src/components/ai/OralExaminerOverlay.tsx`, `src/app/api/ai/oral-examiner/route.ts`), split 2-way voice (`🎙️` Dictation + `((•))` Live Voice Call Orb), mastery-aware PYQ tutor (`/tutor`), citizen exam guide (`/exam-guide`), `1 → 3 → 7` day Leitner spaced-repetition & learning intelligence (`src/lib/learningEngine.ts`), stateful study mentor (`/study-plan`, `/results`, `/dashboard`), and repeatable `48/48` benchmark observatory (`/ai-evals`) under `src/lib/ai/*`, `src/lib/learningEngine.ts`, `src/app/api/ai/*`, `src/components/ai/*`, and `__tests__/run_ai_benchmark.ts`.

---

## 1. Core Architectural Design Principles (Why We Built It This Way)

| Engineering Problem | Naive Chatbot Approach (Fails in Production) | PrepPlatform Architecture (Production-Verified) |
| :--- | :--- | :--- |
| **1. Hallucinated Exam Answers** | Generic LLM guesses math steps or invents fake cutoffs/dates (fatal in `-0.25` / `-0.50` negative-marking exams). | **Retrieve-Before-Generate:** Deterministic `0ms` 15-language syllabus mapper + chapter-scoped PostgreSQL query fetches real shift-verified PYQs and official answer keys *before* model generation. |
| **2. Database Storage Explosion (`500 MB` Cap)** | Pre-translating `2,62,559` PYQs × `14` Indian languages = `36.7 lakh` rows (`>3 GB` DB bloat). | **Zero-DB-Bloat Bilingual Engine:** Translates on-demand with a `120`-item server RAM LRU cache + `180`-item browser `localStorage` cache (`0 bytes` added to PostgreSQL; DB stays at `~417 MB / 500 MB`). |
| **3. Broken LaTeX & Flipped RTL Equations** | LLM JSON outputs break `\frac` / `\text{cm}^2` backslashes, alter option numbers, or mirror math inside RTL Urdu. | **3-Layer Math & Bidi Shield:** Character-level `parseLatexSafeJson`, `normalizeNakedLatexOutsideMath`, verbatim locking of pure numeric options, and `dir="auto"` RTL Urdu prose paired with `direction: ltr; unicode-bidi: isolate` on `.katex`. |
| **4. Robotic / Silent Math Audio & Dialect Loss** | Standard TTS reads `$x^2$` or `$3:4$` as raw symbols, flattens Bhojpuri/Awadhi into Hindi, or fails on Perso-Arabic Urdu script. | **15-Language `mathToSpeech` + Smart Provider Routing:** Converts LaTeX into spoken words (`3 अनुपात 4`, `3 نسبت 4`), routes Devanagari/Indic (incl. Bhojpuri & Awadhi) to **Sarvam `Bulbul v3`**, routes Perso-Arabic **Urdu (`ur-IN`)** to **Gemini 24kHz Neural WAV**, and falls back to `₹0` Web Speech. |
| **5. Expensive LLM Calls for Basic Diagnostics** | Burning paid LLM tokens after every wrong MCQ just to tell a student they rushed. | **₹0 Deterministic Learning & Leitner Engine:** Classifies mistakes (`Guessed`, `Time Pressure`, `Silly Mistake`, `Concept Gap`) in `0ms`, updates Bayesian `Topic Mastery %`, schedules `1 → 3 → 7` day spaced reviews (`pp_spaced_review_v1`), and renders a `0ms` Post-Test Mentor Verdict on `/results`. |
| **6. Offline Rough-Sheet Blind Spot** | 90% of students solve Math/Physics on paper; single-pass vision OCR hallucinates steps or falsely blames downstream carry-forward lines. | **Root-Cause Rough-Sheet Forensics (`0`-Byte DB Image Bloat):** Client-side `1600px` JPEG compression + `512`-token independent math verification isolates `CORRECT` vs `ERROR_HERE` (exact first broken line) vs `CASCADED` follow-through arithmetic, matches real PYQs, and stores `0` bytes of base64 images in PostgreSQL. |
| **7. Screen Fatigue & Commute Dead Time** | Text-heavy apps require typing English/math on small screens; generic voice chat forces students to invent prompts. | **Examiner-Speaks-First Oral Viva (`/api/ai/oral-examiner`):** Selects diagram-free voice-playable PYQs from `Due Mistakes` & `Weak Chapters`, speaks questions aloud in 15 languages, grades spoken conceptual or option answers deterministically against official keys, and advances Leitner boxes hands-free. |

---

## 2. Full End-to-End System Topology

```mermaid
flowchart TB
    subgraph Client["Client Layer — Mobile-First (360px PWA) & Desktop Workspace"]
        Wake["₹0 Wake-Word Standby<br/>(useWakeWordStandby.ts)"]
        VoiceUX["Voice & Vision Controls<br/>📸 Rough-Sheet Camera/Paste Normalizer<br/>🎙️ Oral Viva Overlay (OralExaminerOverlay.tsx)<br/>((•)) Live Voice Orb (LiveVoiceOrbOverlay.tsx)"]
        Bilingual["15-Language Bilingual Paper Hook<br/>(useBilingualPaper.ts • 180-Item Local Cache • Next-Q Prefetch)"]
        LearnEngine["₹0 Learning & 1-3-7d Leitner Engine<br/>(learningEngine.ts • Bayesian Mastery % • pp_spaced_review_v1)"]
        Pages["Student Surfaces<br/>/dashboard • /tutor • /study-plan • /results • /revision • /exam-guide • /ai-evals"]
    end

    subgraph Server["Serverless API Layer — Next.js 16 App Router (Vercel Mumbai bom1 • 64 Routes)"]
        LangDetect["Unicode-Safe 15-Language & Dialect Detector<br/>(indicLanguages.ts • Devanagari / Perso-Arabic / Roman Intent)"]
        Quota["Dual Rolling-24h Quota & Auth Guard<br/>(usageGuard.ts • General AI vs Isolated 300/day PYQ_TRANSLATE)"]
        Gateway["Vendor-Agnostic Model Gateway + LaTeX JSON Parser<br/>(modelGateway.ts • parseLatexSafeJson)"]
        VisionAPI["Rough-Sheet Vision Forensics<br/>(roughSheetForensics.ts • 512-Token Independent Math Audit)"]
        OralAPI["Hands-Free 5-PYQ Oral Viva API<br/>(POST /api/ai/oral-examiner • Official-Key Spoken Grader)"]
        RAG["Mastery-Aware PYQ Tutor & Stateful Mentor Mutator<br/>(pyqSearch.ts • tutorAgent.ts • studyPlannerEngine.ts)"]
        VernacularAPI["On-Demand Vernacular API<br/>(POST /api/ai/vernacular • 120-Item Server RAM LRU)"]
        SpeechAPI["Speech Cascade + Math-to-Speech<br/>(POST /api/ai/speech/stt & /tts • mathToSpeech.ts • 60-Item Audio LRU)"]
        ExamGuideAPI["Citizen Exam Guide & Scope Guardrail<br/>(POST /api/ai/exam-guide • examKnowledgeBase.ts • liveExamPulse.ts)"]
    end

    subgraph Data["Data Layer — Supabase PostgreSQL (22 RLS Tables • ~417 MB / 500 MB)"]
        PYQTable["Question + ExamPhase + Subject + Chapter<br/>(2,62,559 Verified PYQs • 39 Exams)"]
        GenOnce["Generate-Once Solution & Hint Cache<br/>(Question.aiExplanation JSON)"]
        UserTelemetry["Attempt • QuestionStat • Bookmark • StudyPlan<br/>(Student Pacing & Weak-Chapter History)"]
        GovtNotices["ExamUpdate<br/>(Auto-Published .gov.in Circulars & Cutoffs)"]
        TelemetryLogs["AiUsageLog • AiConversation • AiMessage<br/>(Latency, Tokens, Grounding & INR Cost Audit)"]
    end

    subgraph External["AI & Speech Provider Cascade"]
        Sarvam["Tier 1 Indic Speech<br/>Sarvam AI Saaras v4 STT + Bulbul v3 TTS"]
        Gemini["Tier 2 Grounded Reasoning & Urdu ur-IN 24kHz WAV TTS<br/>Google Gemini Flash / Flash-Lite / Preview-TTS"]
        BrowserSpeech["Tier 3 Offline / Saver Fallback<br/>On-Device Browser Web Speech API (₹0)"]
    end

    Wake --> VoiceUX --> Pages
    Bilingual --> Pages
    LearnEngine --> Pages
    Pages --> SpeechAPI & RAG & VisionAPI & OralAPI & VernacularAPI & ExamGuideAPI
    SpeechAPI --> Sarvam
    SpeechAPI -.->|"Urdu ur-IN or Fallback"| Gemini
    SpeechAPI -.->|"₹0 Saver"| BrowserSpeech
    RAG & VisionAPI & OralAPI & VernacularAPI & ExamGuideAPI --> Quota --> LangDetect --> Gateway --> Gemini
    RAG & VisionAPI & OralAPI --> PYQTable & UserTelemetry & TelemetryLogs
    VernacularAPI --> GenOnce & TelemetryLogs
    ExamGuideAPI --> GovtNotices & TelemetryLogs
```

---

## 3. Step-by-Step Pipeline Walkthroughs

### Pipeline A: 15-Language Grounded PYQ Retrieval (`src/lib/ai/pyqSearch.ts` & `tutorAgent.ts`)

Instead of storing `2.62 lakh` dense vector embeddings (which would add `>1.2 GB` to PostgreSQL and exceed the `500 MB` quota), PrepPlatform uses **deterministic Indic/Urdu syllabus mapping + multi-token chapter pruning + indexed SQL retrieval**:

```mermaid
sequenceDiagram
    actor Student
    participant UI as "/tutor Workspace"
    participant Detect as "indicLanguages.ts"
    participant Search as "pyqSearch.ts"
    participant DB as "Supabase PostgreSQL (262k PYQs)"
    participant LLM as "modelGateway.ts"

    Student->>UI: Asks doubt in Hindi / Bhojpuri / Awadhi / Urdu / Tamil...
    UI->>Detect: Auto-detect script & dialect (Unicode-safe boundaries)
    UI->>Search: POST /api/ai/tutor (query, targetExam, language)
    Search->>Search: 0ms 15-language synonym expansion (e.g. فیصد / प्रतिशत -> percentage)
    Search->>Search: Score exam chapters & prune weak 1-token cousin chapters
    Search->>DB: Indexed query WHERE chapterId IN (...) AND NOT pseudo-question
    DB-->>Search: Top shift-verified PYQs + Official Answer Key (A/B/C/D)
    Search->>LLM: Grounded prompt (Verified PYQs + Official Key + Dialect Rule)
    LLM-->>UI: Step-by-step explanation + 30s exam shortcut + verified citation
```

**Key Engineering Details:**
- **Cousin-Chapter Collision Prevention (`maxChapterHits` pruning):** Separated single-word spatial terms (`distance` / `दूरी` / `தூரம்` / `فاصلہ`) from multi-token speed/train terms (`speed, time, train, boat`) and separated `mixture/alligation` from `ratio/proportion`. When a chapter matches multiple topic tokens (`hits >= 4`, e.g., *Time, Speed & Distance*), weak 1-token Reasoning chapters (*Direction and Distance*, `hits = 2`) are pruned automatically.
- **Strict Answer-Key Locking:** When explaining a specific PYQ (`questionId`), `normalizeOfficialKey` resolves the exact official answer letter and option value so the tutor never contradicts the official key.

---

### Pipeline B: Zero-Storage 15-Language Bilingual Papers & LaTeX/RTL Shield (`useBilingualPaper.ts` & `/api/ai/vernacular`)

```mermaid
flowchart LR
    Q["English PYQ + 4 Options"] --> CheckLocal{"In Browser Cache?<br/>(pp_bilingual_q_cache_v3)"}
    CheckLocal -->|"Hit (0ms, ₹0)"| Render["Render Bilingual Card"]
    CheckLocal -->|"Miss"| CheckRAM{"In Server 120-Item<br/>RAM LRU Cache?"}
    CheckRAM -->|"Hit (~15ms, ₹0)"| SaveLocal["Save to 180-Item Local Cache"] --> Render
    CheckRAM -->|"Miss"| Quota["Isolated PYQ_TRANSLATE Quota<br/>(300/day Guest • 800/day Auth)"]
    Quota --> Translate["Gemini Flash-Lite JSON Translation<br/>(Dialect Rules for Bhojpuri / Awadhi / Urdu)"]
    Translate --> Shield["3-Layer Math & Numeric Shield<br/>1. parseLatexSafeJson (backslash repair)<br/>2. Verbatim lock on numeric/formula options<br/>3. normalizeNakedLatexOutsideMath"]
    Shield --> SaveLocal
    Render --> Bidi["MathText.tsx (dir='auto')<br/>+ .katex (direction: ltr; unicode-bidi: isolate)"]
```

**Why It Never Breaks Math or Runs Out of Quota Mid-Paper:**
1. **Isolated Translation Quota (`usageGuard.ts`):** Early testing showed students translating an entire 25-question paper hit the general `30/day` AI chat cap around Question 15. We isolated `PYQ_TRANSLATE` into its own lightweight `checkVernacularQuestionQuota` (`300/day` guest, `800/day` signed-in) and made AI hints strictly on-demand on `💡 Hint` click.
2. **No Placeholder Hallucinations:** Instead of masking numbers with synthetic tokens (which small models occasionally hallucinate), we pass clean source text, repair raw LaTeX backslashes inside JSON strings via character-by-character `parseLatexSafeJson`, copy pure numeric/unit/formula options (`90%`, `₹18.85`, `$180\text{ cm}^2$`) **100% verbatim**, and auto-wrap any leaked `\text{...}` or `\frac{...}` outside `$...$` via `normalizeNakedLatexOutsideMath`.
3. **Background Next-Question Prefetch:** While the student reads Question `N`, `useBilingualPaper.ts` silently prefetches Question `N + 1` in the background so tapping **Next →** feels instant.
4. **RTL Urdu + LTR KaTeX Isolation:** Prose blocks carry `dir="auto"` so Perso-Arabic Urdu aligns right-to-left naturally, while `.katex` and `.katex-display` enforce `direction: ltr; unicode-bidi: isolate` in `src/app/globals.css` so mathematical expressions never reverse.

---

### Pipeline C: 3-Tier Vernacular Speech & Spoken-Math Engine (`mathToSpeech.ts`, `/api/ai/speech/*`)

```mermaid
flowchart LR
    Raw["Markdown + KaTeX Reply<br/>e.g. '$\\frac{x^2}{5} = 20\\%$'"] --> M2S["mathToSpeech.ts<br/>15-Language Vocab Preprocessor<br/>Awadhi: 'x के वर्ग बटा 5 बराबर 20 प्रतिशत'<br/>Urdu: 'x کا مربع بٹا 5 برابر 20 فیصد'"]
    M2S --> AudioLRU{"60-Item Server<br/>Audio LRU?"}
    AudioLRU -->|"Hit (₹0)"| Play["Client Audio Playback<br/>(speechClient.ts)"]
    AudioLRU -->|"Miss"| ScriptCheck{"Language / Script?"}
    ScriptCheck -->|"Devanagari & Scheduled Indic<br/>(HI, Bhojpuri, Awadhi, MR, BN, TA, TE, GU, KN, ML, OD, PA, EN)"| Tier1["Tier 1: Sarvam AI Bulbul v3<br/>(~1.7s Native Prosody)"]
    ScriptCheck -->|"Perso-Arabic Urdu (ur-IN)<br/>or Sarvam Timeout"| Tier2["Tier 2: Gemini 2.5 Flash Neural TTS<br/>(24kHz Mono PCM WAV)"]
    Tier1 -.->|"Auto-Fallback"| Tier2
    Tier2 -.->|"Saver / Offline"| Tier3["Tier 3: Browser SpeechSynthesis<br/>(₹0 Local Saver)"]
    Tier1 & Tier2 & Tier3 --> Play
```

**Split 2-Button Voice UX (Matching ChatGPT / Gemini Live):**
- **`🎙️` Dictation Button (`useVoiceDictation.ts`):** Transcribes spoken Hindi, Bhojpuri, Awadhi, Urdu, Hinglish, or regional speech directly into the input box via **Sarvam `Saaras v4`** (falling back to Gemini Multimodal Audio JSON with dialect preservation) so the student can review/edit before sending.
- **`((•))` Live Voice Call Orb (`LiveVoiceOrbOverlay.tsx` + `/api/ai/voice-turn`):** Full-screen hands-free phone-call experience with `1.35s` silence VAD auto-send, `<55-word` conversational teacher replies, echo-cancelled acoustic **barge-in** (speaking interrupts AI playback immediately), and `6s` idle auto-sleep so open tabs burn `0` credits.
- **`Wake ON` (`useWakeWordStandby.ts`):** `₹0` on-device browser wake-word listener responding to *"Hello Teacher"*, *"Hey Tutor"*, *"Namaste Guruji"*, and *"Pranam Sir"*.

---

### Pipeline D: Closed-Loop Learning Engine & Citizen Exam Guide (`learningEngine.ts` & `/exam-guide`)

1. **Deterministic Mistake Auto-Diagnosis (`src/lib/learningEngine.ts`):**
   - Evaluates every wrong answer on the client in `0ms` (`₹0` API cost) using elapsed seconds + question difficulty:
     - `< 6s` → **`Guessed / Rushed Tap`**
     - `> 90s` → **`Time Pressure / Calculation Bottleneck`**
     - Normal pace on Easy/Medium → **`Silly / Calculation Slip`**
     - Deep miss on Medium/Hard → **`Core Concept Gap`**
2. **Laplace-Smoothed Bayesian `Topic Mastery %`:**
   - Computes stabilized chapter mastery `(correct + 1) / (attempted + 3)` blended with recent streak momentum in `pp_topic_mastery_v1` (so 1 lucky guess never jumps straight to `100%`, and 1 slip never drops to `0%`), then selects a **3-Question `Easy → Medium` Recovery Drill** from the same chapter.
3. **Citizen Exam Guide & Adversarial Scope Guardrail (`/api/ai/exam-guide`):**
   - Combines verified official dossiers (`examKnowledgeBase.ts`), `1-hour` cached live news RSS (`liveExamPulse.ts`), and auto-published `.gov.in` circulars (`ExamUpdate`) to answer eligibility, age-relaxation, fee-refund, and document-upload queries in 15 languages.
   - **Deterministic Scope Abstention:** If a user sends an academic math/science problem (e.g., *"Solve $x^2 - 5x + 6 = 0$"*) to Exam Guide, `detectAcademicSubjectDoubt` abstains at `0` LLM tokens and provides a 1-tap localized handoff to `/tutor`.

---

### Pipeline E: Multimodal Rough-Sheet Error Forensics (`roughSheetForensics.ts` & `RoughSheetForensicsWidget`)

```mermaid
sequenceDiagram
    actor Student
    participant UI as "/tutor Canvas Compressor"
    participant Agent as "tutorAgent.ts (Path 0)"
    participant Vision as "roughSheetForensics.ts"
    participant DB as "Supabase PostgreSQL (262k PYQs)"

    Student->>UI: Snaps/uploads notebook photo or pastes screenshot (6-12 MB)
    UI->>UI: Offscreen HTML5 Canvas -> max 1600px JPEG (~180 KB, <60ms)
    UI->>Agent: POST /api/ai/tutor (imageDataUrl, language, optional questionId)
    opt Pinned PYQ Active
        Agent->>DB: Lock Official Verified Answer Key for questionId
    end
    Agent->>Vision: Multimodal Gemini Flash (thinkingBudget: 512) + parseLatexSafeJson
    Vision->>Vision: 1. Solve independently 2. Ignore scratched-out ink 3. Isolate root-cause step
    Vision-->>Agent: Structured JSON (CORRECT -> ERROR_HERE -> CASCADED + English pyqSearchQuery)
    Agent->>DB: searchRelevantPyqs(pyqSearchQuery) + store compact JSON widget (0 bytes raw image in DB!)
    Agent-->>UI: Interactive Forensic Card (Wrote vs Fix KaTeX + 15-Lang Voice + 2-PYQ Drill + 20m Plan Fix)
```

**Zero-Mistake Engineering Safeguards:**
- **Root-Cause vs Cascaded Follow-Through:** Marks only the *first* broken algebraic/arithmetic step as `ERROR_HERE` and tags downstream lines carrying that value forward as `CASCADED`, eliminating confusing multi-step false accusations.
- **Alternative-Method Tolerance & Honest Readability Gate:** Accepts valid unitary/ratio/base-100 shortcuts as `CORRECT`, handles printed book questions (`PRINTED_QUESTION_ONLY`), and refuses to hallucinate on blurry/non-study photos (`UNREADABLE_OR_INVALID`).
- **Zero Database Image Bloat:** Base64 image strings are never persisted in `AiMessage` rows — only the ~1.5 KB structured forensic JSON widget is saved, protecting the `500 MB` PostgreSQL quota.

---

### Pipeline F: Hands-Free 15-Language Oral Viva Examiner & `1–3–7d` Closed-Loop Mentor OS

```mermaid
flowchart LR
    Dash["/dashboard (Readiness % + Morning Brief)"] --> Plan["/study-plan (4 Atomic DB Mutations)"]
    Plan --> Practice["/exam • /tutor (📸 Rough Sheet & Mastery-Aware Depth)"]
    Practice --> Results["/results (0ms Mentor Verdict + 1-Tap INJECT_REMEDIAL)"]
    Results -->|"Idempotent Attempt Sync"| Leitner["learningEngine.ts (pp_spaced_review_v1: Box 1d -> 3d -> 7d -> Mastered)"]
    Leitner --> Revision["/revision (🔔 Due Today Queue + 🎙️ Oral Viva)"]
    Revision --> Viva["POST /api/ai/oral-examiner + OralExaminerOverlay.tsx<br/>Examiner Speaks First -> VAD Listen -> Official-Key Grade -> Auto-Advance Box"]
    Viva -->|"submitExamAttempt + Leitner Sync"| Dash
```

**Key Capabilities:**
1. **Voice-Suitable PYQ Deck Filter (`/api/ai/oral-examiner`):** Automatically excludes diagram-dependent (`[IMAGE_`) and long comprehension passages, assembling a punchy 5-PYQ spoken deck prioritized by **`Due Today` Spaced Mistakes → Weakest Tracked Chapters → High-Yield Exam PYQs**, batch-adapted into the student's chosen language.
2. **Deterministic + Semantic Spoken Grading:** Recognizes explicit spoken options across scripts (`"Option B"`, `"विकल्प सी"`, `"बी"`, `"آپشن الف"`), spoken conceptual/numeric answers (e.g. saying `"12"` or `"Article 32"` without naming A/B/C/D), and spoken control commands (`"Repeat"`, `"Hint"`, `"Pass"`) — strictly anchored to PostgreSQL's `normalizeOfficialKey`.
3. **4 Atomic PostgreSQL Schedule Mutations (`studyPlannerEngine.ts`):** `PATCH /api/ai/study-plan` executes `REBALANCE_BACKLOG`, `CRUNCH_TODAY`, `INJECT_REMEDIAL` (triggered in 1 tap from `/results`, `/study-plan`, or a `RoughSheetForensicsWidget`), and `CONVERT_HARD_TO_LEARN` with `0` extra database tables.

---

## 4. Storage Budget, Quotas, Security & INR Unit Economics

| Metric / Guardrail | Implementation | Production Value |
| :--- | :--- | :--- |
| **PostgreSQL Footprint** | Zero-storage bilingual translations + generate-once `Question.aiExplanation` JSON cache + scoped chapter indexes | **`~417 MB / 500 MB`** (`22` RLS-protected tables) |
| **General AI Quota (`usageGuard.ts`)** | Rolling 24-hour per-actor token/call ledger in `AiUsageLog` (`userId` or signed guest UUID) | **`30/day`** Guest • **`120/day`** Signed-In |
| **Bilingual Paper Quota** | Isolated `checkVernacularQuestionQuota` (`PYQ_TRANSLATE`) + `180`-item local cache + `120`-item server RAM LRU | **`300/day`** Guest • **`800/day`** Signed-In (`₹0` on cache hit) |
| **Average Unit Cost per AI Turn** | Blended Flash-Lite / Flash + LRU caching + ₹0 client handoffs (tracked live on `/ai-evals`) | **`~₹0.05 / turn`** (Text/RAG) • **`~₹0.07`** (Voice STT) |
| **Admin & Cron Security** | Fail-closed `requireAdminSession()` (`ADMIN_EMAILS` allowlist) + `CRON_SECRET` bearer verification on `/api/cron/sentinel` | Unauthorized requests fail closed (`401` / `403`) |

---

## 5. Repeatable `48/48 (100%)` AI Evaluation Benchmark (`__tests__/run_ai_benchmark.ts`)

Every accuracy claim on `/ai-evals` is backed by a repeatable script (`npx tsx --env-file=.env __tests__/run_ai_benchmark.ts`) writing auditable pass/fail evidence to `src/lib/ai/aiBenchmarkReport.json` (`v1.1-hackup2026-15lang`):

| Suite | Cases | Pass Rate | What Is Verified End-to-End |
| :--- | :---: | :---: | :--- |
| **1. Cross-Lingual PYQ Retrieval** | `17` | **`17/17 (100%)`** | `0ms` SQL + Indic/Urdu synonym retrieval across **12 languages** (`EN, HI, Hinglish, Bhojpuri, Awadhi, Urdu, MR, BN, TA, TE, GU, PA`) against `2,62,559` PYQs |
| **2. Official Answer-Key & LaTeX Integrity** | `12` | **`12/12 (100%)`** | Grounded step-by-step PYQ solving (`EN, HI, Bhojpuri, Awadhi, Urdu`) aligned with official keys + zero-leak `$...$` LaTeX & numeric preservation |
| **3. Govt Exam Agent & Scope Abstention** | `12` | **`12/12 (100%)`** | Verified eligibility/age/fee extraction (`SSC, RRB, UPSC, NEET, JEE, IBPS, UP Police`) + deterministic abstention on math/science doubts (incl. Awadhi & Urdu) |
| **4. 15-Language Math-to-Speech** | `7` | **`7/7 (100%)`** | Zero-symbol localized verbalization of fractions, powers, roots, ratios & `₹` currency (`HI, Bhojpuri, Awadhi, Urdu, MR, TA, EN`) |
| **Total Verified Benchmark** | **`48`** | **`48/48 (100%)`** | Live auditable case-by-case table exposed at [`/ai-evals`](https://prep-platform-gray.vercel.app/ai-evals) |

---

## 6. Repository Directory Map

```text
prep-platform/
├── .github/workflows/ci.yml           # Automated Prisma generate & TypeScript CI gate
├── __tests__/
│   └── run_ai_benchmark.ts            # Repeatable 48-case AI accuracy & latency benchmark
├── docs/
│   └── ARCHITECTURE.md                # Deep-dive system architecture, sequence flows & economics
├── prisma/
│   └── schema.prisma                  # 22-table RLS-protected PostgreSQL schema (262,559 PYQs)
└── src/
    ├── actions/                       # Server Actions (Exam, Library, AutoExplanation, Analytics, Vault)
    ├── app/
    │   ├── (student)/
    │   │   ├── dashboard/             # AI Copilot + Readiness % + Morning Mentor Strip + 1-tap Viva & Voice Brief
    │   │   ├── tutor/                 # 📸 Rough-Sheet Snap + 🎙️ Oral Viva + Mastery-Aware Depth + 15-Lang Live Voice Orb
    │   │   ├── exam-guide/            # Official Eligibility, Document Checklists & 1-tap Vernacular Agent
    │   │   ├── study-plan/            # Stateful Personal Mentor Console + 4 Atomic PostgreSQL Schedule Mutations
    │   │   ├── results/               # 0ms Post-Test Mentor Verdict + 1-tap INJECT_REMEDIAL + Idempotent Leitner Sync
    │   │   ├── exam/ & practice/      # Bilingual CBT & Practice Workspace + Mistake Diagnosis + Recovery Drill
    │   │   ├── revision/              # 1-3-7d Leitner Due Today Queue + 🎙️ Oral Viva + 15-Language Flashcards
    │   │   ├── analytics/             # Pacing Quadrant + Live Voice Score Coach
    │   │   └── ai-evals/              # 48/48 Benchmark Audit Table + 15-Language TTS Test Bench + INR Cost
    │   ├── updates/                   # Auto-published .gov.in circulars + 15-language Citizen Notice Copilot
    │   └── api/ai/                    # tutor, oral-examiner, exam-guide, study-plan (+chat), vernacular, voice-turn, speech/*, evals
    ├── components/
    │   ├── MathText.tsx               # Markdown + KaTeX renderer with naked-LaTeX repair & dir="auto" RTL support
    │   ├── dashboard/                 # AiCopilotLoopCard (Readiness %, Morning Rebalance, 1-tap Viva & Brief)
    │   ├── ai/                        # OralExaminerOverlay, LiveVoiceOrbOverlay, TwoWayVoiceSheet, AgentWidgets (incl. RoughSheetForensicsWidget)
    │   └── exam/                      # ApplePracticeWorkspace, UnifiedSolutionView
    └── lib/
        ├── learningEngine.ts          # ₹0 Mistake Diagnosis, Bayesian Mastery %, & 1-3-7d Leitner Spaced-Repetition Engine
        ├── questionSanitizer.ts       # OCR/barcode cleaner + normalizeNakedLatexOutsideMath
        └── ai/
            ├── indicLanguages.ts      # 15-language registry, dialect prompts & Unicode-safe script/intent detector
            ├── roughSheetForensics.ts # Multimodal handwritten step auditor (CORRECT / ERROR_HERE / CASCADED + 512-token verify)
            ├── studyPlannerEngine.ts  # 7-day generator + 4 atomic PostgreSQL schedule mutations
            ├── mathToSpeech.ts        # 15-language KaTeX-to-spoken-words preprocessor (incl. Awadhi & Urdu)
            ├── modelGateway.ts        # Vendor-agnostic model router + character-level parseLatexSafeJson
            ├── pyqSearch.ts           # 15-language syllabus synonym map + multi-token chapter-pruned SQL RAG
            ├── tutorAgent.ts          # Bounded PYQ agent with Rough-Sheet Path 0, adaptive learnerProfile & self-correction
            ├── useBilingualPaper.ts   # 180-item local cache (pp_bilingual_q_cache_v3) + next-question prefetch
            ├── useVoiceDictation.ts   # Silent speech-to-textarea dictation hook
            ├── useTwoWayVoice.ts      # VAD silence detection + echo-cancelled barge-in hook
            ├── useWakeWordStandby.ts  # ₹0 on-device multilingual wake-word listener
            ├── examKnowledgeBase.ts   # Verified official exam eligibility, fee & document dossiers
            ├── liveExamPulse.ts       # 1-hour cached live exam RSS feed grounder
            ├── usageGuard.ts          # Rolling 24h AI & isolated PYQ_TRANSLATE quota enforcement
            └── aiBenchmarkReport.json # Verified 48/48 benchmark execution artifact served on /ai-evals
```
