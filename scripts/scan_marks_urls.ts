import { prisma } from "../src/lib/prisma";

async function main() {
  const cdnHost = "%cdn-question-pool.getmarks.app%";
  
  const stats: any[] = await prisma.$queryRaw`
    SELECT 
      COUNT(*) FILTER (WHERE text LIKE ${cdnHost})::int AS text_count,
      COUNT(*) FILTER (WHERE "optA" LIKE ${cdnHost})::int AS opta_count,
      COUNT(*) FILTER (WHERE "optB" LIKE ${cdnHost})::int AS optb_count,
      COUNT(*) FILTER (WHERE "optC" LIKE ${cdnHost})::int AS optc_count,
      COUNT(*) FILTER (WHERE "optD" LIKE ${cdnHost})::int AS optd_count,
      COUNT(*) FILTER (WHERE passage LIKE ${cdnHost})::int AS passage_count,
      COUNT(*) FILTER (WHERE array_to_string("imageUrls", ',') LIKE ${cdnHost})::int AS imageurls_count,
      COUNT(*) FILTER (
        WHERE text LIKE ${cdnHost}
           OR "optA" LIKE ${cdnHost}
           OR "optB" LIKE ${cdnHost}
           OR "optC" LIKE ${cdnHost}
           OR "optD" LIKE ${cdnHost}
           OR passage LIKE ${cdnHost}
           OR array_to_string("imageUrls", ',') LIKE ${cdnHost}
      )::int AS total_affected_questions
    FROM "Question"
  `;

  console.log("Marks CDN Breakdown:", stats[0]);

  // Distinct exam phases
  const phases: any[] = await prisma.$queryRaw`
    SELECT ep.name, COUNT(q.id)::int as count
    FROM "Question" q
    JOIN "ExamPhase" ep ON q."examPhaseId" = ep.id
    WHERE q.text LIKE ${cdnHost}
       OR q."optA" LIKE ${cdnHost}
       OR q."optB" LIKE ${cdnHost}
       OR q."optC" LIKE ${cdnHost}
       OR q."optD" LIKE ${cdnHost}
       OR q.passage LIKE ${cdnHost}
       OR array_to_string(q."imageUrls", ',') LIKE ${cdnHost}
    GROUP BY ep.name
    ORDER BY count DESC
  `;
  console.log("\nAffected Exams:", phases);
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
