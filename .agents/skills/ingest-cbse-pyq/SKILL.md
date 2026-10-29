---
name: ingest-cbse-pyq
description: >-
  Validates, sanitizes, attaches diagrams, and batch-ingests official CBSE Class 10/12 PYQ papers
  into the PrepPlatform PostgreSQL database. Follows strict Assertion-Reason MCQ conversion,
  inline diagram placement, and official CBSE marking scheme rubric generation.
---

# Ingest CBSE PYQ Skill

Use this skill whenever you need to ingest or re-ingest CBSE Board examination papers (Class 10 or 12).

## Automated Checklist Before Ingestion

1. **Verify Database Disk Headroom:**
   Ensure PostgreSQL size has at least 50 MB free headroom within the 500 MB quota:
   ```bash
   npx tsx -e '
   import { prisma } from "./src/lib/prisma";
   async function main() {
     const [res]: any = await prisma.$queryRawUnsafe("SELECT pg_size_pretty(pg_database_size(current_database())) as size;");
     console.log("Current DB Size:", res.size);
   }
   main();
   '
   ```

2. **Run the Ingestion Script:**
   The production-grade ingestor is located at:
   `scripts/reingest_cbse_perfect_format.ts`

   Execute via:
   ```bash
   ./node_modules/.bin/tsx scripts/reingest_cbse_perfect_format.ts
   ```

3. **Mandatory Post-Ingestion Verification:**
   Check three anchor questions in paper `57/2/1`:
   - **Question 2 (MCQ):** Verify options are single-line and clean.
   - **Question 13 (Assertion-Reason):** Verify `type === "MCQ"` with standard options (A, B, C, D).
   - **Question 17 (Subjective):** Verify diagram is placed inline with `[IMAGE_1]` and marks badge is `+2.0`.

4. **Verify Live Routes:**
   - `/exam?targetExam=CBSE%20Class%2012th%20Board%20(Science)&type=full&year=2026&shift=All%20India%20Region%20(Series%202)%20Set%202%20(57/2/1)`
   - `/exam/print?targetExam=CBSE%20Class%2012th%20Board%20(Science)&year=2026&shift=All%20India%20Region%20(Series%202)%20Set%202%20(57/2/1)&solutions=1`
