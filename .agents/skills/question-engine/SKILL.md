---
name: question-engine
description: >-
  Official Government Exam Ingestion, Database Schema, and KaTeX Mathematical Typesetting Specialist.
  Ingests official shifts, audits Supabase 500 MB disk quota, verifies LaTeX/KaTeX formulas,
  and manages NCERT rationalized syllabi for PrepPlatform.
---

# Question Engine Skill — PrepPlatform

Use this skill whenever you need to ingest official exam shifts, inspect question datasets, validate KaTeX equations, or manage database schemas.

## Core Engineering Directives

1. **Supabase 500 MB Quota Sentinel:**
   - Always check database size before and after running batch ingestions.
   - Database quota is strictly 500 MB. Maintain at least 50 MB safety margin.
   - Never run destructive SQL (`DROP TABLE`, `TRUNCATE`, bulk deletions without indexed `WHERE`).

2. **Official Exam Taxonomy (52 Supported Exams):**
   - Railways: RRB NTPC Graduate, Undergrad, RRB ALP, RRB Group D.
   - SSC: SSC CGL, CHSL, MTS, GD Constable, CPO.
   - Medical: NEET UG, AIIMS Nursing.
   - Engineering: JEE Main, JEE Advanced.
   - Boards: CBSE Class 10 & 12 (Science, Commerce).
   - Banking: IBPS PO, Clerk, SBI PO, Clerk.
   - Defence & Civil: NDA, CDS, UPSC CSE.

3. **Question Schema & Integrity Checklist:**
   Every question row must provide:
   - `examPhaseId`: Foreign key to target exam phase.
   - `year`: Official exam year (e.g. 2026, 2025, 2024).
   - `shift`: Exact official shift name (e.g. "Shift 1", "Shift 2", "Set 57/2/1").
   - `subject` & `chapterId`: Rationalized NCERT/Official curriculum mapping.
   - `questionText`: Clean question body with inline images (`[IMAGE_1]`) and KaTeX math.
   - `options`: JSON array containing exactly 4 strings for MCQs.
   - `correctOption`: Integer index (0, 1, 2, or 3).
   - `explanation`: Clear step-by-step derivation or official answer key rubric.

4. **KaTeX Mathematical Typesetting:**
   - Formulas must be enclosed in standard LaTeX syntax (`$...$` for inline, `$$...$$` for block).
   - Render exclusively via `<MathText text={...} />`.
   - Never allow double backslash escaping bugs (`\\\\frac` vs `\\frac`).

## Verification Command

Audit database health, table row counts, and KaTeX syntax:
```bash
./node_modules/.bin/tsx scripts/agent_question_audit.ts
```
