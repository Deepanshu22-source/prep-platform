# PrepPlatform Authoritative Engineering & Exam Rules

This repository is **PrepPlatform**, a high-performance Next.js 16 (App Router) + PostgreSQL (Supabase) + Prisma ORM exam preparation portal serving 240,000+ authentic PYQs for CBSE Class 10/12 Boards, JEE, NEET, SSC, Banking, and Railways.

All agents operating in this workspace MUST follow these non-negotiable rules.

---

## 1. Exam Formatting & Question Taxonomy Rules

### A. CBSE Board Exams (Class 10 & 12)
1. **Section A (Q1–Q16) — 1 Mark Each (MCQ):**
   - **MUST** always be `type: QuestionType.MCQ`.
   - **Assertion-Reason Questions (typically Q13–Q16):**
     - Never classify Assertion-Reason as `SUBJECTIVE`.
     - Always assign the 4 standard CBSE options:
       - **(A):** Both Assertion (A) and Reason (R) are true and Reason (R) is the correct explanation of Assertion (A).
       - **(B):** Both Assertion (A) and Reason (R) are true, but Reason (R) is not the correct explanation of Assertion (A).
       - **(C):** Assertion (A) is true, but Reason (R) is false.
       - **(D):** Assertion (A) is false, but Reason (R) is true.
     - Correct answer must be a single letter (`A`, `B`, `C`, or `D`).

2. **Sections B, C, D, E (Q17–Q33) — Subjective Pen-and-Paper:**
   - **MUST** be `type: QuestionType.SUBJECTIVE`.
   - **Section B (Q17–Q21):** 2 Marks (Short Answer I)
   - **Section C (Q22–Q28):** 3 Marks (Short Answer II)
   - **Section D (Q29–Q30):** 4 Marks (Case-Based)
   - **Section E (Q31–Q33):** 5 Marks (Long Answer)
   - `correctAnswer` must contain a structured JSON string adhering to `BoardValuePointsData` (`totalMarks`, `questionType`, `valuePoints`, `topperModelAnswer`).

3. **Sequential Question Ordering:**
   - Always store `qNum` in `aiExplanation: { qNum, marks }`.
   - Every database query for full test papers must sort by `(q.aiExplanation as any)?.qNum` so questions flow sequentially from Q1 to Q33.

---

## 2. Diagram & Image Linking Rules

1. **Storage Path:**
   - Public diagrams must reside in `public/diagrams/cbse/` and be linked as `/diagrams/cbse/<filename>`.
2. **Inline Diagram Insertion (`[IMAGE_1]`):**
   - Whenever `imageUrls.length > 0`, insert the placeholder `\n\n[IMAGE_1]\n\n` inline immediately after the prompt sentence (e.g. *"The diagram below shows..."* or *"Study the diagram given below:"*).
   - Never leave diagrams orphaned at the bottom of the question text.
3. **Artifact / Margin Strip Filtering:**
   - Filter out narrow scanner margins (e.g., images with `width < 120px` or `aspectRatio > 4`). Only attach genuine biological diagrams.

---

## 3. Typography & OCR Cleanliness Rules

1. **Hyphenated Line Breaks:**
   - Reconnect words split across line breaks (`off-\nsprings` $\to$ `offsprings`, `geneti-\ncally` $\to$ `genetically`).
2. **Isolated Colons:**
   - Merge isolated colons on their own line (`\n: ` $\to$ `: `).
3. **Match / Two-Column Tables:**
   - Never allow fragmented multi-line options in MCQs. Clean and normalize options to single lines with em-dashes (` — `).
4. **Consecutive Newlines:**
   - Collapse 3+ consecutive newlines to standard double newlines (`\n\n`).

---

## 4. Database & Supabase Quota Safety Rules

1. **500 MB PostgreSQL Hard Cap:**
   - Always query `pg_size_pretty(pg_database_size(current_database()))` before and after bulk operations.
   - Never duplicate question records. Use deterministic IDs (e.g. `cbse_bio_{year}_{code}_q{qNum}`).
2. **Batch Operations:**
   - Insert and update records in batches of 150–250.
3. **Cache Invalidation:**
   - When updating question content, purge `unstable_cache` tags (`exam-questions-cache`) and clear Next.js runtime cache.

---

## 5. Phase 3: The 5-Step Master Workflow Protocol
Whenever building or improving any feature, strictly execute this 5-step cadence:

* **Step 1 — Brief:** The user gives the requirement (e.g., *"Redesign the Results & Error Analysis page"*).
* **Step 2 — Spec First:** The agent writes a 1-page spec defining the exact steps/cards and waits for user approval.
* **Step 3 — Clean Build:** The `ui-architect` builds using centralized `@/components/ui` primitives (`AppleCard`, `AppleButton`, `AppleBadge`).
* **Step 4 — Automated Gate:** The `sentinel-qa` executes the 26-route automated smoke test gate (`npm run agent:qa-gate`).
* **Step 5 — Git Commit:** Changes are committed with an atomic commit message (e.g., `feat(results): apply apple progressive analysis`).

> **Rule:** Every time the dev server is started or a session begins, the agent MUST present this protocol and ask the user for their **Step 1 Brief**.
